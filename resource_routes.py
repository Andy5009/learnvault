import os
import uuid
from pathlib import Path

from flask import Blueprint, current_app, g, jsonify, request, send_file
from werkzeug.utils import secure_filename

from api_support import (
    ApiError,
    administrator,
    authenticated,
    database,
    log_admin_activity,
)

resource_api = Blueprint("resource_api", __name__, url_prefix="/api")
RESOURCE_STATUSES = {"draft", "pending", "approved", "archived"}
RESOURCE_FIELDS = {
    "title": "text",
    "subject_id": "id",
    "skill_level_id": "optional_id",
    "resource_type_id": "id",
    "instructor": "optional_text",
    "description": "optional_text",
    "status": "status",
    "allow_download_override": "optional_boolean",
}


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("A JSON request body is required.", 400)
    return data


def validate_resource_fields(data, partial=False):
    if not isinstance(data, dict):
        raise ApiError("A JSON request body is required.", 400)
    values = {}
    for field, kind in RESOURCE_FIELDS.items():
        if field not in data:
            if partial:
                continue
            if field == "status":
                values[field] = "draft"
                continue
            if field in ("skill_level_id", "instructor", "description", "allow_download_override"):
                values[field] = None
                continue
            raise ApiError(f"{field} is required.", 400)
        value = data[field]
        if kind == "text":
            if not isinstance(value, str) or not value.strip() or len(value) > 200:
                raise ApiError("Title must be between 1 and 200 characters.", 400)
            value = value.strip()
        elif kind in ("id", "optional_id"):
            if value is None and kind == "optional_id":
                pass
            elif isinstance(value, bool) or not isinstance(value, int) or value <= 0:
                raise ApiError(f"{field} must be a positive integer.", 400)
        elif kind == "optional_text":
            if value is not None and not isinstance(value, str):
                raise ApiError(f"{field} must be text or null.", 400)
            limit = 150 if field == "instructor" else 65535
            if isinstance(value, str) and len(value) > limit:
                raise ApiError(f"{field} is too long.", 400)
            if isinstance(value, str):
                value = value.strip() or None
        elif kind == "status":
            if not isinstance(value, str) or value not in RESOURCE_STATUSES:
                raise ApiError("Invalid resource status.", 400)
        elif kind == "optional_boolean":
            if value is not None and not isinstance(value, bool):
                raise ApiError("allow_download_override must be true, false, or null.", 400)
        values[field] = value
    if partial and not values:
        raise ApiError("No valid resource fields were provided.", 400)
    return values


def resource_files(cursor, resource_ids):
    if not resource_ids:
        return {}
    placeholders = ", ".join(["%s"] * len(resource_ids))
    cursor.execute(
        f"""
        SELECT file_id, resource_id, file_name, file_type, file_size, uploaded_at
        FROM resource_files WHERE resource_id IN ({placeholders})
        ORDER BY uploaded_at DESC
        """,
        tuple(resource_ids),
    )
    grouped = {resource_id: [] for resource_id in resource_ids}
    for file in cursor.fetchall():
        grouped[file["resource_id"]].append(file)
    return grouped


@resource_api.get("/resources")
def list_resources():
    is_admin = False
    if request.cookies.get("learnvault_session"):
        from api_support import load_user

        user = load_user(request.cookies.get("learnvault_session"))
        is_admin = user is not None and user["role_name"] == "admin"

    status_filter = request.args.get("status")
    if status_filter and not is_admin and status_filter != "approved":
        raise ApiError("Only administrators may filter unpublished resources.", 403)
    if status_filter and status_filter not in RESOURCE_STATUSES:
        raise ApiError("Invalid resource status.", 400)

    query = """
        SELECT lr.resource_id, lr.title, lr.instructor, lr.description, lr.status,
               lr.allow_download_override, lr.created_at, lr.updated_at,
               s.subject_id, s.subject_name, s.allow_download,
               sl.skill_level_id, sl.level_name,
               rt.resource_type_id, rt.type_name
        FROM learning_resources AS lr
        JOIN subjects AS s ON s.subject_id = lr.subject_id
        LEFT JOIN skill_levels AS sl ON sl.skill_level_id = lr.skill_level_id
        JOIN resource_types AS rt ON rt.resource_type_id = lr.resource_type_id
    """
    conditions, params = [], []
    if is_admin and status_filter:
        conditions.append("lr.status = %s")
        params.append(status_filter)
    elif not is_admin:
        conditions.extend(["lr.status = 'approved'", "s.is_active = 1"])
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    query += " ORDER BY lr.created_at DESC"

    with database() as (_, cursor):
        cursor.execute(query, tuple(params))
        items = cursor.fetchall()
        files_by_resource = resource_files(
            cursor, [item["resource_id"] for item in items]
        )
        for item in items:
            item["files"] = files_by_resource[item["resource_id"]]
            item["can_download"] = (
                item["allow_download_override"]
                if item["allow_download_override"] is not None
                else item["allow_download"]
            )
            if not is_admin:
                item.pop("allow_download", None)
                item.pop("allow_download_override", None)
    return jsonify({"items": items})


