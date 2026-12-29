# Rudrakavach

Monolithic doctor appointment booking app built with React 19, Vite 7, Express 5, Sequelize 6, and MySQL 8. Patients register, filter doctors by specialization, book or cancel 30-minute appointments (`Asia/Kolkata`), and view history. Doctors log in, manage weekly working hours (including split shifts), and mark started visits as completed.

> This README is the current source of truth (reflects the implemented React frontend and 30-minute slots; older notes in `backend/README.md` still mention one-hour slots).

## Core Rules (Backend & DB Enforced)

- **No double booking:** A doctor's slot can be booked only once, even under simultaneous requests.
- **Time & schedule bounds:** No past bookings, no bookings outside working hours or during breaks, and no schedule edits that remove or misalign upcoming `BOOKED` visits (`409`).
- **Strict ownership:** Patients see and cancel only their own bookings; doctors see and complete only their own schedule. Wrong role returns `403`; another user's appointment ID returns `404`.
- **History preserved:** Cancellation sets `status = CANCELLED` and `activeSlot = NULL`, keeping the row while releasing the slot for rebooking.
- **Monolith & security:** Single Express API + MySQL 8 database. Passwords use `bcrypt` (cost 12, 72-byte limit, excluded by `defaultScope`). JWTs use `HS256` with `>= 32`-byte `JWT_SECRET`, and role checks read from the DB on every request. Extra injected fields (`role`, `patientId`, `doctorId`, `endTime`, `status`) are rejected.

## Architecture

![System Architecture](docs/diagrams/architecture.svg)

## Booking & Concurrency Flow

Both booking and schedule replacement lock the same `Doctors` row (`FOR UPDATE`). MySQL's unique index on `(doctorId, appointmentDate, startTime, activeSlot)` enforces uniqueness even under stale reads.

![Booking and Concurrency Flow](docs/diagrams/booking-flow.svg)

## Appointment Lifecycle

![Appointment Lifecycle](docs/diagrams/lifecycle.svg)

## Database Design

![Database ER Diagram](docs/diagrams/er-diagram.svg)

- All foreign keys use `ON DELETE RESTRICT`.
- `Appointments.activeSlot` is a stored generated column (`NULL` when `CANCELLED`, otherwise `1`), allowing repeated cancelled rows while enforcing one active booking per slot.
- Triggers enforce **30-minute** duration on inserts and time edits (`appointment_duration_INSERT`/`UPDATE`) and stamp `cancelledAt` / `completedAt` in UTC (`appointment_dates_INSERT`/`UPDATE`). The `CHECK` constraint keeps `IN (1800, 3600)` so legacy one-hour rows remain valid on status updates.
- `DemoSeedRecords` tracks seeded row IDs (without passwords) for safe seed undo in dev/test only.

## API Reference

Base URL: `http://localhost:3000/api/v1` · Auth header: `x-access-token: <JWT>` (or `Authorization: Bearer <JWT>`).
Rate limits: `120` req/IP per 2 min globally; `20` req/IP per 2 min for `signup`/`signin`.

| Method | Path | Access | Notes / Status |
| --- | --- | --- | --- |
| `GET` | `/info` | Auth | API health/welcome (`200`) |
| `POST` | `/users/signup` | Public | `{ name, email, password }` -> patient profile (`201`, dup `409`) |
| `POST` | `/users/signin` | Public | `{ email, password }` -> JWT string (`200`, bad `401`) |
| `GET` | `/users/user` | Auth | Current user profile, no `passwordHash` (`200`) |
| `GET` | `/doctors` | Patient | Active doctors; optional `?specialization=...` (`200`) |
| `GET` | `/doctors/:id` | Patient | Single active doctor (`200`, missing/inactive `404`) |
| `GET` | `/doctors/:id/slots` | Patient | Required `?date=YYYY-MM-DD`; free 30-min slots (`200`) |
| `POST` | `/appointments` | Patient | `{ doctorId, appointmentDate, startTime }` (`201`, conflict `409`) |
| `GET` | `/appointments` | Both | Own visits; optional `?type=upcoming\|past&date=YYYY-MM-DD` (`200`) |
| `PATCH` | `/appointments/:id/cancel` | Patient | Empty body; before start time only (`200`, `404`, `409`) |
| `PATCH` | `/appointments/:id/complete` | Doctor | Empty body; at/after start time only (`200`, `404`, `409`) |
| `GET` | `/availability/user` | Doctor | Own sorted weekly shifts (`200`) |
| `PUT` | `/availability/user` | Doctor | `{ availability: [{ dayOfWeek: 0..6, startTime, endTime }] }` (`200`, `409`) |

## How to Run Locally

Prerequisites: **Node.js 22.12+** and **MySQL 8.0.16+** (with `CHECK` and `TRIGGER` privileges).

```sh
npm ci --prefix backend
npm ci --prefix frontend
cp -n backend/.env.example backend/.env
```

Set `DB_*`, `JWT_SECRET` (`openssl rand -hex 32`), `DEMO_PATIENT_PASSWORD`, and `DEMO_DOCTOR_PASSWORD` (two distinct passwords, 8 chars min / 72 bytes max) in `backend/.env`. Never commit `.env` or `config.json`.

```sh
# Terminal 1: database + API (port 3000)
npm --prefix backend run db:create
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
npm --prefix backend run dev

# Terminal 2: React frontend (Vite proxies /api to backend; override with VITE_API_TARGET)
npm --prefix frontend run dev

# Production frontend build check
npm --prefix frontend run build
```