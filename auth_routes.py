import hashlib
import os
import secrets
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from flask import Blueprint, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from api_support import (
    ApiError,
    authenticated,
    clear_session_cookie,
    database,
    session_expiry,
    session_hash,
    set_session_cookie,
)

auth_api = Blueprint("auth_api", __name__, url_prefix="/api")


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("A JSON request body is required.", 400)
    return data


def registration_details(data):
    full_name = data.get("full_name")
    email = data.get("email")
    password = data.get("password")
    username = data.get("username", "")
    if not all(isinstance(value, str) for value in (full_name, email, password, username)):
        raise ApiError("Name, email, and password must be text values.", 400)

    full_name = full_name.strip()
    email = email.strip().lower()
    username = username.strip()
    if len(full_name) < 2 or len(full_name) > 150:
        raise ApiError("Full name must be between 2 and 150 characters.", 400)
    if len(email) > 150 or "@" not in email:
        raise ApiError("A valid email address is required.", 400)
    if len(password) < 8:
        raise ApiError("Password must contain at least 8 characters.", 400)
    if username and (len(username) > 60 or len(username) < 3):
        raise ApiError("Username must be between 3 and 60 characters.", 400)
    return full_name, email, password, username


def create_account(cursor, role_id, full_name, email, password, username):
    if not username:
        base_username = email.split("@", 1)[0][:48].strip("._-") or "learner"
        username = f"{base_username}-{secrets.token_hex(4)}"

    cursor.execute(
        "SELECT user_id FROM users WHERE email = %s OR username = %s",
        (email, username),
    )
    if cursor.fetchone():
        raise ApiError("An account already exists for that email or username.", 409)

    cursor.execute(
        """
        INSERT INTO users
            (role_id, full_name, username, email, password_hash, account_status)
        VALUES (%s, %s, %s, %s, %s, 'active')
        """,
        (role_id, full_name, username, email, generate_password_hash(password)),
    )
    return cursor.lastrowid, username


def send_password_reset_email(email, raw_token):
    required = ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM")
    if any(not os.getenv(key) for key in required):
        raise ApiError("Password recovery email is not configured.", 503)

    port = int(os.getenv("SMTP_PORT", "587"))
    message = EmailMessage()
    message["Subject"] = "LearnVault password reset"
    message["From"] = os.environ["SMTP_FROM"]
    message["To"] = email
    message.set_content(
        "Use this one-time token to reset your LearnVault password: "
        f"{raw_token}\n\nThe token expires in 30 minutes."
    )

    with smtplib.SMTP(os.environ["SMTP_HOST"], port, timeout=15) as server:
        server.starttls(context=ssl.create_default_context())
        server.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        server.send_message(message)


@auth_api.post("/auth/register")
def register():
    data = json_body()
    full_name, email, password, username = registration_details(data)

    with database() as (_, cursor):
        cursor.execute(
            "SELECT role_id FROM roles WHERE role_name = %s",
            ("student",),
        )
        role = cursor.fetchone()
        if role is None:
            raise ApiError("The learner role is not configured.", 500)

        user_id, username = create_account(
            cursor, role["role_id"], full_name, email, password, username
        )

        raw_token = secrets.token_urlsafe(32)
        cursor.execute(
            """
            INSERT INTO user_sessions (session_id, user_id, expires_at)
            VALUES (%s, %s, %s)
            """,
            (session_hash(raw_token), user_id, session_expiry()),
        )

    response = jsonify(
        {
            "user": {
                "user_id": user_id,
                "full_name": full_name,
                "username": username,
                "email": email,
                "role": "student",
            }
        }
    )
    response.status_code = 201
    return set_session_cookie(response, raw_token)


