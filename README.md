# EMS – Employee Management System

React (Vite) frontend + Node/Express backend + MongoDB.

## Run
1. Start MongoDB locally.
2. Backend: `cd backend`, copy `.env.example` to `.env` and fill it, then `npm install` and `npm run dev` (port 5000).
3. Frontend: `cd frontend`, `npm install`, `npm run dev` (port 5173). Optional: copy `.env.example` to `.env` to change the API address.
4. Create the first admin: `node createAdmin.js` (inside `backend`).

## Features
Admin/employee login (JWT), employee directory and details, onboarding with private document upload and admin review, attendance (multiple sessions), leave, company holidays, My Profile.

See `LEARNING_NOTES.md` for how it works.
