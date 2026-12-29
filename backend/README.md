# Vaidya API

Follow the [local setup guide](../README.md) first. From this folder, run `npm run dev` for automatic reloads or `npm start` for normal startup.

Sign in and send the returned token in the `x-access-token` header to check `GET /api/v1/info`.

## Layout

Register routes under `src/routes/v1`. Use controllers for HTTP handling, services for business logic, and repositories for Sequelize queries. Export new modules from each directory's `index.js`.

## MySQL setup

Set DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD in `.env` or use your local database configuration. Authentication checks the user in MySQL.
Run Sequelize CLI commands from the backend directory. The CLI and app share `src/config/config.js`. Set separate database credentials for each deployment. Tests use the database name with a `_test` suffix.

Use MySQL 8.0.16 or newer with enforced CHECK constraints. From the backend folder, after configuring .env, run the following. Skip creation for databases that already exist.

```sh
npm run db:create
npm run db:migrate
npm run db:create -- --env test
npm test
```

The tests use Node's built-in test runner and a separate MySQL database. Use migrations to manage the schema. The generated column and unique index are defined in the migration.

## Railway deployment

In the backend service, connect the GitHub repository and choose the branch to deploy. Use these settings when the repository contains both the frontend and backend.

| Setting | Value |
| --- | --- |
| Root directory | `/backend` |
| Pre-deploy command | `npm run db:migrate` |
| Start command | `npm start` |
| Healthcheck path | `/api/v1/health` |

Railway supplies `PORT`. Set a private `JWT_SECRET` of at least 32 random bytes. If the database service is named `MySQL`, use the following backend variables. Keep the secret separate and leave existing credentials masked.

```dotenv
NODE_ENV=production
DB_HOST=${{MySQL.MYSQLHOST}}
DB_PORT=${{MySQL.MYSQLPORT}}
DB_USER=${{MySQL.MYSQLUSER}}
DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
DB_NAME=${{MySQL.MYSQLDATABASE}}
EXPIRES_IN=1h
SALT_ROUNDS=12
ALLOW_DEMO_SEED=false
```

For the Railway MySQL connection, add one more backend variable named `DB_SSL_CA` before deploying. In a shell on the **MySQL** service, run `cat /var/lib/mysql/ca.pem` for the standard MySQL volume. Copy the entire public certificate, including the BEGIN CERTIFICATE and END CERTIFICATE lines, into the variable as a multiline value. Keep all private key files on the database server. If the file is missing, check the active MySQL data directory and `ssl_ca` setting before proceeding.

The API and Sequelize CLI use this instance's CA to validate TLS connections. If the database is replaced, obtain the new instance's CA. Local socket connections need no certificate. Check that the migration account can create triggers under the server's binary logging policy.

For a dedicated empty assignment demo, set `ALLOW_DEMO_SEED=true` and add distinct private `DEMO_PATIENT_PASSWORD` and `DEMO_DOCTOR_PASSWORD` values (at least 8 characters, at most 72 UTF-8 bytes each). Use `npm run db:setup-demo` as the first pre-deploy command to migrate and seed before accepting signups. After success, switch back to `npm run db:migrate`, set `ALLOW_DEMO_SEED=false` and remove the two demo password variables. These changes leave the accounts and their stored hashes intact. Production seed undo is disabled.

Check the migration logs. A successful `GET /api/v1/health` confirms that Express is running. To verify database access on the demo, sign in with a seeded patient and request `GET /api/v1/doctors` with the returned token.

## Backend phases

1. **Database foundation (complete)** — Users, Specializations, Doctors, DoctorAvailabilities and Appointments. Doctors can have multiple non-overlapping intervals per weekday (Sunday is 0). Use AvailabilityRepository for schedule writes so the overlap check runs under a doctor lock. MySQL triggers record cancellation and completion times in UTC. The migration account needs TRIGGER privileges. The unique key on doctor, date, start time and activeSlot protects concurrent bookings. Cancellation sets the generated value to NULL, releasing the slot while retaining history.
2. **Authentication and demo accounts (complete)** — patient registration, password hashing, login, role checks, fictional patient and doctor seeds.
3. **Doctor directory and schedules (complete)** — specialization filter and doctor-owned weekly hours.
4. **Available slots (complete)** — patients can request available 30-minute slots by doctor and clinic date.
5. **Booking (complete)** — patients can book a free 30-minute slot. Booking and schedule updates lock the same doctor, and duplicate bookings return HTTP 409.
6. **Appointment lifecycle (complete)** — patients can cancel future appointments, doctors can mark visits complete and both can view their own history.
7. **API verification and handoff** — concurrent HTTP tests, permissions, invalid requests, API docs, demo instructions and AI usage notes.

