# VAIDYA

Monolithic doctor appointment booking app built with React 19, Vite 7, Express 5, Sequelize 6, and MySQL 8. Patients register, filter doctors by specialization, book or cancel 30-minute appointments (`Asia/Kolkata`), and view history. Doctors log in, manage weekly working hours (including split shifts), and mark started visits as completed.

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

All paths below are relative to `http://localhost:3000/api/v1`. Send request bodies as JSON with `Content-Type: application/json`. Dates and times use the clinic's time zone (`Asia/Kolkata`).

**Authentication** — Sign in and copy the JWT from the response's `data` field. Send it as `Authorization: Bearer <JWT>` or `x-access-token: <JWT>` on protected requests. **Both** means either a signed-in patient or a signed-in doctor.

**Rate limits** — Each IP can make 120 requests every 2 minutes. Sign-up and sign-in share an additional limit of 20 requests per IP in that window.

| Method | Path | Access | What it does |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Confirms the API is running (`200`). It does not check MySQL connectivity. |
| `GET` | `/info` | Both | Returns a welcome message (`200`). Use it to check your token. |
| `POST` | `/users/signup` | Public | Creates a patient account from `name`, `email` and `password` (`201`). An existing email returns `409`. |
| `POST` | `/users/signin` | Public | Exchanges an email and password for a JWT (`200`). Invalid credentials return `401`. |
| `GET` | `/users/user` | Both | Returns your profile and role without the password hash (`200`). |
| `GET` | `/doctors` | Patient | Lists active doctors (`200`). Filter by specialty with `?specialization=Cardiology`. |
| `GET` | `/doctors/:id` | Patient | Returns one doctor's profile (`200`) or `404` if the doctor is missing or inactive. |
| `GET` | `/doctors/:id/slots` | Patient | Requires `?date=YYYY-MM-DD`. Returns available 30-minute slots (`200`), or an empty list if none are free. |
| `POST` | `/appointments` | Patient | Books a slot for the signed-in patient (`201`). The server calculates the end time. |
| `GET` | `/appointments` | Both | Lists your appointments (`200`). Filter by `type=upcoming` or `type=past`, by `date=YYYY-MM-DD`, or by both. |
| `PATCH` | `/appointments/:id/cancel` | Patient | Cancels your booking before it starts and releases the slot (`200`). Send an empty body. |
| `PATCH` | `/appointments/:id/complete` | Doctor | Marks your visit complete at or after its start time (`200`). Send an empty body. |
| `GET` | `/availability/user` | Doctor | Returns your weekly shifts sorted by day and start time (`200`). |
| `PUT` | `/availability/user` | Doctor | Replaces your full weekly schedule (`200`). Send an `availability` array of shifts with `dayOfWeek` (0 = Sunday), `startTime` and `endTime`. Overlaps or conflicts with upcoming bookings return `409`. |

For both appointment updates, `404` means the appointment is missing or belongs to another user. A `409` means the appointment's status or start time prevents the change.

### Example patient booking

1. Sign in with `POST /users/signin` using a registered patient's credentials. Include the returned token in the next two requests.

   ```json
   { "email": "patient@example.test", "password": "<your-password>" }
   ```

2. Check availability with `GET /doctors/1/slots?date=2027-01-04`. Substitute an active doctor's ID and a future date.
3. Send `POST /appointments` with the same doctor and date and a start time from the available slots.

   ```json
   { "doctorId": 1, "appointmentDate": "2027-01-04", "startTime": "09:00" }
   ```

If another patient books that slot first, the API returns `409 Conflict`. Fetch the slots again and choose another time.

## How to Run Locally

Install Git, **Node.js 22.12+** with npm, and **MySQL 8.0.16+**. Start MySQL and use an account that can create the local database, tables, and triggers.

### 1. Clone the repository

```sh
git clone https://github.com/Kanishkverma777/VAIDYA.git
cd VAIDYA
```

### 2. Start the frontend in Terminal 1

```sh
cd frontend
npm i
npm run dev
```

Leave Vite running. It forwards `/api` requests to `http://127.0.0.1:3000` by default.

### 3. Install Sequelize and the backend dependencies in Terminal 2

Open a second terminal in the cloned `VAIDYA` folder. The backend dependencies include Sequelize, the Sequelize CLI, and the MySQL driver (`mysql2`).

```sh
cd backend
npm i
```

The project already includes `.sequelizerc` and the migration files. You can skip `sequelize init` and use the local CLI through the npm scripts below.

### 4. Configure MySQL in `backend/src/config/config.json`

Create `src/config/config.json` inside `backend`. Replace the username and password with your local MySQL credentials. The API and Sequelize CLI both use the `development` settings when running locally.

```json
{
  "development": {
    "username": "your_mysql_user",
    "password": "your_mysql_password",
    "database": "APPOINTMENT",
    "host": "127.0.0.1",
    "dialect": "mysql"
  }
}
```

MySQL defaults to port `3306`. If yours uses a different port, add a numeric `port` field under `development`.

### 5. Create `backend/.env`

Generate a JWT secret in Terminal 2.

```sh
openssl rand -hex 32
```

Create `.env` in the `backend` folder. Paste the generated value into `JWT_SECRET`.

```dotenv
PORT=3000
JWT_SECRET=<paste_the_generated_hex_string_here>
EXPIRES_IN=1h
SALT_ROUNDS=12
```

### 6. Run the Sequelize migrations and start the API

Stay in `backend` in Terminal 2. Skip the first command if the database already exists.

```sh
npm run db:create
npm run db:migrate
```

**Optional demo data** — Follow the [demo password instructions](backend/README.md#authentication) before running the seed command once on a fresh database.

```sh
npm run db:seed
```

Start the backend and leave both terminals running.

```sh
npm run dev
```

## AI Usage & Assistance

I used ChatGPT and OpenAI Codex throughout the development of Vaidya to support implementation, debugging, and code review.

- **Backend development** — Assisted with REST API implementation, request validation, authentication, and error handling.
- **Database design** — Helped review Sequelize models, migrations, database constraints, and concurrent booking scenarios.
- **Frontend development** — Assisted with responsive UI design, reusable React components, and API integration.
- **Testing and debugging** — Helped identify edge cases, resolve booking conflicts, and troubleshoot application errors.
- **Deployment** — Assisted with environment configuration, MySQL TLS connectivity, and deployment troubleshooting.
- **Documentation** — Helped organize technical documentation, API references, and local setup instructions.

I manually verified API responses using Postman, inspected database records, and tested the application's core workflows. I reviewed AI-generated suggestions and adapted them to the project's requirements.

## Future Improvements

- **Load Balancing** — Distribute incoming requests across multiple backend instances to improve availability and handle increased traffic.
- **Microservices Architecture** — Gradually separate authentication, appointment management, and notifications into independently deployable services as demand grows.
- **Notification Service** — Send appointment confirmations, cancellation notices, and reminders by email and SMS in the background.
- **Admin Panel** — Give authorized administrators a dashboard to monitor appointment volumes, cancellation rates, doctor availability, and API health.
