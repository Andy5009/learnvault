# LearnVault setup

## Database configuration

The Flask API uses the existing MySQL tables and reads connection settings from
the repository-root `.env.local` through `db.py`. That file is already excluded
from Git. Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` there
for local development. On Railway, configure the same names as service
environment variables; do not commit database credentials.

The API uses the existing `video_lessons` table (there is no `videos` table).
No database tables are created by the application.

## Run locally

Install the Python dependencies and start Flask:

```powershell
python -m pip install -r requirements.txt
$env:COOKIE_SECURE = "false"
python app.py
```

The Flask API listens on port 5000. `COOKIE_SECURE=false` is for local HTTP
only; use `COOKIE_SECURE=true` behind HTTPS in production. Uploaded files are
stored in `uploads/resources` by default, which should be on persistent storage
when deployed. Set `UPLOAD_FOLDER` to choose another directory.

The Next.js app can be started separately with `npm install` and `npm run dev`.
Its registration, sign-in, session restore, sign-out, password recovery, and
administration screens use the Flask API. The Next.js server proxies these
requests through `FLASK_API_URL`, which defaults to `http://127.0.0.1:5000`;
set it to the reachable Flask service URL when the services run separately.

## Authentication and password recovery

- `POST /api/auth/register` — learner registration. Accepts `full_name`,
  `email`, `password`, and optional `username`. Public registration always
  assigns the `student` role; administrator access must be provisioned by an
  authorized operator.
- `POST /api/auth/admin-setup` — one-time first administrator setup. Requires
  the private `ADMIN_SETUP_KEY`, and only works before an administrator account
  exists. Keep this key private and remove it from the server environment after
  initial setup.
- `POST /api/auth/login` — accepts `email` or `username` and `password`.
- `GET /api/auth/me` — current account.
- `POST /api/auth/logout` — revokes the server-side session.
- `POST /api/auth/password-reset` — starts recovery and sends a one-time token.
- `POST /api/auth/password-reset/confirm` — accepts `token` and `new_password`.
- `PATCH /api/auth/me` — updates the signed-in user's name and email.
- `POST /api/auth/password/change` — changes the signed-in user's password
  after verifying the current password.

Public registration creates a student account in the configured MySQL database.
The account and its server-side session are written in one transaction. Login
and session restoration read that same database-backed account.

To create the first administrator, generate a private key with
`python -c "import secrets; print(secrets.token_urlsafe(32))"`, set it as
`ADMIN_SETUP_KEY` in `.env.local` (or the deployment environment), and open
**Log in → Open one-time setup**. The first admin account is created only when
the submitted key matches and no admin account already exists. The setup route
serializes concurrent setup attempts against the admin role row. Remove
`ADMIN_SETUP_KEY` after setup; the API also refuses further setup once an
administrator exists.

Password recovery requires `SMTP_HOST`, `SMTP_PORT` (defaults to `587`),
`SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. Requests return an explicit
service-unavailable response until mail settings are configured. Reset tokens
are stored hashed, expire after 30 minutes, and are single-use.

Sessions use an HttpOnly, SameSite=Lax cookie, with only a hash stored in
`user_sessions`. Set `SESSION_TTL_DAYS` to adjust the seven-day default.

## Content and administration endpoints

- Catalogs: `GET /api/subjects`, `/api/skill-levels`, `/api/resource-types`;
  administrators can `POST` to each and `PATCH /api/<catalog>/<id>`.
- Learning resources: `GET /api/resources`, `GET /api/resources/<id>`,
  admin `POST /api/resources`, and admin `PATCH /api/resources/<id>`.
- Resource files: admin `POST /api/resources/<id>/files` with multipart field
  `file`; authenticated download via
  `GET /api/resources/<id>/files/<file_id>` and authenticated inline view via
  `GET /api/resources/<id>/files/<file_id>/view`.
- Video lessons: `GET /api/videos`; admin `POST /api/videos` and
  `PATCH /api/videos/<id>`. A trusted video link must use HTTPS. Admins can
  upload an MP4, WebM, or MOV file to
  `POST /api/videos/<id>/file`; authenticated playback uses
  `GET /api/videos/<id>/watch`.
- Enquiries: `POST /api/contact-enquiries`; administrators can list and update
  them at `/api/admin/contact-enquiries`.
- Administration: `/api/admin/users`, `/api/admin/download-logs`, and
  `/api/admin/activity-logs` require an active administrator session.
  Administrators can create additional administrator accounts with
  `POST /api/admin/users`; each new administrator signs in with their own
  credentials. The one-time setup form is only for the first administrator.
- Dashboard: `GET /api/admin/dashboard` returns active resource, learner, and
  subject totals plus approved resource counts by subject.
- Reports: `GET /api/admin/reports/resources` accepts optional `subject_id`,
  `status`, and `page` filters and returns database totals, status counts, and
  a page of matching resources.

The admin portal provides database-backed dashboard metrics, catalog
maintenance (deactivation preserves historical references), resource and video
management, category/item download permissions, filtered resource reports, and
profile/password updates. Administrative API routes require an active
administrator session; hiding admin navigation in the UI is not the access
control boundary.

Resource files are stored under the configured upload directory, named with
server-generated identifiers, and served as attachments only after checking
the resource's approval and download permission. A resource's
`allow_download_override` takes precedence over its subject's `allow_download`
setting. Successful file downloads are written to `download_logs`.

Set `MAX_RESOURCE_UPLOAD_BYTES` (default 25 MiB) and
`MAX_VIDEO_UPLOAD_BYTES` (default 100 MiB) to adjust upload limits.

## Deployment

Use a production WSGI server (for example `gunicorn app:app`) and bind to the
platform-provided `PORT`. Do not run Flask's development server or enable
`FLASK_DEBUG` in production. Keep the upload directory on persistent storage.
