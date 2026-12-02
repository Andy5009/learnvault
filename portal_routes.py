import os
import uuid
from pathlib import Path
from urllib.parse import urlparse

from flask import Blueprint, g, jsonify, redirect, request, send_file
from werkzeug.utils import secure_filename

from api_support import (
    ApiError,
    administrator,
    authenticated,
    database,
    log_admin_activity,
)
from auth_routes import create_account, registration_details
from resource_routes import upload_root, validated_file_path

portal_api = Blueprint("portal_api", __name__, url_prefix="/api")
VIDEO_STATUSES = {"draft", "pending", "approved", "archived"}
ENQUIRY_STATUSES = {"new", "read", "replied", "closed"}
USER_STATUSES = {"active", "inactive", "suspended"}


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("A JSON request body is required.", 400)
    return data


def validate_id(value, field, optional=False):
    if optional and value is None:
        return
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ApiError(f"{field} must be a positive integer.", 400)


def validate_optional_text(data, field, maximum, required=False):
    value = data.get(field)
    if required and (not isinstance(value, str) or not value.strip()):
        raise ApiError(f"{field} is required.", 400)
    if value is not None and not isinstance(value, str):
        raise ApiError(f"{field} must be text or null.", 400)
    if isinstance(value, str):
        if len(value) > maximum:
            raise ApiError(f"{field} is too long.", 400)
        return value.strip() or None
    return value


def validate_https_url(value):
    if not isinstance(value, str) or len(value) > 1000:
        raise ApiError("A valid HTTPS video URL is required.", 400)
    parsed = urlparse(value.strip())
    if parsed.scheme != "https" or not parsed.netloc:
        raise ApiError("Video links must use HTTPS.", 400)
    return value.strip()


def video_payload(data, partial=False):
    if not isinstance(data, dict):
        raise ApiError("A JSON request body is required.", 400)
    values = {}
    fields = {
        "subject_id": "id",
        "skill_level_id": "optional_id",
        "title": "title",
        "instructor": "instructor",
        "description": "description",
        "video_url": "url",
        "status": "status",
    }
    for field, kind in fields.items():
        if field not in data:
            if partial:
                continue
            if kind in ("optional_id", "instructor", "description"):
                values[field] = None
                continue
            if kind == "status":
                values[field] = "draft"
                continue
            raise ApiError(f"{field} is required.", 400)
        value = data[field]
        if kind in ("id", "optional_id"):
            validate_id(value, field, optional=(kind == "optional_id"))
        elif kind == "title":
            value = validate_optional_text(data, field, 200, required=True)
        elif kind == "instructor":
            value = validate_optional_text(data, field, 150)
        elif kind == "description":
            value = validate_optional_text(data, field, 65535)
        elif kind == "url":
            value = validate_https_url(value)
        elif kind == "status":
            if not isinstance(value, str) or value not in VIDEO_STATUSES:
                raise ApiError("Invalid video status.", 400)
        values[field] = value
    if partial and not values:
        raise ApiError("No valid video fields were provided.", 400)
    return values


@portal_api.get("/videos")
def list_videos():
    status_filter = request.args.get("status")
    user = None
    if request.cookies.get("learnvault_session"):
        from api_support import load_user

        user = load_user(request.cookies.get("learnvault_session"))
    is_admin = user is not None and user["role_name"] == "admin"
    if status_filter and not is_admin:
        raise ApiError("Only administrators may filter unpublished videos.", 403)
    if status_filter and status_filter not in VIDEO_STATUSES:
        raise ApiError("Invalid video status.", 400)

    query = """
        SELECT v.video_id, v.subject_id, s.subject_name, v.skill_level_id,
               sl.level_name, v.title, v.instructor, v.description,
               v.video_url, v.video_source, v.status, v.created_at, v.updated_at
        FROM video_lessons AS v
        JOIN subjects AS s ON s.subject_id = v.subject_id
        LEFT JOIN skill_levels AS sl ON sl.skill_level_id = v.skill_level_id
    """
    conditions, params = [], []
    if is_admin and status_filter:
        conditions.append("v.status = %s")
        params.append(status_filter)
    elif not is_admin:
        conditions.extend(["v.status = 'approved'", "s.is_active = 1"])
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    query += " ORDER BY v.created_at DESC"
    with database() as (_, cursor):
        cursor.execute(query, tuple(params))
        items = cursor.fetchall()
    for item in items:
        if item["video_source"] == "uploaded_file":
            item.pop("video_url", None)
    return jsonify({"items": items})


