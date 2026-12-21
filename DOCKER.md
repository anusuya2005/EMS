# Docker for EMS (beginner guide)

## What is Docker?
Your app needs Node, MongoDB, the right versions, the right settings... On another PC it
may not work ("but it works on my machine!"). **Docker packs the app together with
everything it needs into a box (a container)**, and that box runs the same everywhere.

Pizza analogy:
- **Image** = the recipe + all ingredients, frozen. (Built from a `Dockerfile`.)
- **Container** = a pizza made from that recipe, running now. You can make many.
- **Dockerfile** = the recipe steps for ONE image.
- **docker-compose.yml** = the menu: "I want 3 dishes together: database, backend, frontend."
- **Volume** = a fridge outside the box, so food (data) survives when you throw the box away.
- **Registry (Docker Hub)** = a shop where ready images live (`mongo`, `node`, `nginx`).

## The 3 containers in this project
```
Browser ──► frontend (nginx, port 5173) ─ serves the React files
   │
   └──────► backend (Node/Express, port 5000) ──► mongo (MongoDB, internal only)
```
- Containers find each other **by service name**: the backend uses `mongodb://mongo:27017/...`
  (not `localhost`, because inside a container `localhost` means that container itself).
- The React code runs in **your browser**, so it calls `http://localhost:5000`.
  That address is baked into the frontend at **build time** (`VITE_API_URL`).

## Files added
| File | Job |
|---|---|
| `backend/Dockerfile` | Recipe for the backend image (Node 22, install packages, run `server.js`) |
| `frontend/Dockerfile` | 2 stages: build React with Node, then serve the files with nginx |
| `frontend/nginx.conf` | Makes React Router URLs (like `/employees`) work on refresh |
| `docker-compose.yml` | Starts mongo + backend + frontend together |
| `*/.dockerignore` | Files to keep OUT of the image (`node_modules`, `.env`, uploads) |

Why `.env` is ignored: secrets must never be baked into an image. Compose gives them to
the container at run time with `env_file`.

## Dockerfile lines explained (backend)
```
FROM node:22-alpine      start from a small Linux with Node 22 installed
WORKDIR /app             work inside the /app folder
COPY package*.json ./    copy the package list first (so installs are cached)
RUN npm ci --omit=dev    install exactly the locked packages, no dev tools
COPY . .                 copy the rest of the code
USER node                don't run as root (safer)
EXPOSE 5000              this app listens on 5000
CMD ["node","server.js"] the command that starts the container
```

## How to run (after installing Docker Desktop)
1. Install **Docker Desktop** for Windows, start it, wait until it says "running".
2. Stop your normal dev servers first (they use ports 5000 and 5173).
3. Make sure `backend/.env` exists (copy from `backend/.env.example` and fill it).
4. From the project folder:
```powershell
docker compose up --build
```
5. Open http://localhost:5173
6. First time only, create the admin account (new empty database):
```powershell
docker compose exec backend node createAdmin.js
```

## Commands to learn
```powershell
docker compose up --build -d     # build and start in the background
docker compose ps                # what is running
docker compose logs -f backend   # watch backend messages
docker compose exec backend sh   # open a terminal inside the backend container
docker compose down              # stop and remove containers (data is kept)
docker compose down -v           # ALSO delete the database and uploads volumes
docker images                    # list images
docker ps                        # list running containers
```

## Good to know
- The container database starts **empty**. Your old local data (anu, divya, kiran...) lives
  in your PC's own MongoDB and is not copied automatically.
- Code changes need `docker compose up --build` again (unlike `npm run dev`).
- Docker is for running/shipping. For daily coding, `npm run dev` is still faster.

## Common problems
| Problem | Fix |
|---|---|
| `port is already allocated` | Stop `npm run dev` servers, or change the left number in `ports:` |
| Frontend shows network errors | Backend not running: `docker compose logs backend` |
| Login fails after `up` | Admin not created yet: run the `createAdmin.js` command |
| Changed `VITE_API_URL` but nothing changed | Rebuild: `docker compose build frontend` |
