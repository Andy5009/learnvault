from flask import Blueprint, g, jsonify, request

from api_support import ApiError, administrator, database, log_admin_activity

catalog_api = Blueprint("catalog_api", __name__, url_prefix="/api")

CATALOGS = {
    "subjects": {
        "table": "subjects",
        "id": "subject_id",
        "name": "subject_name",
        "fields": {
            "subject_name": "text",
            "description": "text_or_null",
            "allow_download": "boolean",
            "is_active": "boolean",
        },
        "defaults": {"allow_download": False, "is_active": True},
    },
    "skill-levels": {
        "table": "skill_levels",
        "id": "skill_level_id",
        "name": "level_name",
        "fields": {
            "level_name": "text",
            "description": "text_or_null",
            "is_active": "boolean",
        },
        "defaults": {"is_active": True},
    },
    "resource-types": {
        "table": "resource_types",
        "id": "resource_type_id",
        "name": "type_name",
        "fields": {
            "type_name": "text",
            "description": "text_or_null",
            "is_active": "boolean",
        },
        "defaults": {"is_active": True},
    },
}


def catalog_config(name):
    config = CATALOGS.get(name)
    if config is None:
        raise ApiError("Catalog not found.", 404)
    return config


def validated_fields(config, data, partial=False):
    if not isinstance(data, dict):
        raise ApiError("A JSON request body is required.", 400)
    values = {}
    for field, kind in config["fields"].items():
        if field not in data:
            if partial:
                continue
            if field in config["defaults"]:
                values[field] = config["defaults"][field]
                continue
            if kind == "text_or_null":
                values[field] = None
                continue
            raise ApiError(f"{field} is required.", 400)

        value = data[field]
        if kind == "boolean":
            if not isinstance(value, bool):
                raise ApiError(f"{field} must be a boolean.", 400)
        elif kind == "text":
            if not isinstance(value, str) or not value.strip():
                raise ApiError(f"{field} must be a non-empty string.", 400)
            value = value.strip()
            maximum = 100 if field == "subject_name" else 50
            if len(value) > maximum:
                raise ApiError(f"{field} is too long.", 400)
        elif kind == "text_or_null":
            if value is not None and not isinstance(value, str):
                raise ApiError(f"{field} must be text or null.", 400)
            if isinstance(value, str) and len(value) > (65535 if field == "description" else 255):
                raise ApiError(f"{field} is too long.", 400)
            if isinstance(value, str):
                value = value.strip() or None
        values[field] = value
    if partial and not values:
        raise ApiError("No valid catalog fields were provided.", 400)
    return values


@catalog_api.get("/<string:catalog>")
def list_catalog(catalog):
    config = catalog_config(catalog)
    from api_support import load_user

    user = load_user(request.cookies.get("learnvault_session"))
    is_admin = user is not None and user["role_name"] == "admin"
    with database() as (_, cursor):
        cursor.execute(
            f"SELECT * FROM `{config['table']}`"
            + ("" if is_admin else " WHERE is_active = 1")
            + f" ORDER BY `{config['name']}`"
        )
        return jsonify({"items": cursor.fetchall()})


@catalog_api.post("/<string:catalog>")
@administrator
def create_catalog_item(catalog):
    config = catalog_config(catalog)
    values = validated_fields(config, request.get_json(silent=True))
    columns = ", ".join(f"`{field}`" for field in values)
    placeholders = ", ".join(["%s"] * len(values))
    with database() as (_, cursor):
        cursor.execute(
            f"INSERT INTO `{config['table']}` ({columns}) VALUES ({placeholders})",
            tuple(values.values()),
        )
        item_id = cursor.lastrowid
        log_admin_activity(
            cursor,
            g.user["user_id"],
            f"create_{catalog.replace('-', '_')}",
            f"Created {catalog} item {item_id}",
        )
        cursor.execute(
            f"SELECT * FROM `{config['table']}` WHERE `{config['id']}` = %s",
            (item_id,),
        )
        item = cursor.fetchone()
    return jsonify({"item": item}), 201


@catalog_api.patch("/<string:catalog>/<int:item_id>")
@administrator
def update_catalog_item(catalog, item_id):
    config = catalog_config(catalog)
    values = validated_fields(config, request.get_json(silent=True), partial=True)
    assignments = ", ".join(f"`{field}` = %s" for field in values)
    with database() as (_, cursor):
        cursor.execute(
            f"UPDATE `{config['table']}` SET {assignments} WHERE `{config['id']}` = %s",
            tuple(values.values()) + (item_id,),
        )
        if cursor.rowcount == 0:
            cursor.execute(
                f"SELECT `{config['id']}` FROM `{config['table']}` WHERE `{config['id']}` = %s",
                (item_id,),
            )
            if cursor.fetchone() is None:
                raise ApiError("Catalog item not found.", 404)
        log_admin_activity(
            cursor,
            g.user["user_id"],
            f"update_{catalog.replace('-', '_')}",
            f"Updated {catalog} item {item_id}",
        )
        cursor.execute(
            f"SELECT * FROM `{config['table']}` WHERE `{config['id']}` = %s",
            (item_id,),
        )
        item = cursor.fetchone()
    return jsonify({"item": item})