@resource_api.get("/resources/<int:resource_id>")
def get_resource(resource_id):
    user = None
    if request.cookies.get("learnvault_session"):
        from api_support import load_user

        user = load_user(request.cookies.get("learnvault_session"))
    is_admin = user is not None and user["role_name"] == "admin"

    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT lr.resource_id, lr.title, lr.instructor, lr.description, lr.status,
                   lr.allow_download_override, lr.created_at, lr.updated_at,
                   s.subject_id, s.subject_name, s.allow_download,
                   sl.skill_level_id, sl.level_name,
                   rt.resource_type_id, rt.type_name
            FROM learning_resources AS lr
            JOIN subjects AS s ON s.subject_id = lr.subject_id
            LEFT JOIN skill_levels AS sl ON sl.skill_level_id = lr.skill_level_id
            JOIN resource_types AS rt ON rt.resource_type_id = lr.resource_type_id
            WHERE lr.resource_id = %s
            """,
            (resource_id,),
        )
        item = cursor.fetchone()
        if item is None:
            raise ApiError("Resource not found.", 404)
        if item["status"] != "approved" and not is_admin:
            raise ApiError("Resource not found.", 404)
        files = resource_files(cursor, [resource_id])[resource_id]
        item["files"] = files
        if not is_admin:
            item.pop("allow_download", None)
            item.pop("allow_download_override", None)
    return jsonify({"item": item})


@resource_api.post("/resources")
@administrator
def create_resource():
    values = validate_resource_fields(json_body())
    with database() as (_, cursor):
        columns = list(values) + ["created_by"]
        cursor.execute(
            f"""
            INSERT INTO learning_resources ({', '.join(f'`{field}`' for field in columns)})
            VALUES ({', '.join(['%s'] * len(columns))})
            """,
            tuple(values.values()) + (g.user["user_id"],),
        )
        resource_id = cursor.lastrowid
        log_admin_activity(
            cursor,
            g.user["user_id"],
            "create_learning_resource",
            f"Created resource {resource_id}",
        )
    return jsonify({"resource_id": resource_id}), 201


@resource_api.patch("/resources/<int:resource_id>")
@administrator
def update_resource(resource_id):
    values = validate_resource_fields(json_body(), partial=True)
    assignments = ", ".join(f"`{field}` = %s" for field in values)
    with database() as (_, cursor):
        cursor.execute(
            f"UPDATE learning_resources SET {assignments} WHERE resource_id = %s",
            tuple(values.values()) + (resource_id,),
        )
        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT resource_id FROM learning_resources WHERE resource_id = %s",
                (resource_id,),
            )
            if cursor.fetchone() is None:
                raise ApiError("Resource not found.", 404)
        log_admin_activity(
            cursor,
            g.user["user_id"],
            "update_learning_resource",
            f"Updated resource {resource_id}",
        )
    return jsonify({"status": "updated"})


def upload_root():
    configured = current_app.config.get("UPLOAD_FOLDER") or os.getenv("UPLOAD_FOLDER")
    if configured:
        return Path(configured).resolve()
    return (Path(current_app.root_path) / "uploads" / "resources").resolve()


def validated_file_path(stored_path):
    root = upload_root()
    path = (root / stored_path).resolve()
    if os.path.commonpath((str(root), str(path))) != str(root):
        raise ApiError("File not found.", 404)
    return path


@resource_api.post("/resources/<int:resource_id>/files")
@administrator
def upload_resource_file(resource_id):
    uploaded = request.files.get("file")
    if uploaded is None or not uploaded.filename:
        raise ApiError("A file is required.", 400)
    original_name = secure_filename(uploaded.filename)
    extension = Path(original_name).suffix.lower()
    file_type = {".pdf": "PDF", ".html": "HTML", ".htm": "HTML"}.get(extension)
    if file_type is None:
        raise ApiError("Only PDF and HTML files are supported.", 400)
    maximum_size = int(
        current_app.config.get("MAX_RESOURCE_UPLOAD_BYTES", 25 * 1024 * 1024)
    )
    file_bytes = uploaded.read(maximum_size + 1)
    if not file_bytes or len(file_bytes) > maximum_size:
        raise ApiError("The uploaded file is empty or exceeds the size limit.", 413)
    if file_type == "PDF" and not file_bytes.startswith(b"%PDF-"):
        raise ApiError("The uploaded file is not a valid PDF.", 400)

    root = upload_root()
    root.mkdir(parents=True, exist_ok=True)
    generated_name = f"{uuid.uuid4().hex}{extension}"
    destination = root / generated_name
    try:
        with database() as (_, cursor):
            cursor.execute(
                "SELECT resource_id FROM learning_resources WHERE resource_id = %s",
                (resource_id,),
            )
            if cursor.fetchone() is None:
                raise ApiError("Resource not found.", 404)
            destination.write_bytes(file_bytes)
            cursor.execute(
                """
                INSERT INTO resource_files
                    (resource_id, file_name, file_path, file_type, file_size)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (
                    resource_id,
                    original_name[:255],
                    generated_name,
                    file_type,
                    len(file_bytes),
                ),
            )
            file_id = cursor.lastrowid
            log_admin_activity(
                cursor,
                g.user["user_id"],
                "upload_resource_file",
                f"Uploaded file {file_id} for resource {resource_id}",
            )
    except Exception:
        destination.unlink(missing_ok=True)
        raise

    return jsonify({"file_id": file_id, "file_name": original_name}), 201


