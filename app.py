
import os

import mysql.connector
from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

from api_support import ApiError, error_response
from auth_routes import auth_api
from catalog_routes import catalog_api
from db import get_db_connection
from portal_routes import portal_api
from resource_routes import resource_api

app = Flask(__name__)
app.register_blueprint(auth_api)
app.register_blueprint(catalog_api)
app.register_blueprint(resource_api)
app.register_blueprint(portal_api)
app.config["MAX_RESOURCE_UPLOAD_BYTES"] = int(
    os.getenv("MAX_RESOURCE_UPLOAD_BYTES", str(25 * 1024 * 1024))
)
app.config["MAX_CONTENT_LENGTH"] = max(
    app.config["MAX_RESOURCE_UPLOAD_BYTES"],
    int(os.getenv("MAX_VIDEO_UPLOAD_BYTES", str(100 * 1024 * 1024))),
)


@app.errorhandler(ApiError)
def handle_api_error(error):
    return error_response(error)


@app.errorhandler(Exception)
def handle_unexpected_error(error):
    if isinstance(error, HTTPException):
        if request.path.startswith("/api/"):
            return jsonify({"error": error.description}), error.code
        return error
    app.logger.exception("Unhandled request error")
    return jsonify({"error": "An unexpected server error occurred."}), 500


@app.errorhandler(mysql.connector.IntegrityError)
def handle_integrity_error(error):
    if error.errno == 1062:
        return (
            jsonify({"error": "A record with the same unique value already exists."}),
            409,
        )
    if error.errno == 1452:
        return jsonify({"error": "A referenced record does not exist."}), 400
    app.logger.exception("Database constraint check failed")
    return jsonify({"error": "The database rejected the requested change."}), 400

@app.route("/")
def home():
    return "Welcome to LearnVault Backend!"


@app.route("/api/db-test")
def db_test():
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("SELECT DATABASE()")
        database = cursor.fetchone()

        return jsonify({
            "status": "success",
            "message": "Database connected successfully.",
            "database": database[0]
        })

    except Exception:
        app.logger.exception("Database connectivity check failed")
        return jsonify({
            "status": "error",
            "message": "Database connection failed."
        }), 500
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "false").lower() in ("1", "true", "yes"),
    )