@auth_api.post("/auth/admin-setup")
def setup_first_administrator():
    setup_key = os.getenv("ADMIN_SETUP_KEY", "")
    if not setup_key:
        raise ApiError("Administrator setup is not configured.", 503)

    data = json_body()
    supplied_key = data.get("setup_key", "")
    if not isinstance(supplied_key, str) or not secrets.compare_digest(
        supplied_key, setup_key
    ):
        raise ApiError("The administrator setup key is invalid.", 403)

    full_name, email, password, username = registration_details(data)
    with database() as (_, cursor):
        cursor.execute(
            "SELECT role_id FROM roles WHERE role_name = %s FOR UPDATE",
            ("admin",),
        )
        role = cursor.fetchone()
        if role is None:
            raise ApiError("The administrator role is not configured.", 500)

        cursor.execute(
            "SELECT user_id FROM users WHERE role_id = %s LIMIT 1",
            (role["role_id"],),
        )
        if cursor.fetchone():
            raise ApiError("Administrator setup has already been completed.", 409)

        user_id, username = create_account(
            cursor, role["role_id"], full_name, email, password, username
        )
        raw_token = secrets.token_urlsafe(32)
        cursor.execute(
            """
            INSERT INTO user_sessions (session_id, user_id, expires_at)
            VALUES (%s, %s, %s)
            """,
            (session_hash(raw_token), user_id, session_expiry()),
        )

    response = jsonify(
        {
            "user": {
                "user_id": user_id,
                "full_name": full_name,
                "username": username,
                "email": email,
                "role": "admin",
            }
        }
    )
    response.status_code = 201
    return set_session_cookie(response, raw_token)