@resource_api.get("/resources/<int:resource_id>/files/<int:file_id>")
@authenticated
def download_resource_file(resource_id, file_id):
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT rf.file_id, rf.file_name, rf.file_path, lr.status,
                   lr.allow_download_override, s.allow_download, s.is_active
            FROM resource_files AS rf
            JOIN learning_resources AS lr ON lr.resource_id = rf.resource_id
            JOIN subjects AS s ON s.subject_id = lr.subject_id
            WHERE rf.resource_id = %s AND rf.file_id = %s
            """,
            (resource_id, file_id),
        )
        file = cursor.fetchone()
        if file is None or file["status"] != "approved":
            raise ApiError("File not found.", 404)
        path = validated_file_path(file["file_path"])
        if not path.is_file():
            raise ApiError("File is unavailable.", 404)
        if g.user["role_name"] != "admin":
            permission = file["allow_download_override"]
            if permission is None:
                permission = file["allow_download"]
            if not file["is_active"] or not permission:
                raise ApiError("Downloads are not permitted for this resource.", 403)
        cursor.execute(
            """
            INSERT INTO download_logs (user_id, resource_id)
            VALUES (%s, %s)
            """,
            (g.user["user_id"], resource_id),
        )

    response = send_file(
        path,
        as_attachment=True,
        download_name=file["file_name"],
        mimetype="application/octet-stream",
        conditional=True,
    )
    response.headers["Cache-Control"] = "private, no-store"
    return response


@resource_api.get("/resources/<int:resource_id>/files/<int:file_id>/view")
@authenticated
def view_resource_file(resource_id, file_id):
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT rf.file_path, rf.file_type, lr.status, s.is_active
            FROM resource_files AS rf
            JOIN learning_resources AS lr ON lr.resource_id = rf.resource_id
            JOIN subjects AS s ON s.subject_id = lr.subject_id
            WHERE rf.resource_id = %s AND rf.file_id = %s
            """,
            (resource_id, file_id),
        )
        file = cursor.fetchone()
        if file is None or (
            file["status"] != "approved" and g.user["role_name"] != "admin"
        ):
            raise ApiError("File not found.", 404)
        if g.user["role_name"] != "admin" and not file["is_active"]:
            raise ApiError("File not found.", 404)
        path = validated_file_path(file["file_path"])
        if not path.is_file():
            raise ApiError("File is unavailable.", 404)

    mimetype = "application/pdf" if file["file_type"] == "PDF" else "text/html"
    response = send_file(path, as_attachment=False, mimetype=mimetype, conditional=True)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "sandbox; default-src 'none'"
    if file["file_type"] == "HTML":
        response.headers["Content-Security-Policy"] += (
            "; img-src data: https:; style-src 'unsafe-inline'"
        )
    return response
