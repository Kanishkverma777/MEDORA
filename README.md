# Rudrakavach

Doctor appointment booking application built as a single monolithic backend (Express 5, Sequelize 6, MySQL 8) with a React 19 + Vite 7 frontend. Patients can sign up, browse active doctors by specialization, inspect available 30-minute slots in India Standard Time (`Asia/Kolkata`), book and cancel appointments, and view upcoming and past history. Doctors can log in, manage weekly working hours (including split shifts), view their schedule, and mark started visits as completed.

> This root README is the current source of truth for the repository. It reflects the implemented React frontend and the active 30-minute slot duration (some older notes in `backend/README.md` still refer to one-hour slots).

---

## Table of Contents

1. [Features and Rules](#features-and-rules)
2. [Tech Stack and Why It Was Chosen](#tech-stack-and-why-it-was-chosen)
3. [Architecture Flow](#architecture-flow)
4. [Appointment Booking and Concurrency Flow](#appointment-booking-and-concurrency-flow)
5. [Appointment Lifecycle](#appointment-lifecycle)
6. [Database Design](#database-design)
7. [API Reference](#api-reference)
8. [Security and Data Privacy](#security-and-data-privacy)
9. [How to Run Locally](#how-to-run-locally)
10. [Test Logins (Fictional Data Only)](#test-logins-fictional-data-only)
11. [Automated Tests and Verification](#automated-tests-and-verification)
12. [Deployment Notes](#deployment-notes)
13. [Where AI Was Used](#where-ai-was-used)
14. [What I Would Improve](#what-i-would-improve)

---

## Features and Rules

### Patient Capabilities
- Sign up (`PATIENT` role only) and sign in.
- View active doctors and filter by specialization (and search by name on the frontend).
- View a doctor's free 30-minute slots for a chosen clinic date (`Asia/Kolkata`).
- Book an available slot, cancel a booking before its start time, and view upcoming and past/cancelled appointments.

### Doctor Capabilities
- Sign in using pre-created doctor accounts.
- Configure weekly working days and hours, including multiple non-overlapping split shifts per day (shifts must be multiples of 30 minutes; adjacent shifts are allowed; shifts can end at `24:00`).
- View only their own appointments (upcoming or past/cancelled, optionally filtered by date) and mark a booked appointment as completed once its start time has arrived.

### Enforced Backend and Database Rules
- **No double booking:** A doctor's slot can be booked only once, even under simultaneous requests.
- **Time and schedule bounds:** Appointments cannot be booked in the past, after a slot has started, on a day off, during a break, or outside the doctor's 30-minute shift grid (`Asia/Kolkata`).
- **Schedule protection:** Working-hours updates cannot remove or misalign any ongoing or upcoming `BOOKED` appointment (`409 Conflict`).
- **Strict ownership:** Patients can see and cancel only their own appointments; doctors can see and complete only their own schedule. Accessing another user's appointment ID returns `404`; calling another role's endpoint returns `403`.
- **History preservation:** Cancelling an appointment keeps the row in `Appointments` with `status = CANCELLED` and a UTC `cancelledAt` timestamp, while releasing the slot for rebooking.
- **Server-side enforcement:** All validation, authorization, ownership checks, time cutoffs, locking, and constraints are enforced by the backend and MySQL, not only in the React UI.

---

## Tech Stack and Why It Was Chosen

| Layer | Technology | Role and Notes |
| --- | --- | --- |
| Frontend | React 19, React Router 7, Vite 7, `lucide-react`, plain CSS | Minimal SPA with zero UI framework overhead; Vite proxies `/api` to Express in development. |
| Backend | Node.js 22.12+, Express 5, `express-rate-limit`, `winston` | Single monolithic REST API organized into routes, middleware, controllers, services, and repositories. |
| Auth & Crypto | `bcrypt`, `jsonwebtoken` (`HS256`) | Password hashing (default 12 salt rounds) and signed JWT verification with DB-backed role lookup. |
| Database | MySQL 8.0.16+, Sequelize 6, `sequelize-cli`, `mysql2` | Relational integrity, row-level locking (`FOR UPDATE`), `SERIALIZABLE` booking transactions, generated columns, `CHECK` constraints, and triggers. |
| Testing | Node.js built-in test runner (`node --test`) | Unit, API, concurrency, auth, and database-constraint tests against a dedicated `*_test` database. |

Alternatives considered: a document database (MongoDB) makes strict relational foreign keys, generated-column unique indexes, and multi-row locking harder than MySQL; microservices would add unnecessary operational complexity for an appointment app.

---

## Architecture Flow

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#ffffff', 'primaryColor': '#ffffff', 'primaryTextColor': '#000000', 'primaryBorderColor': '#000000', 'lineColor': '#000000', 'secondaryColor': '#ffffff', 'tertiaryColor': '#ffffff', 'edgeLabelBackground': '#ffffff', 'clusterBkg': '#ffffff', 'clusterBorder': '#000000'}}}%%
flowchart LR
    subgraph Client["Frontend (React + Vite)"]
        UI["Pages: Home, Auth, Doctors, Booking, Appointments, Availability"]
        API["API Client (fetch + x-access-token)"]
        UI --> API
    end

    subgraph Server["Monolithic Backend (Express 5)"]
        LIM["Rate Limiter"]
        MW["Auth & Validation Middleware"]
        CTRL["Controllers"]
        SVC["Services (Business Logic & Transactions)"]
        REPO["Repositories (Sequelize)"]
        LIM --> MW --> CTRL --> SVC --> REPO
    end

    subgraph DB["MySQL 8 Database"]
        TABLES["Tables, Unique Indexes, CHECK Constraints, Triggers"]
    end

    API -->|"/api/v1 (JSON)"| LIM
    REPO -->|"SQL (Transactions & Row Locks)"| TABLES
    TABLES -->|"Rows / Constraint Errors"| REPO
    CTRL -->|"JSON Response (success / error)"| API
```

---

## Appointment Booking and Concurrency Flow

When two patients attempt to book the same doctor and time simultaneously, both requests serialize on the same `Doctors` row lock inside a `SERIALIZABLE` transaction. MySQL's unique index (`unique_doctor_slot`) acts as a final database-level safeguard even if a read were stale.

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#ffffff', 'primaryColor': '#ffffff', 'primaryTextColor': '#000000', 'primaryBorderColor': '#000000', 'lineColor': '#000000', 'actorBkg': '#ffffff', 'actorBorder': '#000000', 'actorTextColor': '#000000', 'actorLineColor': '#000000', 'signalColor': '#000000', 'signalTextColor': '#000000', 'labelBoxBkgColor': '#ffffff', 'labelBoxBorderColor': '#000000', 'labelTextColor': '#000000', 'loopTextColor': '#000000', 'noteBkgColor': '#ffffff', 'noteBorderColor': '#000000', 'noteTextColor': '#000000', 'activationBkgColor': '#ffffff', 'activationBorderColor': '#000000'}}}%%
sequenceDiagram
    participant P as Patient Browser
    participant E as Express API
    participant S as AppointmentService
    participant M as MySQL 8

    P->>E: POST /api/v1/appointments
    E->>E: checkAuth, authorizePatient, validateCreateRequest
    E->>S: createAppointment(doctorId, patientId, date, startTime)
    S->>M: BEGIN (SERIALIZABLE)
    S->>M: SELECT doctor FOR UPDATE
    M-->>S: Doctor row locked
    S->>M: SELECT DoctorAvailabilities and occupied Appointments
    M-->>S: Shifts and non-cancelled bookings
    alt Past time, inactive doctor, or outside 30-min shift grid
        S->>M: ROLLBACK
        S-->>E: 400 Bad Request / 404 Not Found
        E-->>P: Error JSON
    else Slot already occupied
        S->>M: ROLLBACK
        S-->>E: 409 Conflict
        E-->>P: Error JSON
    else Slot is free
        S->>M: INSERT INTO Appointments (BOOKED, activeSlot = 1)
        Note over M: Triggers validate 30-min duration and unique_doctor_slot enforces uniqueness
        alt Unique constraint conflict
            M-->>S: ER_DUP_ENTRY
            S->>M: ROLLBACK
            S-->>E: 409 Conflict
            E-->>P: Error JSON
        else Deadlock (up to 2 retries)
            M-->>S: ER_LOCK_DEADLOCK (rolled back)
            S->>S: Retry transaction
        else Success
            S->>M: COMMIT
            S-->>E: 201 Created (BOOKED appointment)
            E-->>P: Confirmation JSON
        end
    end
```

Doctor schedule updates (`PUT /api/v1/availability/user`) lock the same `Doctors` row (`FOR UPDATE`) before checking upcoming `BOOKED` appointments, so a booking and a conflicting schedule edit cannot both commit.

---

## Appointment Lifecycle

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#ffffff', 'primaryColor': '#ffffff', 'primaryTextColor': '#000000', 'primaryBorderColor': '#000000', 'lineColor': '#000000', 'labelColor': '#000000', 'edgeLabelBackground': '#ffffff'}}}%%
stateDiagram-v2
    [*] --> BOOKED : Patient books free slot (activeSlot = 1)
    BOOKED --> CANCELLED : Owner patient cancels before startTime (activeSlot = NULL, cancelledAt stamped)
    BOOKED --> COMPLETED : Assigned doctor completes at or after startTime (activeSlot = 1, completedAt stamped)
    CANCELLED --> [*] : Stays in history, slot can be booked again
    COMPLETED --> [*] : Stays in history, slot remains occupied
```

---

## Database Design

### Entity-Relationship Diagram

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'background': '#ffffff', 'primaryColor': '#ffffff', 'primaryTextColor': '#000000', 'primaryBorderColor': '#000000', 'lineColor': '#000000', 'textColor': '#000000', 'attributeBackgroundColorOdd': '#ffffff', 'attributeBackgroundColorEven': '#ffffff'}}}%%
erDiagram
    USERS ||--o| DOCTORS : "has profile (userId, unique)"
    SPECIALIZATIONS ||--o{ DOCTORS : "categorizes (specializationId)"
    DOCTORS ||--o{ DOCTOR_AVAILABILITIES : "works shifts (doctorId)"
    DOCTORS ||--o{ APPOINTMENTS : "receives bookings (doctorId)"
    USERS ||--o{ APPOINTMENTS : "books as patient (patientId)"

    USERS {
        int id PK
        string name
        string email UK
        string passwordHash
        enum role "PATIENT | DOCTOR"
        datetime createdAt
        datetime updatedAt
    }

    SPECIALIZATIONS {
        int id PK
        string name UK
        datetime createdAt
        datetime updatedAt
    }

    DOCTORS {
        int id PK
        int userId FK "unique"
        int specializationId FK
        boolean isActive
        int experience "unsigned, nullable"
        datetime createdAt
        datetime updatedAt
    }

    DOCTOR_AVAILABILITIES {
        int id PK
        int doctorId FK
        int dayOfWeek "CHECK 0..6 (0=Sun)"
        time startTime "CHECK >= 00:00:00"
        time endTime "CHECK <= 24:00:00, > startTime"
        datetime createdAt
        datetime updatedAt
    }

    APPOINTMENTS {
        int id PK
        int patientId FK
        int doctorId FK
        date appointmentDate
        time startTime
        time endTime "30 min enforced by trigger"
        enum status "BOOKED | CANCELLED | COMPLETED"
        tinyint activeSlot "GENERATED: NULL if CANCELLED else 1"
        datetime cancelledAt "UTC, trigger-managed"
        datetime completedAt "UTC, trigger-managed"
        datetime createdAt
        datetime updatedAt
    }

    DEMO_SEED_RECORDS {
        string sourceTable PK
        text records "JSON IDs for safe seed undo"
    }
```

### Key Constraints, Indexes, and Triggers
- **Foreign keys:** All foreign keys use `ON DELETE RESTRICT` to prevent accidental orphaned records or history loss.
- **`DoctorAvailabilities`:**
  - Unique key `(doctorId, dayOfWeek, startTime)`.
  - `CHECK (dayOfWeek BETWEEN 0 AND 6)` and `CHECK (startTime >= '00:00:00' AND endTime <= '24:00:00' AND startTime < endTime)`.
  - Overlap checks and 30-minute shift-multiple validation run inside `AvailabilityRepository` under a doctor row lock.
- **`Appointments`:**
  - Stored generated column: `activeSlot TINYINT GENERATED ALWAYS AS (CASE WHEN status = 'CANCELLED' THEN NULL ELSE 1 END) STORED`.
  - Unique index: `unique_doctor_slot (doctorId, appointmentDate, startTime, activeSlot)`. Because MySQL permits multiple `NULL` values in a unique index, any number of cancelled rows can remain in history while only one `BOOKED` or `COMPLETED` row can exist for a doctor/date/startTime.
  - Query index: `patient_schedule (patientId, appointmentDate, startTime)`.
  - Duration triggers (`appointment_duration_INSERT`, `appointment_duration_UPDATE`): Enforce 1800 seconds (30 minutes) on all new inserts and time changes. The table `CHECK` constraint `appointment_duration` permits `IN (1800, 3600)` so legacy one-hour rows remain valid when only their status changes (see migration `20261229001000-restore-half-hour-appointments.js`).
  - Timestamp triggers (`appointment_dates_INSERT`, `appointment_dates_UPDATE`): Automatically populate `cancelledAt` or `completedAt` in UTC and clear the other timestamp, even for direct SQL updates.
- **`DemoSeedRecords`:** Bookkeeping table created by the dev/test seeders to record seeded row IDs without passwords so `db:seed:undo` only deletes rows inserted by those seeders.

---

## API Reference

Base URL (local): `http://localhost:3000/api/v1`

Authentication header: `x-access-token: <JWT>` (or `Authorization: Bearer <JWT>`).

Response envelopes:
- Success: `{ "success": true, "message": "...", "data": ..., "error": {} }`
- Error: `{ "success": false, "message": "...", "data": {}, "error": { "statusCode": ..., "explanation": ... } }`

Rate limits:
- Global API limit: **120 requests per IP per 2 minutes**.
- Auth limit (`POST /users/signup`, `POST /users/signin`): **20 requests per IP per 2 minutes**.

| Method | Path | Access | Input / Query | Success | Key Error Codes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/info` | Authenticated | None | `200` API welcome message | `401`, `429` |
| `POST` | `/users/signup` | Public | JSON: `name`, `email`, `password` (8 chars min, 72 bytes max; no extra fields) | `201` Patient profile (`id`, `name`, `email`, `role`) | `400`, `409`, `429` |
| `POST` | `/users/signin` | Public | JSON: `email`, `password` (no extra fields) | `200` Signed JWT string in `data` | `400`, `401`, `429` |
| `GET` | `/users/user` | Authenticated | None | `200` Current user profile (no `passwordHash`) | `401`, `429` |
| `GET` | `/doctors` | Patient | Optional `?specialization=Cardiology` (single string) | `200` Active doctors with `User.name` and `Specialization` | `400`, `401`, `403` |
| `GET` | `/doctors/:id` | Patient | Path `:id` (positive int) | `200` Single active doctor | `400`, `401`, `403`, `404` |
| `GET` | `/doctors/:id/slots` | Patient | Path `:id`, required `?date=YYYY-MM-DD` (single valid date) | `200` Free 30-min `{ startTime, endTime }` slots (`[]` for past/off/full days) | `400`, `401`, `403`, `404` |
| `POST` | `/appointments` | Patient | JSON: `doctorId`, `appointmentDate` (`YYYY-MM-DD`), `startTime` (`HH:mm` or `HH:mm:00`; no extra fields) | `201` Created `BOOKED` appointment | `400`, `401`, `403`, `404`, `409` |
| `GET` | `/appointments` | Patient or Doctor | Optional `?type=upcoming\|past` and/or `?date=YYYY-MM-DD` | `200` Own appointments (`Cache-Control: no-store`) | `400`, `401`, `403` |
| `PATCH` | `/appointments/:id/cancel` | Patient | Path `:id` only (empty body, no query params) | `200` Updated `CANCELLED` appointment with `cancelledAt` | `400`, `401`, `403`, `404`, `409` |
| `PATCH` | `/appointments/:id/complete` | Doctor | Path `:id` only (empty body, no query params) | `200` Updated `COMPLETED` appointment with `completedAt` | `400`, `401`, `403`, `404`, `409` |
| `GET` | `/availability/user` | Doctor | None | `200` Own weekly shifts sorted by `dayOfWeek`, `startTime` | `401`, `403`, `404` |
| `PUT` | `/availability/user` | Doctor | JSON: `{ "availability": [{ "dayOfWeek": 0..6, "startTime": "HH:mm", "endTime": "HH:mm" }] }` (empty array clears week) | `200` Saved sorted weekly shifts | `400`, `401`, `403`, `404`, `409` |

Notes on HTTP choices:
- `POST` creates bookings and auth records (`201`).
- `PUT` replaces the doctor's entire weekly schedule atomically.
- `PATCH` performs single-resource state transitions (`cancel`, `complete`) with empty bodies to prevent arbitrary field overwrites.
- `404` is returned instead of `403` when an authenticated user requests another user's appointment ID, avoiding leaking whether the ID exists.
- All appointment dates and cutoffs use `Asia/Kolkata` (IST).

---

## Security and Data Privacy

- **Password hashing:** `bcrypt` with configurable `SALT_ROUNDS` (default `12`, allowed range `10`–`15`). Inputs longer than 72 UTF-8 bytes are rejected to prevent silent bcrypt truncation.
- **Credential exclusion:** The `User` model stores hashes in `passwordHash` and excludes the attribute in `defaultScope`. Doctor directory responses return only `id`, `experience`, `User.name`, and `Specialization`.
- **JWT handling:** Signed and verified explicitly with `HS256`. Server startup fails if `JWT_SECRET` is missing or shorter than 32 bytes. Role checks read `user.role` from the database on each request rather than trusting a role claim in the token.
- **Strict input whitelisting:** Request middleware rejects unexpected keys (`role` on signup, `patientId`/`endTime`/`status` on booking, `doctorId` on availability, any body/query on `cancel`/`complete`).
- **Secret hygiene:** `backend/.env` and `backend/src/config/config.json` are listed in `.gitignore` and excluded from Git history. Only `backend/.env.example` (with empty secrets) is committed.
- **Fictional data only:** Seeded accounts use synthetic names and `@example.test` emails. Seeders abort if `NODE_ENV=production`.

---

## How to Run Locally

### Prerequisites
- **Node.js 22.12+**
- **MySQL 8.0.16+** (with `CHECK` constraint enforcement and `TRIGGER` privilege for the DB user)

### 1. Install dependencies and configure environment

Run from the repository root:

```sh
npm ci --prefix backend
npm ci --prefix frontend
cp -n backend/.env.example backend/.env
```

Edit `backend/.env` and set:
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET` — generate locally with `openssl rand -hex 32`
- `DEMO_PATIENT_PASSWORD` and `DEMO_DOCTOR_PASSWORD` — two different passwords (8 chars minimum, 72 bytes maximum)

Keep existing local secrets when updating a checkout. Never commit `backend/.env`.

### 2. Set up the database and start the backend

```sh
npm --prefix backend run db:create
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
npm --prefix backend run dev
```

Skip `db:create` if the database already exists. `db:seed` is optional and intended only for a fresh development database (it seeds 10 specializations, 10 patients, 10 doctors, and default Mon–Fri working hours).

### 3. Start the frontend (second terminal)

```sh
npm --prefix frontend run dev
```

The backend listens on `http://127.0.0.1:3000` by default. Vite proxies `/api` requests to the backend (override with `VITE_API_TARGET`).

### 4. Production build check (frontend)

```sh
npm --prefix frontend run build
```

---

## Test Logins (Fictional Data Only)

Created by `npm --prefix backend run db:seed` on an empty development database:

| Role | Primary Login | Additional Seeded Logins | Password Source |
| --- | --- | --- | --- |
| Patient | `patient@example.test` | `patient2@example.test` to `patient10@example.test` | `DEMO_PATIENT_PASSWORD` in `backend/.env` |
| Doctor | `doctor@example.test` | `doctor2@example.test` to `doctor10@example.test` | `DEMO_DOCTOR_PASSWORD` in `backend/.env` |

Share the actual demo passwords privately when submitting — never commit them to GitHub. Seeded doctors receive default Mon–Fri shifts (Mon `09:00–13:00` and `14:00–18:00`, Tue `10:00–16:00`, Wed `09:00–17:00`, Thu `10:00–15:00`, Fri `09:00–13:00`).

---

## Automated Tests and Verification

Create the separate test database once (the backend automatically appends `_test` to `DB_NAME` in test mode):

```sh
npm --prefix backend run db:create -- --env test
npm --prefix backend test
```

To run only the pure slot/date unit tests without MySQL:

```sh
node --test backend/tests/slots.test.js
```

### Test Suites (5 files)

| File | Coverage |
| --- | --- |
| `backend/tests/appointment.test.js` | Auth/RBAC, ownership isolation, invalid dates/breaks/past slots, **concurrent double booking (`Promise.all` -> one `201`, one `409`)**, **stale-read fallback hitting MySQL unique index**, transaction rollback on failure, cancel & rebook preserving history, exact IST cutoff timer test, concurrent booking vs. schedule change race. |
| `backend/tests/schema.test.js` | **Concurrent direct DB inserts (unique index)**, rebooking after cancellation, completion timestamps, overlapping shift rejection, concurrent overlapping shift writes, password exclusion, shared-transaction repositories, trigger rejecting 60-min inserts. |
| `backend/tests/auth.test.js` | Role-injection rejection, bcrypt hash verification, duplicate email (`409`, case-insensitive), patient/doctor login, Bearer and `x-access-token` headers, expired/invalid tokens, 72-byte limit, single DB lookup per auth check, sign-in rate limit isolation. |
| `backend/tests/doctor.test.js` | Active-only directory, specialization filter, hidden private fields, inactive doctor `404`, weekly replacement sorting, booking-coverage conflicts (`409`), simultaneous weekly replacements, slot lookup validation and cancellation release. |
| `backend/tests/slots.test.js` | Calendar date validation, IST midnight rollover, shift-aligned start offsets, partial overlaps, and `24:00` boundary. |

Postman collection: `backend/docs/slots.postman_collection.json`.

---

## Deployment Notes

- **Live link:** Not deployed yet; the project is currently configured for local execution.
- **How I would deploy it (free-tier options):**
  - Provision a managed MySQL 8 instance with `TRIGGER` privileges and run `db:migrate` with production environment variables.
  - Deploy the Express API as a single web service (e.g., Render, Railway, or Fly.io) with `JWT_SECRET`, DB credentials, and `NODE_ENV=production`.
  - Either build and serve `frontend/dist` from the same host/reverse proxy with SPA history fallback to `index.html` and `/api` proxied to Express, or host `frontend/dist` on a static host (e.g., Vercel/Netlify) with an API rewrite rule.
- **First checks if production stops working:** Process health/logs and `GET /api/v1/info`, MySQL connectivity and migration status, `JWT_SECRET` / env vars, `/api` proxy routing, `429` rate-limit hits, and `COMMIT`/`ROLLBACK` transaction logs.

---

## Where AI Was Used

> Note: Adjust these bullets before submitting so they accurately reflect every place you used AI tools during development.

- **Codebase review and auditing:** Reviewing the frontend code (`frontend/src/*`) for UX, accessibility, caching, and edge-case bugs, and auditing the backend against the assignment rules (concurrency, authorization, secrets, and tests).
- **Documentation:** Generating and structuring this `README.md` (API table, database schema summary, verification instructions, and black-and-white Mermaid flow diagrams).
- **Issues caught during review (and verified against code):**
  - Earlier documentation still described one-hour slots and claimed the React screens were still planned, while the actual migrations (`20261229001000-restore-half-hour-appointments.js`) and React pages enforce 30-minute slots.
  - Frontend edge cases such as `Availability.jsx` shift-addition near `23:30`/`24:00`, `Doctors.jsx` repeated `/slots` fetches during name filtering, and missing error-recovery controls in a few dialogs (listed under *What I Would Improve*).
- **How AI output was checked:** Verified every documented route, middleware rule, constraint, trigger, and test case directly against the source files, ran the frontend Vite production build, executed `slots.test.js`, and confirmed secret hygiene with `git ls-files` and `git grep`.

---

## What I Would Improve

### Backend
- Add a global Express JSON error-handling middleware in `backend/src/index.js` so malformed JSON bodies return consistent `{ success: false, ... }` JSON instead of default HTML errors.
- Add pagination for `GET /api/v1/appointments` and `GET /api/v1/doctors` as record counts grow.
- Prevent a single **patient** from booking overlapping appointments with two different doctors at the same time (currently prevented per doctor only).
- Pass explicit `hourCycle: 'h23'` in `getClinicDateTime()` (and frontend `nowIST()`) to eliminate any midnight `24:xx:xx` locale formatting edge case.
- Serve `frontend/dist` directly from Express in production (or add a `Dockerfile` / deployment config) for true single-process deployment.
- Move authentication tokens from `sessionStorage` to `HttpOnly; Secure; SameSite` cookies to reduce XSS exposure and support multi-tab sessions.
- Update `backend/README.md` to match the 30-minute slot duration and current Phase 7 completion status.

### Frontend
- Fix `Availability.jsx` edge cases: handle `add()` when the last shift ends at `23:30`/`24:00` or when shifts are unsorted, use stable keys instead of array index `j`, clarify `24:00` end-of-day display (currently rendered as `12:00 AM`), sort rows in `group()`, add `step="1800"` to time inputs, add an explicit Cancel button in the clear-week dialog, and prompt before discarding unsaved changes during in-app navigation.
- Fix `Booking.jsx`: resync the 7-day strip `start` date when `?date=` changes via browser navigation, and clear/bind `chosen` to its selected date so dialog state never drifts.
- Optimize `Doctors.jsx`: eliminate N+1 `/slots` refetching when typing in the name filter (keep cached results per `doctorId + date` or avoid unmounting cards).
- Improve error handling and resilience: add a React Error Boundary; avoid locking out `/` in `App.jsx` when initial profile fetch fails with a non-401 error; keep a close/back button in the `Appointments.jsx` error dialog; format array/object `error.explanation` values cleanly in `api.js`; add a fallback for `AbortSignal.any()` on older browsers; fix the `"Completed"` fallback for unknown appointment statuses and `"1 years"` singular grammar.
- Improve accessibility and responsiveness: raise contrast on placeholder text (`#718097`) and unchecked toggle track (`#8f9fb3`); close mobile navigation on outside click; pass a contextual `label` prop to `DateField`; use `useId()` in `Dialog`; keep `.searchbar` sizing consistent across tablet breakpoints; add route-level code splitting and WebP/AVIF hero assets.
- Add frontend quality tooling (`eslint`, `prettier`, and Vitest / Testing Library tests).
- Add missing product conveniences: password-reset flow, individual date-clear buttons on Home/Doctors filters, and optional public doctor browsing before sign-in.
