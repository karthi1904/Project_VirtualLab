# SAASC Virtual Lab — Srimad Andavan Arts & Science College

Full-stack Computer Science Virtual Lab built with **React (Vite) + Tailwind CSS + Monaco Editor + Axios** (`client/`), **Node.js 24 + Express + built-in `node:sqlite`** (`server/`), and local + free **Wandbox API** (`https://wandbox.org/api/compile.json`) code execution.

---

## Shared Cloud Database (Turso — Optional, Recommended for Teams)

By default, each computer stores data in its own local SQLite `.db` files (`students.db`, `staff.db`, `admin.db`, `lab.db`). To share **one single database across every system**, connect a free [Turso](https://turso.tech) database:

1. Sign up at [turso.tech](https://turso.tech) and create a database (e.g. `saasc-virtuallab`).
2. Copy the **Database URL** (`libsql://...`) and generate an **Auth Token**.
3. Copy `.env.example` to `.env` (in the project root for Docker, or `server/.env` for local `start.bat`) and paste both values:

```env
TURSO_DATABASE_URL=libsql://your-db-name-your-org.turso.io
TURSO_AUTH_TOKEN=your-turso-auth-token
```

4. Restart the app (`docker compose up -d --build` or `start.bat`). Tables, default Staff/Admin accounts, 120 programs, and 240 quiz questions seed automatically on first start.

> **Never commit `.env` to GitHub** (it is already in `.gitignore`). Share the two values privately with your teammates so everyone's `.env` points to the same Turso database.

---

## Option 1: Run with Docker (Zero Manual Installs — Recommended)

Anyone who clones this repo only needs **Docker Desktop** (no need to install Node.js, npm, Python, JDK, or GCC).

```bash
git clone https://github.com/karthi1904/Project_VirtualLab.git
cd Project_VirtualLab
docker compose up --build
```

Then open: **`http://localhost:5173`**

- Frontend (Nginx + React build): `http://localhost:5173`
- Backend (Node 24 + Python 3 + JDK + GCC + G++): `http://localhost:5000`
- All 4 SQLite databases (`students.db`, `staff.db`, `admin.db`, `lab.db`) persist automatically inside the `saasc_data` Docker volume.

Useful commands:
```bash
# Run in background
docker compose up -d --build

# View logs
docker compose logs -f

# Stop containers (data stays safe)
docker compose down
```

### Default Login Accounts (Seeded Automatically)
- **Staff:** `STAFF001` / `staff123` (`meera@campusvlab.edu`)
- **Admin:** `ADMIN001` / `admin123` (`admin@campusvlab.edu`)
- **Student:** Register directly from the Student Login / Register page.

---

## Option 2: Run Locally (Without Docker)

Double-click **`start.bat`** on Windows, or run manually:

```powershell
# Terminal 1 - Backend (Port 5000)
cd server
npm.cmd install
npm.cmd run dev

# Terminal 2 - Frontend (Port 5173)
cd client
npm.cmd install
npm.cmd run dev
```

## Folder Structure

```text
Project_VirtualLab/
├── docker-compose.yml
├── client/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── .dockerignore
│   ├── public/saasc-logo.jpg
│   └── src/
├── server/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── db.js
│   ├── exec.js
│   ├── curriculum.js
│   └── server.js
└── start.bat
```
#last commit ...