@portal_api.post("/videos")
@administrator
def create_video():
    data = json_body()
    values = video_payload(data)
    source = data.get("video_source", "trusted_link")
    if source != "trusted_link":
        raise ApiError("Create the video lesson with a trusted link before uploading its video file.", 400)
    columns = list(values) + ["video_source", "created_by"]
    with database() as (_, cursor):
        cursor.execute(
            f"""
            INSERT INTO video_lessons ({', '.join(f'`{field}`' for field in columns)})
            VALUES ({', '.join(['%s'] * len(columns))})
            """,
            tuple(values.values()) + ("trusted_link", g.user["user_id"]),
        )
        video_id = cursor.lastrowid
        log_admin_activity(
            cursor,
            g.user["user_id"],
            "create_video_lesson",
            f"Created video lesson {video_id}",
        )
    return jsonify({"video_id": video_id}), 201


@portal_api.patch("/videos/<int:video_id>")
@administrator
def update_video(video_id):
    data = json_body()
    values = video_payload(data, partial=True)
    if "video_url" in values:
        values["video_source"] = "trusted_link"
    assignments = ", ".join(f"`{field}` = %s" for field in values)
    with database() as (_, cursor):
        cursor.execute(
            f"UPDATE video_lessons SET {assignments} WHERE video_id = %s",
            tuple(values.values()) + (video_id,),
        )
        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT video_id FROM video_lessons WHERE video_id = %s",
                (video_id,),
            )
            if cursor.fetchone() is None:
                raise ApiError("Video lesson not found.", 404)
        log_admin_activity(
            cursor,
            g.user["user_id"],
            "update_video_lesson",
            f"Updated video lesson {video_id}",
        )
    return jsonify({"status": "updated"})


@portal_api.post("/videos/<int:video_id>/file")
@administrator
def upload_video_file(video_id):
    uploaded = request.files.get("file")
    if uploaded is None or not uploaded.filename:
        raise ApiError("A video file is required.", 400)
    filename = secure_filename(uploaded.filename)
    extension = Path(filename).suffix.lower()
    content_types = {
        ".mp4": "video/mp4",
        ".webm": "video/webm",
        ".mov": "video/quicktime",
    }
    if extension not in content_types:
        raise ApiError("Only MP4, WebM, and MOV video files are supported.", 400)

    maximum_size = int(os.getenv("MAX_VIDEO_UPLOAD_BYTES", str(100 * 1024 * 1024)))
    content = uploaded.read(maximum_size + 1)
    if not content or len(content) > maximum_size:
        raise ApiError("The uploaded video is empty or exceeds the size limit.", 413)

    root = upload_root()
    root.mkdir(parents=True, exist_ok=True)
    generated_name = f"{uuid.uuid4().hex}{extension}"
    destination = root / generated_name
    old_upload = None
    try:
        with database() as (_, cursor):
            cursor.execute(
                "SELECT video_id, video_url, video_source FROM video_lessons WHERE video_id = %s",
                (video_id,),
            )
            existing_video = cursor.fetchone()
            if existing_video is None:
                raise ApiError("Video lesson not found.", 404)
            if existing_video["video_source"] == "uploaded_file":
                old_upload = existing_video["video_url"]
            destination.write_bytes(content)
            cursor.execute(
                """
                UPDATE video_lessons
                SET video_url = %s, video_source = 'uploaded_file'
                WHERE video_id = %s
                """,
                (generated_name, video_id),
            )
            log_admin_activity(
                cursor,
                g.user["user_id"],
                "upload_video_file",
                f"Uploaded file for video lesson {video_id}",
            )
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    if old_upload and old_upload != generated_name and Path(old_upload).name == old_upload:
        old_path = validated_file_path(old_upload)
        if old_path.is_file():
            old_path.unlink()
    return jsonify({"status": "uploaded"}), 201


