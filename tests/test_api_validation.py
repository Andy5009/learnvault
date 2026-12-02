import os
import unittest
from unittest.mock import MagicMock, patch

from app import app
from werkzeug.security import check_password_hash, generate_password_hash


class ApiValidationTests(unittest.TestCase):
    def setUp(self):
        self.testing = app.config.get("TESTING", False)
        app.config.update(TESTING=True)
        self.client = app.test_client()

    def tearDown(self):
        app.config.update(TESTING=self.testing)

    def test_registration_always_creates_a_student_with_a_password_hash(self):
        cursor = MagicMock()
        cursor.fetchone.side_effect = [{"role_id": 2}, None]
        cursor.lastrowid = 42
        database = MagicMock()
        database.return_value.__enter__.return_value = (None, cursor)

        with patch("auth_routes.database", database):
            response = self.client.post(
                "/api/auth/register",
                json={
                    "full_name": "Test Learner",
                    "username": "test-learner",
                    "email": "test@example.invalid",
                    "password": "SecretPassword123!",
                    "role": "admin",
                },
            )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["user"]["role"], "student")
        insert_sql, insert_values = cursor.execute.call_args_list[2].args
        self.assertIn("INSERT INTO users", insert_sql)
        self.assertTrue(check_password_hash(insert_values[4], "SecretPassword123!"))
        self.assertNotEqual(insert_values[4], "SecretPassword123!")
        session_sql, session_values = cursor.execute.call_args_list[3].args
        self.assertIn("INSERT INTO user_sessions", session_sql)
        self.assertEqual(session_values[1], 42)
        raw_cookie = response.headers["Set-Cookie"].split(";", 1)[0].split("=", 1)[1]
        self.assertNotEqual(raw_cookie, session_values[0])

    def test_first_admin_setup_requires_key_and_only_creates_one_admin(self):
        cursor = MagicMock()
        cursor.fetchone.side_effect = [{"role_id": 1}, None, None]
        cursor.lastrowid = 43
        database = MagicMock()
        database.return_value.__enter__.return_value = (None, cursor)

        with patch.dict(os.environ, {"ADMIN_SETUP_KEY": "test-private-setup-key"}), patch(
            "auth_routes.database", database
        ):
            response = self.client.post(
                "/api/auth/admin-setup",
                json={
                    "full_name": "Test Admin",
                    "email": "admin@example.invalid",
                    "password": "SecretPassword123!",
                    "setup_key": "test-private-setup-key",
                },
            )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["user"]["role"], "admin")
        self.assertIn("FOR UPDATE", cursor.execute.call_args_list[0].args[0])
        self.assertIn("INSERT INTO users", cursor.execute.call_args_list[3].args[0])

        used_database = MagicMock()
        used_cursor = MagicMock()
        used_cursor.fetchone.side_effect = [{"role_id": 1}, {"user_id": 43}]
        used_database.return_value.__enter__.return_value = (None, used_cursor)
        with patch.dict(os.environ, {"ADMIN_SETUP_KEY": "test-private-setup-key"}), patch(
            "auth_routes.database", used_database
        ):
            already_setup = self.client.post(
                "/api/auth/admin-setup",
                json={
                    "full_name": "Another Admin",
                    "email": "other-admin@example.invalid",
                    "password": "SecretPassword123!",
                    "setup_key": "test-private-setup-key",
                },
            )

        self.assertEqual(already_setup.status_code, 409)
        self.assertEqual(used_cursor.execute.call_count, 2)

    def test_admin_setup_rejects_missing_or_incorrect_setup_key(self):
        with patch.dict(os.environ, {"ADMIN_SETUP_KEY": ""}):
            not_configured = self.client.post("/api/auth/admin-setup", json={})
        self.assertEqual(not_configured.status_code, 503)

        with patch.dict(os.environ, {"ADMIN_SETUP_KEY": "test-private-setup-key"}):
            invalid_key = self.client.post(
                "/api/auth/admin-setup",
                json={"setup_key": "wrong"},
            )
        self.assertEqual(invalid_key.status_code, 403)

    def test_administrator_catalog_write_requires_authentication(self):
        response = self.client.post(
            "/api/subjects",
            json={"subject_name": "Unauthorized subject"},
        )
        self.assertEqual(response.status_code, 401)

    def test_creating_an_additional_admin_requires_admin_and_assigns_admin_role(self):
        unauthorized = self.client.post(
            "/api/admin/users",
            json={
                "full_name": "New Admin",
                "email": "new-admin@example.invalid",
                "password": "SecretPassword123!",
            },
        )
        self.assertEqual(unauthorized.status_code, 401)

        with patch(
            "api_support.load_user",
            return_value={"user_id": 11, "role_name": "student"},
        ):
            forbidden = self.client.post(
                "/api/admin/users",
                json={
                    "full_name": "New Admin",
                    "email": "new-admin@example.invalid",
                    "password": "SecretPassword123!",
                },
            )
        self.assertEqual(forbidden.status_code, 403)

        cursor = MagicMock()
        cursor.fetchone.side_effect = [
            {"role_id": 1},
            None,
            {
                "user_id": 77,
                "full_name": "New Admin",
                "username": "new-admin",
                "email": "new-admin@example.invalid",
                "account_status": "active",
                "role_name": "admin",
                "created_at": "2026-12-01T08:00:00",
            },
        ]
        cursor.lastrowid = 77
        database = MagicMock()
        database.return_value.__enter__.return_value = (None, cursor)

        with patch(
            "api_support.load_user",
            return_value={"user_id": 10, "role_name": "admin"},
        ), patch("portal_routes.database", database):
            response = self.client.post(
                "/api/admin/users",
                json={
                    "full_name": "New Admin",
                    "email": "new-admin@example.invalid",
                    "password": "SecretPassword123!",
                },
            )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["user"]["role_name"], "admin")
        insert_sql, insert_values = cursor.execute.call_args_list[2].args
        self.assertIn("INSERT INTO users", insert_sql)
        self.assertEqual(insert_values[0], 1)

    def test_password_reset_fails_explicitly_without_mail_configuration(self):
        with patch.dict(
            os.environ,
            {
                "SMTP_HOST": "",
                "SMTP_USER": "",
                "SMTP_PASSWORD": "",
                "SMTP_FROM": "",
            },
        ):
            response = self.client.post(
                "/api/auth/password-reset",
                json={"email": "person@example.invalid"},
            )
        self.assertEqual(response.status_code, 503)

    def test_contact_enquiry_rejects_missing_required_fields(self):
        response = self.client.post("/api/contact-enquiries", json={})
        self.assertEqual(response.status_code, 400)

    def test_admin_dashboard_uses_stored_resource_and_learner_totals(self):
        cursor = MagicMock()
        cursor.fetchone.side_effect = [{"total": 14}, {"total": 32}]
        cursor.fetchall.return_value = [
            {"subject_id": 3, "subject_name": "Programming", "resource_count": 8}
        ]
        database = MagicMock()
        database.return_value.__enter__.return_value = (None, cursor)

        with patch(
            "api_support.load_user",
            return_value={"user_id": 10, "role_name": "admin"},
        ), patch("portal_routes.database", database):
            response = self.client.get("/api/admin/dashboard")

        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertEqual(result["stats"]["active_resources"], 14)
        self.assertEqual(result["stats"]["active_learners"], 32)
        self.assertEqual(result["resources_by_subject"][0]["resource_count"], 8)

    def test_resource_report_applies_filters_and_returns_database_totals(self):
        cursor = MagicMock()
        cursor.fetchone.return_value = {"total": 1}
        cursor.fetchall.side_effect = [
            [{"status": "approved", "total": 4}],
            [{
                "resource_id": 12,
                "title": "Stored resource",
                "instructor": "A. Teacher",
                "status": "approved",
                "updated_at": "2026-12-01T08:00:00",
                "subject_id": 3,
                "subject_name": "Programming",
                "type_name": "PDF",
            }],
        ]
        database = MagicMock()
        database.return_value.__enter__.return_value = (None, cursor)

        with patch(
            "api_support.load_user",
            return_value={"user_id": 10, "role_name": "admin"},
        ), patch("portal_routes.database", database):
            response = self.client.get(
                "/api/admin/reports/resources?subject_id=3&status=approved&page=1"
            )

        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertEqual(result["total"], 1)
        self.assertEqual(result["items"][0]["title"], "Stored resource")
        self.assertEqual(result["status_totals"]["approved"], 4)
        self.assertIn("lr.subject_id = %s AND lr.status = %s", cursor.execute.call_args_list[0].args[0])

    def test_resource_download_settings_are_only_returned_to_administrators(self):
        resource = {
            "resource_id": 12,
            "title": "Stored resource",
            "status": "approved",
            "allow_download": True,
            "allow_download_override": False,
        }

        def database_with_resource():
            cursor = MagicMock()
            cursor.fetchall.side_effect = [[resource.copy()], []]
            database = MagicMock()
            database.return_value.__enter__.return_value = (None, cursor)
            return database

        self.client.set_cookie("learnvault_session", "test-session")
        with patch(
            "api_support.load_user",
            return_value={"user_id": 10, "role_name": "admin"},
        ), patch("resource_routes.database", database_with_resource()):
            admin_response = self.client.get("/api/resources")

        with patch("api_support.load_user", return_value=None), patch(
            "resource_routes.database", database_with_resource()
        ):
            public_response = self.client.get("/api/resources")

        admin_item = admin_response.get_json()["items"][0]
        public_item = public_response.get_json()["items"][0]
        self.assertIn("allow_download", admin_item)
        self.assertIn("allow_download_override", admin_item)
        self.assertNotIn("allow_download", public_item)
        self.assertNotIn("allow_download_override", public_item)

    def test_profile_and_password_updates_require_authentication(self):
        cursor = MagicMock()
        cursor.fetchone.side_effect = [
            None,
            {
                "user_id": 10,
                "full_name": "Admin User",
                "username": "admin-user",
                "email": "updated@example.invalid",
                "role": "admin",
            },
            {"password_hash": generate_password_hash("OldPassword123!")},
        ]
        database = MagicMock()
        database.return_value.__enter__.return_value = (None, cursor)

        with patch(
            "api_support.load_user",
            return_value={"user_id": 10, "role_name": "admin"},
        ), patch("auth_routes.database", database):
            profile_response = self.client.patch(
                "/api/auth/me",
                json={"full_name": "Admin User", "email": "updated@example.invalid"},
            )
            password_response = self.client.post(
                "/api/auth/password/change",
                json={
                    "current_password": "OldPassword123!",
                    "new_password": "NewPassword123!",
                },
            )

        self.assertEqual(profile_response.status_code, 200)
        self.assertEqual(profile_response.get_json()["user"]["email"], "updated@example.invalid")
        self.assertEqual(password_response.status_code, 200)
        self.assertNotIn("password", password_response.get_json())
        changed_hash = cursor.execute.call_args_list[4].args[1][0]
        self.assertTrue(check_password_hash(changed_hash, "NewPassword123!"))
        self.assertNotEqual(changed_hash, "NewPassword123!")


if __name__ == "__main__":
    unittest.main()
