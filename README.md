# Sweety – Blood Glucose Tracker

Sweety is a full-stack web application for recording and reviewing personal blood glucose readings. Users can create an account, securely manage their own readings, and analyse results using daily, month-to-date, previous-month and custom date-range reports with optional time-slot filtering.

## Features

### Authentication and privacy
- User registration and login.
- Passwords are hashed with bcryptjs before being stored.
- JWT-based authentication for protected API routes.
- Every reading query is scoped to the authenticated user.

### Blood glucose readings
- Create, view, update and delete readings.
- Each reading stores a date, time slot and glucose value in mg/dl.
- Default time slots: Morning (fasting), After breakfast, After lunch and After dinner.
- Provides exactly four supported time slots: Morning (fasting), After breakfast, After lunch and After dinner.
- Glucose values must be integers from 40 to 600 mg/dl.
- Reading dates cannot be in the future.
- A user cannot add the same time slot twice on the same date.
- A maximum of four readings can be added per user per day.

### Reports and analysis
- Daily report for a selected date.
- Month-to-date report from the first day of the selected month through the selected date.
- Monthly report covering the complete previous calendar month.
- Additional custom report using a start date and end date.
- Optional time-slot filter across the four supported slots.
- Dedicated analytics endpoint with daily average trend, time-slot comparison, recording consistency, previous-period comparison and generated descriptive insights.
- Summary statistics: highest, lowest, average (one decimal place) and total reading count.
- Reading list initially displays three records, with a Show more control to load additional results.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, Axios, SVG-based charts |
| Backend | Node.js, Express |
| Database | PostgreSQL |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Development tools | npm, Nodemon, Git |

## Project structure

```text
sweety/
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── server/
│   ├── scripts/
│   │   └── seedReadings.js
│   ├── migrations/
│   │   └── 001_allow_custom_time_slots.sql
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   └── routes/
│   ├── schema.sql
│   ├── .env.example
│   └── package.json
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- npm (included with Node.js)
- [PostgreSQL](https://www.postgresql.org/)
- Git

## Getting started

### 1. Clone the repository

```bash
git clone https://github.com/Markandeshwaragoudapatil/sweety.git
cd sweety
```

### 2. Create the PostgreSQL database

Using pgAdmin, create a database named `sweety_db`.

Alternatively, run:

```sql
CREATE DATABASE sweety_db;
```

Connect to `sweety_db` and execute the schema:

```bash
psql -U postgres -d sweety_db -f server/schema.sql
```

You can also open `server/schema.sql` in pgAdmin's Query Tool and execute it. The schema creates the `users` and `readings` tables, constraints and an index for user/date queries.

#### Existing database migration

If your database was created while custom time slots were enabled, apply this migration once to restore the four required slots for new inserts and updates:

```bash
psql -U postgres -d sweety_db -f server/migrations/001_allow_custom_time_slots.sql
```

Or execute the migration SQL in pgAdmin. Existing legacy custom-slot rows are not deleted, but new readings must use one of the four required slots.

### 3. Configure and start the backend

From the project root:

```bash
cd server
npm install
```

Create a local `.env` file from the example.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Update `server/.env` with your PostgreSQL credentials and a private JWT secret:

```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/sweety_db
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Generate a strong JWT secret with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Keep the generated value private. Never commit your real `.env` file or database credentials.

Start the backend:

```bash
npm run dev
```

The API runs at `http://localhost:5000`. Check the server and database connection at:

```text
http://localhost:5000/api/health
```

A successful response confirms that the server can communicate with PostgreSQL.

### 4. Configure and start the frontend

Open a second terminal from the project root:

```bash
cd client
npm install
```

Create the frontend environment file.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

The default value in `client/.env` is:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. Keep both frontend and backend terminals running while using the application.

## Adding sample data

A seed script creates 60 synthetic readings across the last 20 days for an existing user account.

First, register an account through Sweety. Then open a terminal:

```bash
cd server
npm run seed -- your-registered-email@example.com
```

Replace the example email with the email address used during registration.

The script finds the account by email, associates sample readings with that account, uses only the four required slots, and skips existing user/date/time-slot combinations. Inserts are wrapped in a database transaction. These are synthetic records for software testing and demonstration, not actual medical readings.

## API overview

All protected endpoints require this HTTP header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account | Public |
| POST | `/api/auth/login` | Log in | Public |
| GET | `/api/auth/me` | Get the authenticated user's profile | Protected |

Registration request:

```json
{
  "name": "Demo User",
  "email": "demo@example.com",
  "password": "StrongPassword123"
}
```

Login request:

```json
{
  "email": "demo@example.com",
  "password": "StrongPassword123"
}
```

### Readings

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/readings` | Get the authenticated user's readings |
| GET | `/api/readings?date=YYYY-MM-DD` | Get readings for a date |
| GET | `/api/readings/:id` | Get one reading |
| POST | `/api/readings` | Add a reading |
| PUT | `/api/readings/:id` | Update a reading |
| DELETE | `/api/readings/:id` | Delete a reading |

Create-reading request:

```json
{
  "reading_date": "2026-12-25",
  "time_slot": "After dinner",
  "value": 118
}
```

The `time_slot` field must be exactly one of the four required slot names.

### Reports

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/reports/daily?date=YYYY-MM-DD` | Report for one date |
| GET | `/api/reports/month-to-date?date=YYYY-MM-DD` | First day of selected month through selected date |
| GET | `/api/reports/previous-month?date=YYYY-MM-DD` | Full calendar month before selected date |
| GET | `/api/reports/custom?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | Additional report for a custom date range |
| GET | `/api/reports/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | Aggregated glucose analytics for a selected date range |

Optional report query parameters:

| Parameter | Description |
|---|---|
| `timeSlot` | Filter by an exact time-slot name |
| `limit` | Maximum number of readings returned (default: 3; maximum: 500) |

Example custom report:

```http
GET /api/reports/custom?startDate=2026-12-01&endDate=2026-12-25&timeSlot=After%20dinner&limit=10
```

A report response includes the selected period, summary statistics, matching readings and total matching count. The analytics endpoint returns daily averages, slot-level averages and ranges, daily recording counts, a comparison with the previous equal-length period, and descriptive insights.

## Validation and security

- Passwords are hashed using bcryptjs; plain-text passwords are not stored.
- JWT middleware protects reading and report endpoints.
- SQL queries use parameterized values.
- Reading operations are scoped by the authenticated user's ID.
- PostgreSQL constraints enforce valid glucose values and unique user/date/time-slot combinations.
- The API validates dates, time slots and glucose values before database writes.
- CORS is configured for the local Vite frontend origin.

## Useful commands

Run commands from their respective `client` or `server` directories.

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start the development server |
| `npm start` | Start the backend |
| `npm run build` | Build the frontend for production |
| `npm run lint` | Run frontend ESLint checks |
| `npm run seed -- email@example.com` | Insert sample readings (server only) |

## Future improvements

- Visual trend charts and data export.
- Pagination for large reading histories.
- Automated backend and frontend tests.
- Docker-based local setup.
- Deployment and production monitoring.

## Notes

- This project is intended for learning and demonstration.
- Sample data is synthetic and must not be treated as medical guidance.
- Sweety is a tracking tool, not a diagnostic system or a substitute for professional medical advice.
- Do not commit environment files, credentials, JWT secrets or real personal health data.

## Author

**Markandeshwaragouda Patil**

GitHub: [Markandeshwaragoudapatil](https://github.com/Markandeshwaragoudapatil)

Repository: [Sweety – Blood Glucose Tracker](https://github.com/Markandeshwaragoudapatil/sweety)