@portal_api.get("/videos/<int:video_id>/watch")
@authenticated
def watch_video(video_id):
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT video_url, video_source, status
            FROM video_lessons WHERE video_id = %s
            """,
            (video_id,),
        )
        video = cursor.fetchone()
        if video is None or (
            video["status"] != "approved" and g.user["role_name"] != "admin"
        ):
            raise ApiError("Video lesson not found.", 404)
    if video["video_source"] == "trusted_link":
        return redirect(validate_https_url(video["video_url"]), code=302)
    path = validated_file_path(video["video_url"])
    if not path.is_file():
        raise ApiError("Video file is unavailable.", 404)
    return send_file(
        path,
        mimetype={
            ".mp4": "video/mp4",
            ".webm": "video/webm",
            ".mov": "video/quicktime",
        }.get(path.suffix.lower(), "application/octet-stream"),
        conditional=True,
    )


@portal_api.post("/contact-enquiries")
def submit_contact_enquiry():
    data = json_body()
    full_name = validate_optional_text(data, "full_name", 150, required=True)
    email = validate_optional_text(data, "email", 150, required=True)
    message = validate_optional_text(data, "message", 65535, required=True)
    if "@" not in email:
        raise ApiError("A valid email address is required.", 400)
    with database() as (_, cursor):
        cursor.execute(
            """
            INSERT INTO contact_enquiries (full_name, email, message)
            VALUES (%s, %s, %s)
            """,
            (full_name, email.lower(), message),
        )
        enquiry_id = cursor.lastrowid
    return jsonify({"enquiry_id": enquiry_id, "status": "received"}), 201


@portal_api.get("/admin/contact-enquiries")
@administrator
def list_contact_enquiries():
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT enquiry_id, full_name, email, message, enquiry_status, submitted_at
            FROM contact_enquiries ORDER BY submitted_at DESC
            """
        )
        return jsonify({"items": cursor.fetchall()})


@portal_api.patch("/admin/contact-enquiries/<int:enquiry_id>")
@administrator
def update_contact_enquiry(enquiry_id):
    data = json_body()
    status = data.get("enquiry_status")
    if not isinstance(status, str) or status not in ENQUIRY_STATUSES:
        raise ApiError("A valid enquiry_status is required.", 400)
    with database() as (_, cursor):
        cursor.execute(
            "UPDATE contact_enquiries SET enquiry_status = %s WHERE enquiry_id = %s",
            (status, enquiry_id),
        )
        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT enquiry_id FROM contact_enquiries WHERE enquiry_id = %s",
                (enquiry_id,),
            )
            if cursor.fetchone() is None:
                raise ApiError("Contact enquiry not found.", 404)
        log_admin_activity(
            cursor,
            g.user["user_id"],
            "update_contact_enquiry",
            f"Updated contact enquiry {enquiry_id} to {status}",
        )
    return jsonify({"status": "updated"})


@portal_api.get("/admin/users")
@administrator
def list_users():
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT u.user_id, u.full_name, u.username, u.email, u.account_status,
                   r.role_name, u.created_at
            FROM users AS u JOIN roles AS r ON r.role_id = u.role_id
            ORDER BY u.created_at DESC LIMIT 500
            """
        )
        return jsonify({"items": cursor.fetchall()})


@portal_api.post("/admin/users")
@administrator
def create_administrator():
    full_name, email, password, username = registration_details(json_body())
    with database() as (_, cursor):
        cursor.execute(
            "SELECT role_id FROM roles WHERE role_name = %s",
            ("admin",),
        )
        role = cursor.fetchone()
        if role is None:
            raise ApiError("The administrator role is not configured.", 500)

        user_id, username = create_account(
            cursor, role["role_id"], full_name, email, password, username
        )
        cursor.execute(
            """
            SELECT u.user_id, u.full_name, u.username, u.email, u.account_status,
                   r.role_name, u.created_at
            FROM users AS u JOIN roles AS r ON r.role_id = u.role_id
            WHERE u.user_id = %s
            """,
            (user_id,),
        )
        user = cursor.fetchone()
        if user is None:
            raise ApiError("The administrator account could not be loaded.", 500)

        log_admin_activity(
            cursor,
            g.user["user_id"],
            "create_admin_user",
            f"Created administrator account {user_id}",
        )

    return jsonify({"user": user}), 201


@portal_api.patch("/admin/users/<int:user_id>")
@administrator
def update_user_status(user_id):
    data = json_body()
    status = data.get("account_status")
    if not isinstance(status, str) or status not in USER_STATUSES:
        raise ApiError("A valid account_status is required.", 400)
    if user_id == g.user["user_id"] and status != "active":
        raise ApiError("You cannot deactivate your own administrator account.", 400)
    with database() as (_, cursor):
        cursor.execute(
            "UPDATE users SET account_status = %s WHERE user_id = %s",
            (status, user_id),
        )
        if cursor.rowcount == 0:
            cursor.execute("SELECT user_id FROM users WHERE user_id = %s", (user_id,))
            if cursor.fetchone() is None:
                raise ApiError("User not found.", 404)
        if status != "active":
            cursor.execute("DELETE FROM user_sessions WHERE user_id = %s", (user_id,))
        log_admin_activity(
            cursor,
            g.user["user_id"],
            "update_user_status",
            f"Updated user {user_id} account status",
        )
    return jsonify({"status": "updated"})


@portal_api.get("/admin/download-logs")
@administrator
def list_download_logs():
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT dl.download_id, dl.user_id, u.full_name, u.email,
                   dl.resource_id, lr.title, dl.downloaded_at
            FROM download_logs AS dl
            JOIN users AS u ON u.user_id = dl.user_id
            JOIN learning_resources AS lr ON lr.resource_id = dl.resource_id
            ORDER BY dl.downloaded_at DESC LIMIT 1000
            """
        )
        return jsonify({"items": cursor.fetchall()})