## Backend conventions

The [Airline Project template notes](docs/backend-template.md) map each reference service to the appointment app. Follow these conventions when adding features.

Local src/config/config.json settings are optional and ignored by Git. Environment variables take precedence. Test database names always end in _test.

## Authentication

Before starting the server, set JWT_SECRET in .env to at least 32 random bytes. Generate a value locally with `openssl rand -hex 32`. EXPIRES_IN defaults to 1h. SALT_ROUNDS defaults to 12 (allowed range 10–15). Keep .env and config.json out of Git.

For local demos, set DEMO_PATIENT_PASSWORD and DEMO_DOCTOR_PASSWORD in .env to different passwords (8 characters minimum, 72 UTF-8 bytes maximum). Run `npm run db:seed` after migrating. On an empty database the four seeders add 10 specializations, 10 patients and 10 doctors with weekly schedules, one doctor per specialization. They preserve existing credentials on repeat runs.

| Role | First login | Other logins | Password in .env |
| --- | --- | --- | --- |
| Patient | patient@example.test | patient2@example.test through patient10@example.test | DEMO_PATIENT_PASSWORD |
| Doctor | doctor@example.test | doctor2@example.test through doctor10@example.test | DEMO_DOCTOR_PASSWORD |

In development and test, the account seeders skip populated tables. Production requires explicit opt-in as described above. The doctor seeder requires users created by the tracked user seeder. Your local accounts may differ from this fresh-install list.

The seeders use a separate MySQL bookkeeping table called `DemoSeedRecords`. It records the IDs and identifying fields of rows inserted during a seed, without passwords. Each insert and its record are committed together. Undo targets those IDs and identifying fields only. It leaves legacy and pre-existing accounts alone. Foreign keys can block undo for doctors with schedules or appointments. Share test passwords privately.

| Method | Path | Request | Successful response data |
| --- | --- | --- | --- |
| POST | /api/v1/users/signup | JSON with name, email and password | Patient profile (201) |
| POST | /api/v1/users/signin | JSON with email and password | JWT string (200) |
| GET | /api/v1/health | No token required | API process status (200) |
| GET | /api/v1/info | Same token header as the profile route | API welcome message (200) |
| GET | /api/v1/users/user | x-access-token header containing the JWT, or Authorization Bearer token | Current account profile (200) |

Signup accepts patients only. Send the token returned in the signin response's data field. The API allows 120 requests per IP every two minutes. Signup and signin share a stricter limit of 20 requests in the same window. Errors include invalid input (400), unauthorized (401), forbidden role (403), duplicate email (409) and rate limit (429).

Use `AuthMiddleware.checkAuth` before `AuthMiddleware.authorizeDoctor` or `AuthMiddleware.authorizePatient`. Authentication fetches the account once. Use `req.user.id` for the ID and `req.user.role` for authorization. Resolve a doctor's profile using its userId before filtering appointments by doctorId.

## Doctor directory, working hours and appointments

Sign in with `POST http://localhost:3000/api/v1/users/signin`. In Postman, set the `x-access-token` header to the JWT returned in `data`. Use a patient login for the directory and a doctor login for working hours.

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| GET | /api/v1/doctors | Patient | Active doctors with name, experience and specialization |
| GET | /api/v1/doctors?specialization=Cardiology | Patient | Doctors matching the specialty name, or an empty list |
| GET | /api/v1/doctors/:id | Patient | One active doctor using the directory's doctor ID |
| GET | /api/v1/doctors/:id/slots?date=YYYY-MM-DD | Patient | Free 30-minute slots for a clinic date |
| POST | /api/v1/appointments | Patient | Book an available 30-minute slot |
| GET | /api/v1/appointments | Patient or doctor | Own appointments, optionally filtered by type and date |
| PATCH | /api/v1/appointments/:id/cancel | Patient | Cancel a booking before it starts |
| PATCH | /api/v1/appointments/:id/complete | Doctor | Mark a booked visit complete once it starts |
| GET | /api/v1/availability/user | Doctor | Own weekly shifts sorted by weekday and start time |
| PUT | /api/v1/availability/user | Doctor | Replace the entire weekly schedule |

