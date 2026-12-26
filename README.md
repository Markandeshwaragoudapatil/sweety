# Sweety — Blood Glucose Tracker

Sweety is a simple full-stack application for keeping track of blood glucose readings. You can create an account, record readings throughout the day, review reports for different date ranges, and open a separate analytics page to explore trends in your records.

This project was built with React, Node.js, Express and PostgreSQL.

## What you can do with Sweety

- Create an account and log in securely.
- Add, view, edit and delete your own glucose readings.
- Record a date, one of the four required time slots, and a glucose value in mg/dl.
- Review daily, month-to-date, previous-month and custom-period reports.
- Filter reports by time slot and view summary statistics: highest, lowest, average and number of readings.
- Open the separate **Advanced Analytics** page to view glucose trends, time-slot comparisons, recording consistency and period comparisons.

### Reading rules

- A glucose value is required and must be a whole number from 40 to 600 mg/dl.
- A reading date cannot be in the future.
- A user can save only one reading for each required time slot on a given date.
- A maximum of four readings can be saved per user per day.
- The four required time slots are:
  1. Morning (fasting)
  2. After breakfast
  3. After lunch
  4. After dinner

Passwords are hashed with bcryptjs. Protected API requests use JWT authentication, and reading/report queries are scoped to the signed-in user.

## Screenshots

Here are a few screenshots of the application. The image files will be added to the `screenshots/` folder in this repository.

### Login page

![Sweety login page](screenshots/login.png)

### Dashboard and reports

![Sweety dashboard](screenshots/dashboard.png)

### Advanced analytics

![Sweety advanced analytics](screenshots/advanced-analytics.png)



## Technology

| Part | Tools |
|---|---|
| Frontend | React, Vite, Tailwind CSS, Axios, React Router |
| Backend | Node.js, Express |
| Database | PostgreSQL |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Development | npm, Nodemon, Git |

## Project layout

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
│   ├── migrations/
│   ├── scripts/
│   │   └── seedReadings.js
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

## Before you start

Install these tools on your computer:

- **Node.js (LTS)** and npm — [Download Node.js](https://nodejs.org/)
- **PostgreSQL** — [Download PostgreSQL](https://www.postgresql.org/)
- **Git** — [Download Git](https://git-scm.com/)

You can use pgAdmin to create the database and run the SQL files. The commands below work in PowerShell, macOS Terminal and Linux shells unless a platform-specific note is shown.

## 1. Get the project

Open a terminal and clone the repository:

```bash
git clone https://github.com/Markandeshwaragoudapatil/sweety.git
cd sweety
```

## 2. Create and prepare the database

Start PostgreSQL, then create a database named `sweety_db`.

You can create it in pgAdmin, or run this command from a terminal:

```bash
createdb -U postgres sweety_db
```

If `createdb` is not available in your terminal, open pgAdmin, connect to your PostgreSQL server, right-click **Databases**, choose **Create → Database**, and enter `sweety_db`.

Next, create the tables and constraints by running the schema from the project root:

```bash
psql -U postgres -d sweety_db -f server/schema.sql
```

Alternatively, open `server/schema.sql` in pgAdmin's Query Tool while connected to `sweety_db`, then execute it.

The schema creates the `users` and `readings` tables. It also sets the database rules for valid glucose values, required time slots and duplicate readings.

### If you are using an older copy of the database

The repository includes a migration for databases created during development. If you need to bring an older database in line with the current four-slot requirement, review and run:

```bash
psql -U postgres -d sweety_db -f server/migrations/001_allow_custom_time_slots.sql
```

Do not run migrations blindly against a database with important data. Back it up first and read the SQL file so you understand the change.

## 3. Set up and run the backend

Open a terminal in the project root:

```bash
cd server
npm install
```

Create a local environment file by copying the example.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Open `server/.env` and update the values:

```env
PORT=5000
DATABASE_URL=postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/sweety_db
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Replace `YOUR_POSTGRES_PASSWORD` with the password for your local PostgreSQL user. Use a long, private value for `JWT_SECRET`. You can generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Save the file, then start the backend:

```bash
npm run dev
```

The API should now be running at:

```text
http://localhost:5000
```

To check that the server is running and can connect to PostgreSQL, open:

```text
http://localhost:5000/api/health
```

Keep this terminal open while you use the application. For a normal start without Nodemon, use `npm start` from the `server` directory.

## 4. Set up and run the frontend

Open a **second terminal**. From the project root, move into the client folder:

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

The default setting in `client/.env` should be:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend development server:

```bash
npm run dev
```

Vite will print a local URL in the terminal. Open it in your browser; the default is:

```text
http://localhost:5173
```

You should now have **two terminals running**: one for the backend and one for the frontend. Both need to stay running while you use Sweety.

## 5. Create a demo account and sample readings

You do not need to register manually to try the project. The seed script creates a demo account (if it does not already exist) and adds synthetic glucose readings across the last 20 days.

From the project root, run:

```bash
cd server
npm run seed
```

Use these credentials to sign in:

| Field | Demo value |
|---|---|
| Email | `demo@sweety.local` |
| Password | `SweetyDemo@123` |

The script attempts to add 60 sample readings. It skips date/time-slot combinations that already exist, so running it again will not duplicate existing readings. If the demo email already belongs to an account, the script leaves that account's name and password unchanged and adds only missing sample readings.

You can also seed a different email address:

```bash
npm run seed -- another-user@example.com
```

If that email does not exist, the script creates an account for it using the same demo password shown above. If it already exists, its existing password is not changed.

The sample values are synthetic and are provided only to demonstrate the application's reports and analytics. They are not real health records and must not be used for medical decisions.

## Running checks and tests

There are currently **no automated backend or frontend test suites included in this repository**. The backend's `test` script refers to Jest, but Jest is not currently installed, so `npm test` is not a working test command yet. I have called this out rather than suggesting a test command that would fail.

You can run the frontend's existing code-quality and production-build checks:

From the `client` directory:

```bash
npm run lint
npm run build
```

- `npm run lint` checks the frontend code with ESLint.
- `npm run build` checks that Vite can compile the frontend for production.

For now, check backend behaviour manually with Postman or another API client. A useful test sequence is:

1. Register a new account with `POST /api/auth/register`.
2. Log in with `POST /api/auth/login` and copy the returned token.
3. Send the token as `Authorization: Bearer YOUR_TOKEN` when testing protected routes.
4. Add a reading, retrieve it, update it and delete it.
5. Try an invalid glucose value, a future date and a duplicate slot to check the validation responses.
6. Confirm that a second account cannot see or change the first account's readings.

## API quick reference

Protected routes require this header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### Authentication

| Method | Endpoint | What it does |
|---|---|---|
| POST | `/api/auth/register` | Creates an account |
| POST | `/api/auth/login` | Logs in and returns a token |
| GET | `/api/auth/me` | Returns the signed-in user's profile |

Example registration body:

```json
{
  "name": "Demo User",
  "email": "demo@example.com",
  "password": "StrongPassword123"
}
```

### Readings

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/readings` | Lists the signed-in user's readings |
| GET | `/api/readings?date=YYYY-MM-DD` | Lists readings for a date |
| GET | `/api/readings/:id` | Gets one reading |
| POST | `/api/readings` | Adds a reading |
| PUT | `/api/readings/:id` | Updates a reading |
| DELETE | `/api/readings/:id` | Deletes a reading |

Example request body:

```json
{
  "reading_date": "2026-12-25",
  "time_slot": "After dinner",
  "value": 118
}
```

### Reports and analytics

| Method | Endpoint | What it returns |
|---|---|---|
| GET | `/api/reports/daily?date=YYYY-MM-DD` | Readings and summary for the selected date |
| GET | `/api/reports/month-to-date?date=YYYY-MM-DD` | From the first of the selected month through the selected date |
| GET | `/api/reports/previous-month?date=YYYY-MM-DD` | The complete previous calendar month |
| GET | `/api/reports/custom?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | A user-selected date range |
| GET | `/api/reports/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | Trend, time-slot, consistency and period-comparison data |

Report endpoints also support an optional `timeSlot` filter. The report list accepts a `limit` parameter to control how many readings are returned.

Example:

```text
/api/reports/custom?startDate=2026-12-01&endDate=2026-12-25&timeSlot=After%20dinner&limit=10
```

## Notes

### Assumptions

- Each required time slot is intended to have at most one reading per user per calendar day.
- Glucose values are stored as whole numbers in mg/dl and validated within the assignment's specified range of 40–600.
- The demo account and seeded readings are provided for evaluation and use synthetic data; they do not represent a real person's health information.
- The application is an educational tracking tool, not a medical or diagnostic system.

### What I would improve with more time

- Add automated backend API tests and frontend component/integration tests.
- Improve accessibility, including keyboard navigation and screen-reader labels.
- Add more analytics filters and exportable reports.
- Add deployment configuration, monitoring and stronger production security practices.
- Improve the handling of time zones and date boundaries for users in different regions.

## Notes

### Assumptions

- Each required time slot can have at most one reading per user per date.
- Glucose values are stored as whole numbers in mg/dl and must be between 40 and 600.
- Reports and analytics are calculated only from the signed-in user's readings.
- The demo account and seeded readings are synthetic data for evaluation; they do not represent a real person's health records.

### What I would improve with more time

- Add automated backend API tests and frontend component/integration tests.
- Improve accessibility, including keyboard navigation and screen-reader support.
- Add more flexible analytics filters and downloadable reports.
- Add production deployment configuration, monitoring and stronger operational safeguards.

## A note about health data

Sweety is a personal tracking and learning project. It is not a medical device, does not diagnose conditions and does not replace advice from a qualified healthcare professional. Do not enter sensitive real-world health information into a public demo. Keep your environment files and credentials private, and never commit them to Git.

## Author

**Markandeshwaragouda Patil**

- GitHub: [Markandeshwaragoudapatil](https://github.com/Markandeshwaragoudapatil)
- Project repository: [Sweety — Blood Glucose Tracker](https://github.com/Markandeshwaragoudapatil/sweety)