@auth_api.post("/auth/login")
def login():
    data = json_body()
    identity = data.get("email", data.get("username", ""))
    password = data.get("password", "")
    if not isinstance(identity, str) or not isinstance(password, str):
        raise ApiError("Email or username and password must be text values.", 400)
    identity = identity.strip().lower()
    if not identity or not password:
        raise ApiError("Email or username and password are required.", 400)

    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT u.user_id, u.full_name, u.username, u.email, u.password_hash,
                   r.role_name, u.account_status
            FROM users AS u
            JOIN roles AS r ON r.role_id = u.role_id
            WHERE u.email = %s OR u.username = %s
            LIMIT 1
            """,
            (identity, identity),
        )
        user = cursor.fetchone()
        if (
            user is None
            or user["account_status"] != "active"
            or not check_password_hash(user["password_hash"], password)
        ):
            raise ApiError("Invalid credentials.", 401)

        raw_token = secrets.token_urlsafe(32)
        cursor.execute(
            """
            INSERT INTO user_sessions (session_id, user_id, expires_at)
            VALUES (%s, %s, %s)
            """,
            (session_hash(raw_token), user["user_id"], session_expiry()),
        )

    response = jsonify(
        {
            "user": {
                "user_id": user["user_id"],
                "full_name": user["full_name"],
                "username": user["username"],
                "email": user["email"],
                "role": user["role_name"],
            }
        }
    )
    return set_session_cookie(response, raw_token)


@auth_api.post("/auth/logout")
def logout():
    raw_token = request.cookies.get("learnvault_session")
    if raw_token:
        with database() as (_, cursor):
            cursor.execute(
                "DELETE FROM user_sessions WHERE session_id = %s",
                (session_hash(raw_token),),
            )
    return clear_session_cookie(jsonify({"status": "signed_out"}))


@auth_api.get("/auth/me")
@authenticated
def current_account():
    user = g.user
    return jsonify(
        {
            "user": {
                "user_id": user["user_id"],
                "full_name": user["full_name"],
                "username": user["username"],
                "email": user["email"],
                "role": user["role_name"],
            }
        }
    )


@auth_api.patch("/auth/me")
@authenticated
def update_current_account():
    data = json_body()
    full_name = data.get("full_name")
    email = data.get("email")
    if not isinstance(full_name, str) or not isinstance(email, str):
        raise ApiError("Name and email must be text values.", 400)
    full_name = full_name.strip()
    email = email.strip().lower()
    if len(full_name) < 2 or len(full_name) > 150:
        raise ApiError("Full name must be between 2 and 150 characters.", 400)
    if len(email) > 150 or "@" not in email:
        raise ApiError("A valid email address is required.", 400)

    with database() as (_, cursor):
        cursor.execute(
            "SELECT user_id FROM users WHERE email = %s AND user_id <> %s",
            (email, g.user["user_id"]),
        )
        if cursor.fetchone():
            raise ApiError("That email address is already in use.", 409)
        cursor.execute(
            "UPDATE users SET full_name = %s, email = %s WHERE user_id = %s",
            (full_name, email, g.user["user_id"]),
        )
        cursor.execute(
            """
            SELECT u.user_id, u.full_name, u.username, u.email, r.role_name AS role
            FROM users AS u JOIN roles AS r ON r.role_id = u.role_id
            WHERE u.user_id = %s
            """,
            (g.user["user_id"],),
        )
        user = cursor.fetchone()
        if user is None:
            raise ApiError("The account could not be loaded.", 500)
    return jsonify({"user": user})


@auth_api.post("/auth/password/change")
@authenticated
def change_password():
    data = json_body()
    current_password = data.get("current_password")
    new_password = data.get("new_password")
    if (
        not isinstance(current_password, str)
        or not current_password
        or not isinstance(new_password, str)
        or len(new_password) < 8
    ):
        raise ApiError(
            "Enter your current password and a new password of at least 8 characters.",
            400,
        )

    raw_token = request.cookies.get("learnvault_session")
    with database() as (_, cursor):
        cursor.execute(
            "SELECT password_hash FROM users WHERE user_id = %s",
            (g.user["user_id"],),
        )
        account = cursor.fetchone()
        if account is None or not check_password_hash(
            account["password_hash"], current_password
        ):
            raise ApiError("The current password is incorrect.", 400)

        cursor.execute(
            "UPDATE users SET password_hash = %s WHERE user_id = %s",
            (generate_password_hash(new_password), g.user["user_id"]),
        )
        if raw_token:
            cursor.execute(
                """
                DELETE FROM user_sessions
                WHERE user_id = %s AND session_id <> %s
                """,
                (g.user["user_id"], session_hash(raw_token)),
            )
        else:
            cursor.execute(
                "DELETE FROM user_sessions WHERE user_id = %s",
                (g.user["user_id"],),
            )
    return jsonify({"message": "Password changed successfully."})


@auth_api.post("/auth/password-reset")
def request_password_reset():
    data = json_body()
    email = data.get("email", "")
    if not isinstance(email, str):
        raise ApiError("A valid email address is required.", 400)
    email = email.strip().lower()
    if not email or len(email) > 150:
        raise ApiError("A valid email address is required.", 400)
    if any(
        not os.getenv(key)
        for key in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM")
    ):
        raise ApiError("Password recovery email is not configured.", 503)

    with database() as (_, cursor):
        cursor.execute("SELECT user_id FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()
        if user is None:
            return jsonify(
                {"message": "If the account exists, a reset link will be sent."}
            )

        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=30)
        cursor.execute(
            """
            UPDATE password_reset_tokens
            SET used_at = UTC_TIMESTAMP()
            WHERE user_id = %s AND used_at IS NULL
            """,
            (user["user_id"],),
        )
        cursor.execute(
            """
            INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
            VALUES (%s, %s, %s)
            """,
            (user["user_id"], token_hash, expires_at),
        )

    try:
        send_password_reset_email(email, raw_token)
    except Exception:
        with database() as (_, cursor):
            cursor.execute(
                """
                UPDATE password_reset_tokens
                SET used_at = UTC_TIMESTAMP()
                WHERE token_hash = %s AND used_at IS NULL
                """,
                (token_hash,),
            )
        raise

    return jsonify({"message": "If the account exists, a reset link will be sent."})


@auth_api.post("/auth/password-reset/confirm")
def confirm_password_reset():
    data = json_body()
    raw_token = data.get("token", "")
    new_password = data.get("new_password", "")
    if (
        not isinstance(raw_token, str)
        or not isinstance(new_password, str)
        or not raw_token
        or len(new_password) < 8
    ):
        raise ApiError("A reset token and password of at least 8 characters are required.", 400)

    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT token_id, user_id
            FROM password_reset_tokens
            WHERE token_hash = %s AND used_at IS NULL
              AND expires_at > UTC_TIMESTAMP()
            FOR UPDATE
            """,
            (token_hash,),
        )
        token = cursor.fetchone()
        if token is None:
            raise ApiError("The reset token is invalid or expired.", 400)

        cursor.execute(
            "UPDATE users SET password_hash = %s WHERE user_id = %s",
            (generate_password_hash(new_password), token["user_id"]),
        )
        cursor.execute(
            "UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE token_id = %s",
            (token["token_id"],),
        )
        cursor.execute(
            "DELETE FROM user_sessions WHERE user_id = %s",
            (token["user_id"],),
        )

    return jsonify({"message": "Password reset successfully. Please sign in again."})