For PUT, select **Body → raw → JSON**. This example sets two shifts on Monday and one on Wednesday. Omitted days become days off.

```json
{
  "availability": [
    { "dayOfWeek": 1, "startTime": "09:00", "endTime": "12:00" },
    { "dayOfWeek": 1, "startTime": "14:00", "endTime": "17:00" },
    { "dayOfWeek": 3, "startTime": "10:00", "endTime": "14:00" }
  ]
}
```

Days run from Sunday (0) to Saturday (6). Use Asia/Kolkata time and whole 30-minute intervals. Times accept HH:mm or HH:mm:00. A shift can end at 24:00. Adjacent shifts are allowed. Use `{"availability":[]}` to clear the schedule. The server identifies the doctor from the token.

Invalid input returns 400. Missing or invalid tokens return 401. Wrong roles return 403. Missing and inactive directory entries return 404. Overlaps and changes that would remove or misalign an ongoing or future booked slot return 409 and preserve the previous schedule.

## Available slots in Postman

Sign in as a patient and put the returned JWT in the `x-access-token` header. Use the doctor's directory ID and a date in Asia/Kolkata time. No request body is needed.

```http
GET http://localhost:3000/api/v1/doctors/10/slots?date=2027-01-04
```

On the current development schedule, doctor 10 works Mondays from 09:00 to 13:00 and 14:00 to 18:00. With no bookings, the example returns 16 slots. The first item in `data` looks like this.

```json
{ "startTime": "09:00:00", "endTime": "09:30:00" }
```

For the Sunday example, use `GET /api/v1/doctors/10/slots?date=2027-01-03`. A day off, past date or fully occupied day returns HTTP 200 with `data: []`. The demo schedules cover Monday through Friday.

The list excludes breaks, slots that have already started, and appointments with BOOKED or COMPLETED status. Cancelling releases a future slot. Looking up slots does not reserve them.

## Book an appointment in Postman

Choose a future date and copy a start time from the slot lookup. This example uses a different Monday to keep the slot collection's sample date free. A successful POST creates a real appointment in the connected database.

```http
POST http://localhost:3000/api/v1/appointments
Content-Type: application/json
x-access-token: <patient JWT>

{
  "doctorId": 10,
  "appointmentDate": "2027-01-11",
  "startTime": "09:00:00"
}
```

The server gets the patient ID from the token and the end time from the schedule. A free slot returns 201 with a BOOKED appointment. Repeat the request to check for 409, then fetch the slots for the same date to verify that the booked slot has disappeared. A past slot, break or misaligned start time returns 400.

## Appointment history and status changes in Postman

Use the `x-access-token` header on each request. The account determines which appointments appear. Patients see the doctor's name and specialization. Doctors see the patient's name.

| Request | Result |
| --- | --- |
| `GET /api/v1/appointments` | All of your appointments in chronological order |
| `GET /api/v1/appointments?type=upcoming` | Booked appointments that have yet to end, including visits in progress |
| `GET /api/v1/appointments?type=past` | Ended, completed and cancelled visits, newest scheduled time first |
| `GET /api/v1/appointments?date=2027-01-11` | Appointments on that clinic date. You can also add `&type=upcoming` or `&type=past` |

Copy the appointment's `id` from the list into the URL. Both PATCH requests take an empty body and return the updated appointment with HTTP 200. All cutoffs use Asia/Kolkata time.

- With the patient's token, send `PATCH /api/v1/appointments/42/cancel` before the scheduled start. The record moves to history with status `CANCELLED` and a `cancelledAt` timestamp. The slot becomes available again.
- With the assigned doctor's token, send `PATCH /api/v1/appointments/43/complete` at or after the scheduled start of a booked visit. The record moves to history with status `COMPLETED` and a `completedAt` timestamp.

The API returns 403 for the wrong role, 404 for a missing appointment or one owned by another account, and 409 for an invalid time or a repeated status change. Each transaction prints its ID and COMMIT or ROLLBACK in the backend terminal.

Use one valid calendar date. Missing, repeated and invalid dates return 400. Missing or invalid credentials return 401, doctor accounts receive 403, and missing or inactive doctors return 404.
