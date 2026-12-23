# EMS – Employee Management System

React (Vite) frontend + Node/Express backend + MongoDB.

## Run
1. Start MongoDB locally.
2. Backend: `cd backend`, copy `.env.example` to `.env` and fill it, then `npm install` and `npm run dev` (port 5000).
3. Frontend: `cd frontend`, `npm install`, `npm run dev` (port 5173). Optional: copy `.env.example` to `.env` to change the API address.
4. Create the first admin: `node createAdmin.js` (inside `backend`).

## Run with Docker (no Node or MongoDB needed)
1. Install Docker Desktop and start it.
2. Copy `backend/.env.example` to `backend/.env` and fill in `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
3. From the project folder: `docker compose up --build -d`
4. Create the first admin (once): `docker compose exec backend node createAdmin.js`
5. Open http://localhost:5173 and log in with your `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

Stop with `docker compose down` (data is kept). `docker compose down -v` also deletes the database and uploads. See `DOCKER.md` to learn how it works.

## Features
Admin/employee login (JWT), employee directory and details, new joiners (admin collects and checks documents, then creates the account), attendance (multiple sessions), leave, company holidays, My Profile.

See `LEARNING_NOTES.md` for how it works.
