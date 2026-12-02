import hashlib
import os
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import g, jsonify, request

from db import get_db_connection


class ApiError(Exception):
    def __init__(self, message, status_code):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@contextmanager
def database():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        yield connection, cursor
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
        connection.close()


def session_hash(raw_token):
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def load_user(raw_token):
    if not raw_token:
        return None

    with database() as (_, cursor):
        cursor.execute(
            """
            SELECT u.user_id, u.full_name, u.username, u.email, u.role_id,
                   r.role_name, u.account_status
            FROM user_sessions AS s
            JOIN users AS u ON u.user_id = s.user_id
            JOIN roles AS r ON r.role_id = u.role_id
            WHERE s.session_id = %s AND s.expires_at > UTC_TIMESTAMP()
              AND u.account_status = 'active'
            """,
            (session_hash(raw_token),),
        )
        return cursor.fetchone()


def authenticated(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user = load_user(request.cookies.get("learnvault_session"))
        if user is None:
            raise ApiError("Authentication is required.", 401)
        g.user = user
        return view(*args, **kwargs)

    return wrapped


def administrator(view):
    @wraps(view)
    @authenticated
    def wrapped(*args, **kwargs):
        if g.user["role_name"] != "admin":
            raise ApiError("Administrator access is required.", 403)
        return view(*args, **kwargs)

    return wrapped


def log_admin_activity(cursor, admin_id, action, details=None):
    cursor.execute(
        """
        INSERT INTO admin_activity_logs (admin_id, action, details)
        VALUES (%s, %s, %s)
        """,
        (admin_id, action, details),
    )


def session_expiry():
    days = max(1, int(os.getenv("SESSION_TTL_DAYS", "7")))
    return datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=days)


def set_session_cookie(response, raw_token):
    response.set_cookie(
        "learnvault_session",
        raw_token,
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "true").lower() in ("1", "true", "yes"),
        samesite="Lax",
        max_age=max(1, int(os.getenv("SESSION_TTL_DAYS", "7"))) * 24 * 60 * 60,
        path="/",
    )
    return response


def clear_session_cookie(response):
    response.delete_cookie(
        "learnvault_session",
        httponly=True,
        secure=os.getenv("COOKIE_SECURE", "true").lower() in ("1", "true", "yes"),
        samesite="Lax",
        path="/",
    )
    return response


def error_response(error):
    return jsonify({"error": error.message}), error.status_code
