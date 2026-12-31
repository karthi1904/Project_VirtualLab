# SAASC Virtual Lab — Srimad Andavan Arts & Science College

Full-stack Computer Science Virtual Lab built with **React (Vite) + Tailwind CSS + Monaco Editor + Axios** (`client/`), **Node.js 24 + Express + MySQL (`virtuallab`)** (`server/`), and local + free **Wandbox API** (`https://wandbox.org/api/compile.json`) code execution.

---

## Database Setup (MySQL `virtuallab`)

All user accounts and lab records are stored inside **one MySQL database (`virtuallab`)** with **separate tables**:
- `virtuallab.student_users` — Registered Students
- `virtuallab.staff_users` — Registered Staff / Faculty
- `virtuallab.admin_users` — Registered Admins
- `virtuallab.labs`, `exercises`, `student_files`, `submissions`, `quiz_questions`, `quiz_submissions`, `audit_logs`, `sessions`
- `virtuallab.college_students`, `college_courses`, `college_enrollments` (SQL Lab sandbox)

### Default Docker MySQL Details
- **Host:** `mysql` (inside Docker) / `127.0.0.1` (from host tools like MySQL Workbench)
- **Port:** `3306`
- **User:** `root`
- **Password:** `karthi191104`
- **Database:** `virtuallab`

---

## Quick Start with Docker

Anyone with **Docker Desktop** can run the full stack with one command:

```bash
git clone https://github.com/karthi1904/Project_VirtualLab.git
cd Project_VirtualLab
docker compose up -d --build
```

Then open **`http://localhost:5173`**.

> **Important (Sharing ONE Central MySQL Database Across Multiple Laptops):**
> When different people run `docker compose up -d --build` on their own laptops, Docker starts a separate MySQL container on each laptop.
> To make **all guides, friends, and students save into the EXACT same central MySQL database**, host MySQL on a cloud server (e.g., Aiven / Railway / TiDB Cloud / college server) and set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in `.env` (see `.env.example`), OR deploy the app on one shared URL.

### Useful Commands
```bash
# View logs
docker compose logs -f

# Check MySQL tables directly
docker exec -it saasc-vlab-mysql mysql -u root -pkarthi191104 virtuallab -e "SHOW TABLES;"

# Stop containers (data stays safe in mysql_data volume)
docker compose down
```

### Default Login Accounts (Auto-Seeded When Empty)
- **Student:** `STUDENT001` / `student123` (`student@campusvlab.edu`)
- **Staff:** `STAFF001` / `staff123` (`meera@campusvlab.edu`)
- **Admin:** `ADMIN001` / `admin123` (`admin@campusvlab.edu`)

#Prasanth is here!