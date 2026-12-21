# EMS Learning Guide – for a complete beginner

Read this top to bottom once. Then keep it open while you read the real code.

---

## PART 1 – What is this project?

**EMS = Employee Management System.** A company website where:

- **Admin** (HR / manager) creates employee accounts, reviews onboarding, approves leave, views attendance and timesheets, exports Excel.
- **Employee** logs in, completes onboarding, marks attendance, applies for leave, fills timesheets, sees their profile.

It is a **full-stack web application**. "Full stack" means you build all 3 layers:

```
 1. FRONTEND            2. BACKEND               3. DATABASE
 what the user sees     the "brain" / rules      where data is stored
 (React, in browser)    (Node.js + Express)      (MongoDB)

 Browser ──request──►   Server ──query──►        Database
 Browser ◄──response──   Server ◄──data───        Database
```

Think of a restaurant:
- Frontend = the menu and the waiter (what the customer sees).
- Backend = the kitchen (checks the order, follows rules, cooks).
- Database = the storeroom (keeps ingredients = data).

The customer never walks into the storeroom. In the same way, the browser never talks to
the database directly. It always asks the backend.

---

## PART 2 – Every tool used, explained simply

| Tool | What it is | Why we use it | Where |
|---|---|---|---|
| **JavaScript** | The programming language of the web | Frontend AND backend are written in it | everywhere |
| **Node.js** | Lets JavaScript run on a computer/server (not only in a browser) | Runs our backend | `backend/` |
| **npm** | Node's app store. Downloads libraries ("packages") | `npm install` | `package.json` |
| **Express** | A small library to build a web server | Defines URLs like `/leave` and what they do | `server.js`, `routes/` |
| **MongoDB** | A database that stores data as JSON-like documents | Stores employees, users, attendance... | runs on your PC, port 27017 |
| **Mongoose** | Helps JavaScript talk to MongoDB; defines the shape ("schema") of data | `models/*.js` | `backend/models` |
| **React** | A library to build user interfaces from small reusable pieces (components) | All pages you see | `frontend/src` |
| **Vite** | Starts and builds the React project fast | `npm run dev` | `frontend/` |
| **react-router-dom** | Moves between pages (/login, /employees) without reloading | `App.jsx` | frontend |
| **JWT (jsonwebtoken)** | A signed "ticket" given at login that proves who you are | Every request carries it | `authController.js`, `authMiddleware.js` |
| **bcryptjs** | Scrambles ("hashes") passwords so nobody can read them | Passwords are never stored as plain text | `authController.js` |
| **Multer** | Receives uploaded files (Aadhaar, PAN, resume) | Document upload | `middleware/documentUpload.js` |
| **ExcelJS** | Creates `.xlsx` files | Timesheet export | `timesheetController.js` |
| **dotenv + `.env`** | Keeps secrets (like JWT_SECRET) out of the code | Secrets file, never shared | `backend/.env` |
| **cors** | Allows the frontend (port 5173) to call the backend (port 5000) | Browser security rule | `server.js` |
| **nodemon** | Restarts the backend automatically when you save a file | `npm run dev` | dev only |
| **Git / GitHub** | Saves versions of your code and shares it | commits, branches | repo `anusuya2005/EMS` |

**Ports** are like door numbers on your computer: frontend = 5173, backend = 5000, MongoDB = 27017.

---

## PART 3 – Folder map (where is what)

```
employee-management-system/
├─ backend/
│  ├─ server.js              ← starts the server, connects routes
│  ├─ db.js                  ← connects to MongoDB
│  ├─ .env                   ← secrets (not in git now)
│  ├─ models/                ← shape of data (User, Employee, Attendance, Leave, Timesheet...)
│  ├─ routes/                ← URL list: "which URL calls which function"
│  ├─ controllers/           ← the actual logic for each URL
│  ├─ middleware/            ← checkpoints (login check, role check, upload, onboarding check)
│  ├─ utils/                 ← helpers (document rules, safe output)
│  └─ private-uploads/       ← uploaded documents (private, never public)
└─ frontend/src/
   ├─ main.jsx               ← starts React
   ├─ App.jsx                ← all page routes + login state
   ├─ pages/                 ← one file per screen
   ├─ components/            ← reusable pieces (Navbar, DocumentList, ProfileView)
   ├─ App.css, polish.css    ← styling
```

**The 3-step backend pattern (learn this by heart):**

```
Route  →  Middleware  →  Controller  →  Model (database)
"which    "are you        "do the         "read/save
 URL?"     allowed?"       work"           data"
```

Example – `GET /timesheets/my`:
1. `routes/timesheetRoutes.js` says: this URL → `getMyEntries`.
2. Middleware runs first: `verifyToken` (valid ticket?) → `authorizeRole("employee")` →
   `requirePasswordChanged` → `requireOnboardingApproved`.
3. `controllers/timesheetController.js` → `getMyEntries` asks the model for the data.
4. `models/Timesheet.js` talks to MongoDB. The result goes back as JSON.

---

## PART 4 – How the main things work

