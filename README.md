# CampusVLab — W3Schools-Style CS Virtual Lab
my first change in karthib's repo
Full-stack Virtual Computer Science Lab built with **React (Vite) + Tailwind CSS + Monaco Editor + Axios** (`client/`), **Node.js + Express + CORS + SQLite (`better-sqlite3`)** (`server/`), and the **Piston API** (`https://emkc.org/api/v2/piston/execute`).

## Folder Structure

```text
Project_VirtualLab/
├── client/
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── api.js
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       └── components/
│           └── LabEditor.jsx
├── server/
│   ├── db.js
│   ├── package.json
│   └── server.js
├── .gitignore
└── README.md
```

## Setup & Run (Requires Node.js LTS)

### 1. Backend (`http://localhost:5000`)
```powershell
cd server
npm install
npm run dev
```

### 2. Frontend (`http://localhost:5173`)
```powershell
cd client
npm install
npm run dev
```

## API Endpoints
- `GET /api/health` — Server & SQLite status
- `GET /api/exercises?language=python` — List exercises & sample test cases
- `GET /api/exercises/:id` — Single exercise details
- `POST /api/run` — Execute code via Piston API (`PISTON_URL` env override supported)