@portal_api.get("/admin/activity-logs")
@administrator
def list_admin_activity():
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT l.log_id, l.admin_id, u.full_name AS admin_name,
                   l.action, l.details, l.created_at
            FROM admin_activity_logs AS l
            LEFT JOIN users AS u ON u.user_id = l.admin_id
            ORDER BY l.created_at DESC LIMIT 1000
            """
        )
        return jsonify({"items": cursor.fetchall()})


@portal_api.get("/admin/dashboard")
@administrator
def admin_dashboard():
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT COUNT(*) AS total
            FROM learning_resources
            WHERE status = 'approved'
            """
        )
        active_resources = cursor.fetchone()["total"]

        cursor.execute(
            """
            SELECT COUNT(*) AS total
            FROM users AS u
            JOIN roles AS r ON r.role_id = u.role_id
            WHERE r.role_name = 'student' AND u.account_status = 'active'
            """
        )
        active_learners = cursor.fetchone()["total"]

        cursor.execute(
            """
            SELECT s.subject_id, s.subject_name,
                   COUNT(lr.resource_id) AS resource_count
            FROM subjects AS s
            LEFT JOIN learning_resources AS lr
              ON lr.subject_id = s.subject_id AND lr.status = 'approved'
            WHERE s.is_active = 1
            GROUP BY s.subject_id, s.subject_name
            ORDER BY resource_count DESC, s.subject_name
            """
        )
        resources_by_subject = cursor.fetchall()

    return jsonify(
        {
            "stats": {
                "active_resources": active_resources,
                "active_learners": active_learners,
                "active_subjects": len(resources_by_subject),
            },
            "resources_by_subject": resources_by_subject,
        }
    )


@portal_api.get("/admin/reports/resources")
@administrator
def resource_report():
    subject_id = request.args.get("subject_id", "").strip()
    if subject_id:
        if not subject_id.isdecimal() or int(subject_id) < 1:
            raise ApiError("subject_id must be a positive integer.", 400)
        subject_id = int(subject_id)
    else:
        subject_id = None

    status = request.args.get("status", "").strip()
    if status and status not in {"draft", "pending", "approved", "archived"}:
        raise ApiError("Invalid resource status.", 400)

    page_value = request.args.get("page", "1")
    if not page_value.isdecimal() or int(page_value) < 1:
        raise ApiError("page must be a positive integer.", 400)
    page = int(page_value)
    page_size = 25

    conditions, params = [], []
    if subject_id is not None:
        conditions.append("lr.subject_id = %s")
        params.append(subject_id)
    if status:
        conditions.append("lr.status = %s")
        params.append(status)
    where_clause = " WHERE " + " AND ".join(conditions) if conditions else ""

    subject_conditions, subject_params = [], []
    if subject_id is not None:
        subject_conditions.append("lr.subject_id = %s")
        subject_params.append(subject_id)
    subject_where = (
        " WHERE " + " AND ".join(subject_conditions) if subject_conditions else ""
    )

    with database() as (_, cursor):
        cursor.execute(
            f"""
            SELECT COUNT(*) AS total
            FROM learning_resources AS lr{where_clause}
            """,
            tuple(params),
        )
        total = cursor.fetchone()["total"]

        cursor.execute(
            f"""
            SELECT lr.status, COUNT(*) AS total
            FROM learning_resources AS lr{subject_where}
            GROUP BY lr.status
            """,
            tuple(subject_params),
        )
        status_totals = {
            row["status"]: row["total"] for row in cursor.fetchall()
        }

        cursor.execute(
            f"""
            SELECT lr.resource_id, lr.title, lr.instructor, lr.status,
                   lr.updated_at, s.subject_id, s.subject_name, rt.type_name
            FROM learning_resources AS lr
            JOIN subjects AS s ON s.subject_id = lr.subject_id
            JOIN resource_types AS rt ON rt.resource_type_id = lr.resource_type_id
            {where_clause}
            ORDER BY lr.updated_at DESC, lr.resource_id DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params) + (page_size, (page - 1) * page_size),
        )
        items = cursor.fetchall()

    return jsonify(
        {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "status_totals": status_totals,
        }
    )
