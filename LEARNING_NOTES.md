# EMS Learning Notes (for a beginner full-stack developer)

## 1. The big picture

```
Browser (React, port 5173)  --HTTP request-->  Express server (Node.js, port 5000)  -->  MongoDB
        <--JSON response--                      checks login + rules first
```

- **Frontend (React)** = what the user sees. Lives in `frontend/src`.
- **Backend (Node + Express)** = the "brain". Decides who may do what. Lives in `backend`.
- **Database (MongoDB + Mongoose)** = stores the data. Models in `backend/models`.

**Golden rule:** the frontend can be bypassed (anyone can send requests by hand), so every
important rule MUST be checked in the backend. The frontend only makes things friendly.

## 2. How a request travels (example: Admin views a document)

1. Admin clicks **View** -> `DocumentList.jsx` calls `fetch(url, { headers: { Authorization: "Bearer <token>" } })`.
2. Express matches the route in `routes/onboardingRoutes.js`.
3. Middleware runs in order: `verifyToken` (is the token valid?) -> `authorizeRole("admin")` (is this an admin?).
4. The controller `getDocument` (in `controllers/onboardingController.js`) finds the file and sends it.
5. The frontend turns the bytes into a temporary link (`URL.createObjectURL`) and shows it in a pop-up.

**Middleware** = a checkpoint a request passes before reaching the real code.

## 3. What was built in this task

### B. Document rules (Fresher vs Experienced)
- `backend/utils/documentRules.js` - ONE file that says which documents are required.
  Aadhaar, PAN, Resume, Education = everyone. Experience certificate = Experienced only. Relieving letter = optional.
- `onboardingController.js` uses it to **reject** bad requests (backend validation).
- `EmployeeOnboarding.jsx` uses the same rules to show Required/Optional labels and stop mistakes early (frontend validation).

### C. Why "View Document" was broken
In `AdminOnboarding.jsx` a function had a parameter named `document`.
But the browser already has a built-in object called `document` (the web page).
The parameter *hid* the built-in one, so `document.createElement("a")` crashed.
**Lesson: never name a variable `document`, `window`, `name`, `event`...** We now use `doc`.

Security improvements:
- Files live in `backend/private-uploads` (not public). Only the protected API sends them.
- We never send the real server file name (`storedName`) to the browser - see `utils/serializeEmployee.js`.
- We check the file's first bytes ("magic number") so a fake `.pdf` is refused.
- Rejected uploads are deleted from disk (they used to pile up).
- New `?download=1` option gives a Download button; View uses a pop-up preview (PDF in iframe, images in img).

### A + D. Employee details and My Profile
Both pages use one shared component: `components/ProfileView.jsx` (cards: personal, contact,
emergency, employment, experience, onboarding, documents).
- Admin page: `pages/EmployeeDetails.jsx` (route `/employees/:id`) - also shows salary.
- Employee page: `pages/MyProfile.jsx` (route `/my-profile`, new "My Profile" menu item).
- Empty values show "Not provided".
- An employee can only ever load THEIR profile, because the server uses the login token to know who "me" is.

### Other fixes
- Admin can only approve/request corrections when status is `Submitted` (not while employee is still fixing things).
- `PUT /employees/:id` now only accepts safe fields (so nobody can edit `onboardingStatus` that way).
- `db.js` reads optional `MONGO_URI` (so you can test on a separate database).

## 4. Skills you practised (and where to see them)

| Skill | Where |
|---|---|
| Express routes + middleware | `routes/onboardingRoutes.js`, `middleware/authMiddleware.js` |
| JWT authentication | `controllers/authController.js` |
| Mongoose schemas | `models/employee.js` |
| File upload with Multer | `middleware/documentUpload.js` |
| React state + effects | `useState`, `useEffect` in `MyProfile.jsx` |
| Reusable components (props) | `ProfileView.jsx`, `DocumentList.jsx` |
| React Router params | `useParams` in `EmployeeDetails.jsx` |
| Fetch API with a token | any page |

## 5. Try it yourself (exercises)
1. Add a new optional document type "Passport" (hint: model enum, `documentRules.js`, upload fields, labels).
2. Show "Joined X days ago" on My Profile.
3. Add a search box to the Employee Directory for designation.

## 6. Running the project
```powershell
cd C:\Users\anusu\employee-management-system\backend
npm install
node server.js
```
```powershell
cd C:\Users\anusu\employee-management-system\frontend
npm install
npm run dev
```
Open http://localhost:5173

## 7. Still to fix before sharing the code (important)
- `backend/.env` is committed to git (contains secrets) and `backend/.gitignore` is broken, so
  `node_modules` is tracked too. Ask your mentor/me before changing git history.
- The model file is `employee.js` but code imports `Employee` - works on Windows, breaks on Linux servers.