### 4.1 Login (authentication)
1. User types email + password → frontend sends `POST /auth/login`.
2. Backend finds the user, compares password using `bcrypt.compare` (passwords are stored
   scrambled, so it compares scrambled versions).
3. If correct, backend creates a **JWT token** (signed with `JWT_SECRET`) and sends it back.
4. Frontend stores the token in `localStorage` (the browser's small storage).
5. Every later request adds the header `Authorization: Bearer <token>`.
6. Backend `verifyToken` reads the token, checks the signature, loads the user. If invalid → 401.

**Authentication** = "who are you?" (login). **Authorization** = "what are you allowed to do?" (roles).

### 4.2 Roles
Each user has `role: "admin"` or `"employee"`. `authorizeRole("admin")` blocks employees from admin URLs.
**Rule:** the frontend hides buttons, but only the backend truly protects data. Anyone can
call your API by hand, so the backend must check everything.

### 4.3 Creating an employee
Admin enters name + email → backend creates an **Employee** (profile) AND a **User** (login),
links them with `employeeId`, generates a **temporary password**, and sets
`mustChangePassword: true`. The employee must change it on first login.

### 4.4 Onboarding (the big feature)
Status flow: `NotStarted → InProgress → Submitted → (CorrectionRequired ↔ Submitted) → Approved`

1. Employee fills personal details, address, emergency contact, Fresher/Experienced,
   previous jobs, uploads documents.
2. **Document rules** (`backend/utils/documentRules.js`): Aadhaar, PAN, resume, education =
   required for all; experience certificate = required for Experienced; relieving letter = optional.
3. Employee clicks Submit → status `Submitted`. The form locks.
4. Admin opens **Onboarding Review**, views documents, fills department/designation/joining
   date etc., then **Approves** or **Requests corrections** (with a message).
5. Until `Approved`, the middleware `requireOnboardingApproved` blocks attendance, leave,
   holidays, timesheet and profile with HTTP 403.

### 4.5 File upload and private documents
- Multer saves each file in `backend/private-uploads` with a random name (UUID).
- The database stores the original name, type, size and the random name.
- Files are **not** in a public folder. To see one, the browser must call a protected URL
  with the token, and the backend sends the file.
- We check the file's real first bytes ("magic number") so a fake `.pdf` is rejected.
- The browser never receives the server's real file name (`serializeEmployee.js` removes it).

### 4.6 Timesheet
- Model `Timesheet`: employeeId, date, project, task, hours, notes.
- Employee: add / edit / delete **own** entries only. The query always includes
  `employeeId: req.user.employeeId`, so nobody can touch another person's row.
- Rules: hours 0.25–24, max 24 hours per day, no future date.
- Admin: list all with filters, **Export to Excel** → ExcelJS builds a workbook and streams
  it to the browser, which downloads it.

### 4.7 Attendance and leave
- Attendance: check-in / check-out, many sessions per day, monthly calendar.
- Leave: employee applies (Casual, Sick, Personal, Other); admin approves or rejects.

### 4.8 Frontend: how a React page works
```jsx
function MyProfile() {
    const [employee, setEmployee] = useState(null);        // 1. data the page remembers

    useEffect(() => {                                       // 2. runs when the page opens
        fetch(`${API}/users/my-profile`, { headers: { Authorization: `Bearer ${token}` } })
            .then(r => r.json()).then(setEmployee);         // 3. ask backend, store result
    }, []);

    if (!employee) return <p>Loading...</p>;                // 4. what to show while waiting
    return <ProfileView employee={employee} />;             // 5. draw the screen
}
```
- **Component** = a function that returns screen pieces (JSX = HTML inside JavaScript).
- **State** (`useState`) = data a component remembers; when it changes, the screen redraws.
- **Props** = inputs you give a component (`employee={employee}`), like function arguments.
- **useEffect** = "do this when the component appears" (e.g. load data).

### 4.9 Security ideas used in this project
- Passwords hashed with bcrypt, never stored plainly.
- Secrets in `.env`, which is ignored by git.
- Backend checks login, role and onboarding on every protected URL.
- Uploads: allowed types only, 5 MB limit, content check, random names, private folder.
- Admin edit only allows safe fields.
- Excel export neutralises cells starting with `=` (formula injection).
- Employee can only read their own data.

---

## PART 5 – JavaScript: what is it and what to learn

**JavaScript (JS)** is the programming language that makes web pages interactive. It started
inside browsers, and with **Node.js** it also runs servers. That is why one language lets you
build the whole project: React (frontend) + Express (backend) are both JavaScript.

### A full-stack developer's JavaScript topics (in learning order)

**Level 1 – Basics (week 1–2)**
1. Variables: `let`, `const` (avoid `var`)
2. Data types: string, number, boolean, `null`, `undefined`
3. Operators: `+ - * /`, `===` (always use three), `&&`, `||`, `!`
4. Conditions: `if / else`, ternary `a ? b : c`
5. Loops: `for`, `while`, `for...of`
6. Functions: normal and **arrow functions** `(a, b) => a + b`
7. Template strings: `` `Hello ${name}` ``

**Level 2 – Core (week 3–4)**
8. Arrays and their methods: `map`, `filter`, `find`, `reduce`, `some`, `forEach`, `includes`
   (used all over this project, e.g. `entries.reduce((sum, e) => sum + e.hours, 0)`)
9. Objects: properties, nested objects, `Object.keys/entries`
10. **Destructuring** `const { name, email } = req.body`
11. **Spread** `{ ...form, name: "x" }` and `[...list, item]`
12. Optional chaining `employee?.address?.city` and `??`
13. Scope and closures
14. String and Date handling, `JSON.stringify / JSON.parse`

**Level 3 – Asynchronous JavaScript (most important for full-stack, week 5–6)**
15. Why async exists: network and database calls take time
16. **Promises** (`.then`, `.catch`)
17. **`async / await`** with `try / catch / finally`
18. **`fetch`** to call APIs (every page here uses it)
19. Errors and status codes (200, 201, 400, 401, 403, 404, 409, 500)

**Level 4 – Browser JavaScript (week 7)**
20. The DOM (`document`, `window`) and events (note: we once hit a bug by naming a
    variable `document`)
21. `localStorage`, `FormData`, `Blob`, `URL.createObjectURL`
22. Modules: `import` / `export`

**Level 5 – Node.js and backend (week 8–10)**
23. `require` vs `import`, `module.exports`
24. npm, `package.json`, environment variables (`process.env`)
25. Express: routes, `req`, `res`, middleware, error handling
26. REST API design (GET, POST, PUT, PATCH, DELETE)
27. MongoDB + Mongoose: schemas, `find`, `findOne`, `create`, `findByIdAndUpdate`, `populate`
28. Authentication: hashing, JWT, roles
29. File handling: `fs`, `path`, multer

**Level 6 – React (week 10–13)**
30. JSX, components, props
31. `useState`, `useEffect`, `useRef`
32. Forms and controlled inputs
33. Lists and keys, conditional rendering
34. React Router (`Routes`, `Route`, `useParams`, `Navigate`)
35. Lifting state up, reusable components, custom hooks
36. Later: Context API, a state library, TypeScript

**Level 7 – Professional skills**
37. Git: commit, branch, push, pull request, merge conflicts
38. Debugging: browser DevTools (Console, Network tab), reading error messages
39. Testing basics (Jest / Vitest, API tests)
40. Security basics: validation, hashing, XSS, injection, CORS, rate limiting
41. Deployment basics: environment variables, hosting, HTTPS
42. SQL basics (a second kind of database) and Postman for testing APIs

### How to practise
- Free sites: **javascript.info**, **MDN Web Docs**, **freeCodeCamp**.
- Build small things first: a to-do list, a calculator, a weather app using `fetch`.
- Always read your project's code after learning a topic and spot it there.

---

## PART 6 – Read this project in this order (guided tour)

1. `backend/models/User.js` – the simplest model. See the fields.
2. `backend/db.js` and `backend/server.js` – how the server starts.
3. `backend/middleware/authMiddleware.js` – login and role checks.
4. `backend/controllers/authController.js` – login and change password.
5. `backend/routes/timesheetRoutes.js` → `controllers/timesheetController.js` → `models/Timesheet.js` –
   one small full feature, start to end.
6. `frontend/src/main.jsx` → `App.jsx` – how pages and login state work.
7. `frontend/src/pages/EmployeeTimesheet.jsx` – a form + table page with state and fetch.
8. `frontend/src/components/ProfileView.jsx` – a reusable component with props.
9. Then onboarding: `onboardingController.js` (the biggest backend file).

## PART 7 – Practice tasks inside this project (easy → harder)
1. Change the colour of the main button in `Onboarding.css`.
2. Show "Good morning, Priya!" depending on the time on the employee dashboard.
3. Add a **"Hours today"** line on My Timesheet using `filter` + `reduce`.
4. Add a **Search** box on Admin Timesheets (filter by task text).
5. Add a new optional document type "Passport".
6. Add an admin button to **delete a timesheet entry**.
7. Write a test that logs in and calls `/timesheets/my`.

## PART 8 – Glossary
- **API** – the list of URLs the backend offers.
- **Endpoint** – one URL, e.g. `POST /leave`.
- **JSON** – the text format used to send data: `{"name":"Priya","age":27}`.
- **HTTP methods** – GET read, POST create, PUT replace/update, PATCH partly update, DELETE remove.
- **Status codes** – 200 OK, 201 created, 400 bad request, 401 not logged in, 403 not allowed, 404 not found, 500 server error.
- **Middleware** – a checkpoint a request passes before the real code.
- **Schema/Model** – the planned shape of stored data.
- **Hash** – a one-way scramble (cannot be turned back into the password).
- **Token** – the signed ticket you receive at login.
- **Environment variable** – a setting kept outside the code (`.env`).
- **Component / State / Props** – React building blocks (see 4.8).
- **Git commit / branch** – a saved version / a separate line of work.

## PART 9 – Running the project (every day)
```powershell
cd C:\Users\anusu\employee-management-system\backend
npm run dev
```
```powershell
cd C:\Users\anusu\employee-management-system\frontend
npm run dev
```
Open http://localhost:5173. MongoDB must be running on your PC.
