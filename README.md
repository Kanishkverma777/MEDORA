# Rudrakavach

Doctor appointment app with a React and Vite frontend and a single Express, Sequelize and MySQL backend. The API supports authentication, doctor search, weekly schedules, slot lookup, one-hour bookings, cancellation, completion and appointment history. The React screens are still planned.

## Local setup

Use Node.js 22.12+ and MySQL 8.0.16+ with the TRIGGER privilege. Run these commands from the project root.

```sh
npm ci --prefix backend
npm ci --prefix frontend
cp -n backend/.env.example backend/.env
```

Set the MySQL credentials in `backend/.env`. Generate JWT_SECRET with `openssl rand -hex 32` and set two different demo passwords. Keep existing local secrets when updating a checkout.

```sh
npm --prefix backend run db:create
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
npm --prefix backend run dev
```

Skip database creation if the database exists. Demo seeding is optional and intended for a fresh development database. In a second terminal, start the React starter.

```sh
npm --prefix frontend run dev
```

The API listens on port 3000 by default. The Vite development server forwards requests under `/api` to the backend. Use `VITE_API_TARGET` to override the local API address.

## Verification

Create the separate test database once, then run the tests and frontend build.

```sh
npm --prefix backend run db:create -- --env test
npm --prefix backend test
npm --prefix frontend run build
```

See the [backend guide](backend/README.md) for the schema, demo logins, endpoints and Postman examples. Use fictional data only.
