#!/usr/bin/env python3
"""
CampusVLab Full-Stack Server (Zero External Dependencies)
Uses Python standard library: http.server + sqlite3 + hashlib + hmac + secrets
Run: python server.py
"""
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
from datetime import datetime, timedelta, timezone
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "campusvlab.db"
SESSION_COOKIE = "campusvlab_session"
SESSION_TTL_DAYS = 7
MAX_BODY_BYTES = 1_048_576  # 1 MB safety limit

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ROLL_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{1,31}$")

ALLOWED_STATIC_PREFIXES = ("assets/", "js/", "tests/")
ALLOWED_ROOT_FILES = {"index.html"}

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_iso(dt: datetime | None = None) -> str:
    return (dt or utc_now()).strftime("%Y-%m-%d %H:%M:%S")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                roll_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
                department TEXT NOT NULL DEFAULT 'Computer Science & Engineering',
                semester TEXT NOT NULL DEFAULT 'Semester 5',
                role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student', 'faculty')),
                institution TEXT NOT NULL DEFAULT 'Institute of Engineering & Technology',
                guide_name TEXT NOT NULL DEFAULT 'Prof. Meera Nair',
                password_hash TEXT NOT NULL,
                password_salt TEXT NOT NULL,
                created_at TEXT NOT NULL,
                last_login_at TEXT
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS lab_states (
                user_id INTEGER PRIMARY KEY,
                state_json TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS student_reviews (
                student_user_id INTEGER PRIMARY KEY,
                status TEXT NOT NULL DEFAULT 'In Progress',
                reviewed_by INTEGER,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );
            """
        )
        conn.commit()


def hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    if hasattr(hashlib, "scrypt"):
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
        return f"scrypt${dk.hex()}", salt.hex()
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000, dklen=32)
    return f"pbkdf2${dk.hex()}", salt.hex()


def verify_password(password: str, stored_hash: str, salt_hex: str) -> bool:
    try:
        scheme, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    salt = bytes.fromhex(salt_hex)
    if scheme == "scrypt" and hasattr(hashlib, "scrypt"):
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    elif scheme == "pbkdf2":
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000, dklen=32)
    else:
        return False
    return hmac.compare_digest(dk.hex(), expected_hex)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def default_lab_state(user_row: sqlite3.Row) -> dict:
    return {
        "theme": "light",
        "role": user_row["role"],
        "labProgress": {},
        "activity": [
            {
                "time": utc_now().strftime("%H:%M"),
                "text": f"Account registered & connected to SQLite database ({user_row['roll_no']})",
            }
        ],
    }


def sanitize_user(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["full_name"],
        "email": row["email"],
        "rollNo": row["roll_no"],
        "department": row["department"],
        "semester": row["semester"],
        "role": row["role"],
        "institution": row["institution"],
        "guideName": row["guide_name"],
        "createdAt": row["created_at"],
        "lastLoginAt": row["last_login_at"],
    }


def summarize_lab_progress(lab_state: dict) -> dict:
    progress = lab_state.get("labProgress") or {}
    if not isinstance(progress, dict):
        return {"completed": 0, "avgQuiz": 0, "submitted": 0, "started": False}

    lab_task_totals = {"dsa": 4, "dbms": 4, "os": 4, "networks": 4, "digital": 4, "coding": 4}
    completed = 0
    submitted = 0
    quiz_scores = []
    started = False

    for lab_id, p in progress.items():
        if not isinstance(p, dict):
            continue
        if p.get("visited") or p.get("simulatorUsed") or p.get("tasksCompleted") or p.get("observations"):
            started = True
        pts = 0
        if p.get("simulatorUsed"):
            pts += 25
        tasks_done = len(p.get("tasksCompleted") or [])
        pts += round((tasks_done / lab_task_totals.get(lab_id, 4)) * 35)
        if p.get("observations"):
            pts += 15
        quiz = p.get("quiz")
        if isinstance(quiz, dict) and quiz.get("total"):
            pts += 25
            quiz_scores.append(round((quiz.get("score", 0) / quiz["total"]) * 100))
        if min(100, pts) >= 80 or p.get("submittedAt"):
            completed += 1
        if p.get("submittedAt"):
            submitted += 1

    avg_quiz = round(sum(quiz_scores) / len(quiz_scores)) if quiz_scores else 0
    return {"completed": completed, "avgQuiz": avg_quiz, "submitted": submitted, "started": started}


class CampusVLabHandler(BaseHTTPRequestHandler):
    server_version = "CampusVLab/2.0"

    def log_message(self, fmt: str, *args) -> None:
        # Clean concise console log
        sys.stderr.write(f"[{datetime.now().strftime('%H:%M:%S')}] {self.address_string()} {fmt % args}\n")

    def send_json(self, status: int, payload: dict, set_cookie: str | None = None, clear_cookie: bool = False) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if set_cookie:
            max_age = SESSION_TTL_DAYS * 86400
            self.send_header(
                "Set-Cookie",
                f"{SESSION_COOKIE}={set_cookie}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}",
            )
        elif clear_cookie:
            self.send_header(
                "Set-Cookie",
                f"{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
            )
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length_str = self.headers.get("Content-Length", "0")
        try:
            length = int(length_str)
        except ValueError:
            raise ValueError("Invalid Content-Length header.")
        if length < 0 or length > MAX_BODY_BYTES:
            raise ValueError("Request body is too large.")
        if length == 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        data = json.loads(raw)
        if not isinstance(data, dict):
            raise ValueError("Expected a JSON object.")
        return data

    def get_session_token(self) -> str | None:
        cookie_header = self.headers.get("Cookie")
        if not cookie_header:
            return None
        jar = cookies.SimpleCookie()
        try:
            jar.load(cookie_header)
        except cookies.CookieError:
            return None
        morsel = jar.get(SESSION_COOKIE)
        return morsel.value if morsel and morsel.value else None

    def get_authenticated_user(self, conn: sqlite3.Connection) -> sqlite3.Row | None:
        raw_token = self.get_session_token()
        if not raw_token:
            return None
        tok_hash = hash_token(raw_token)
        row = conn.execute(
            """
            SELECT u.*, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (tok_hash,),
        ).fetchone()
        if not row:
            return None
        if row["expires_at"] < utc_iso():
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (tok_hash,))
            conn.commit()
            return None
        return row

    def create_session(self, conn: sqlite3.Connection, user_id: int) -> str:
        raw_token = secrets.token_urlsafe(32)
        now = utc_now()
        exp = now + timedelta(days=SESSION_TTL_DAYS)
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (hash_token(raw_token), user_id, utc_iso(now), utc_iso(exp)),
        )
        # Clean up expired sessions opportunistically
        conn.execute("DELETE FROM sessions WHERE expires_at < ?", (utc_iso(now),))
        return raw_token

    def get_lab_state(self, conn: sqlite3.Connection, user_row: sqlite3.Row) -> dict:
        rec = conn.execute("SELECT state_json FROM lab_states WHERE user_id = ?", (user_row["id"],)).fetchone()
        if not rec:
            st = default_lab_state(user_row)
            conn.execute(
                "INSERT INTO lab_states (user_id, state_json, updated_at) VALUES (?, ?, ?)",
                (user_row["id"], json.dumps(st), utc_iso()),
            )
            conn.commit()
            return st
        try:
            parsed = json.loads(rec["state_json"])
            return parsed if isinstance(parsed, dict) else default_lab_state(user_row)
        except json.JSONDecodeError:
            return default_lab_state(user_row)

    # ---------------- Routing ----------------
    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            self.handle_api_get(path)
        else:
            self.serve_static(path)

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            self.handle_api_post(path)
        else:
            self.send_json(404, {"error": "Endpoint not found."})

    def do_PUT(self) -> None:
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            self.handle_api_put(path)
        else:
            self.send_json(404, {"error": "Endpoint not found."})

    # ---------------- API GET ----------------
    def handle_api_get(self, path: str) -> None:
        with get_conn() as conn:
            if path == "/api/health":
                user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
                return self.send_json(
                    200,
                    {"status": "ok", "database": DB_PATH.name, "registeredUsers": user_count},
                )

            if path == "/api/auth/me":
                user = self.get_authenticated_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Not authenticated."})
                return self.send_json(
                    200,
                    {"user": sanitize_user(user), "labState": self.get_lab_state(conn, user)},
                )

            if path == "/api/state":
                user = self.get_authenticated_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Please log in first."})
                return self.send_json(200, {"labState": self.get_lab_state(conn, user)})

            if path == "/api/faculty/cohort":
                user = self.get_authenticated_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Please log in first."})
                rows = conn.execute(
                    """
                    SELECT u.id, u.full_name, u.email, u.roll_no, u.semester, u.department,
                           u.last_login_at, u.created_at, ls.state_json,
                           sr.status AS review_status
                    FROM users u
                    LEFT JOIN lab_states ls ON ls.user_id = u.id
                    LEFT JOIN student_reviews sr ON sr.student_user_id = u.id
                    WHERE u.role = 'student'
                    ORDER BY u.created_at DESC
                    """
                ).fetchall()
                students = []
                for r in rows:
                    try:
                        st = json.loads(r["state_json"]) if r["state_json"] else {}
                    except json.JSONDecodeError:
                        st = {}
                    summary = summarize_lab_progress(st)
                    status = r["review_status"]
                    if not status:
                        if summary["submitted"] >= 6:
                            status = "Pending Review"
                        elif summary["started"]:
                            status = "In Progress"
                        else:
                            status = "Registered"
                    students.append(
                        {
                            "userId": r["id"],
                            "rollNo": r["roll_no"],
                            "name": r["full_name"],
                            "email": r["email"],
                            "sem": r["semester"].replace("Semester ", "Sem "),
                            "department": r["department"],
                            "completed": summary["completed"],
                            "avgQuiz": summary["avgQuiz"],
                            "status": status,
                            "lastActive": r["last_login_at"] or r["created_at"],
                            "isRegistered": True,
                            "isSelf": r["id"] == user["id"],
                        }
                    )
                return self.send_json(200, {"students": students})

        self.send_json(404, {"error": "API endpoint not found."})

    # ---------------- API POST ----------------
    def handle_api_post(self, path: str) -> None:
        try:
            body = self.read_json()
        except (ValueError, json.JSONDecodeError) as exc:
            return self.send_json(400, {"error": str(exc)})

        with get_conn() as conn:
            if path == "/api/auth/register":
                name = str(body.get("name", "")).strip()
                email = str(body.get("email", "")).strip().lower()
                roll_no = str(body.get("rollNo", "")).strip().upper()
                password = str(body.get("password", ""))
                confirm_password = body.get("confirmPassword")
                department = str(body.get("department", "Computer Science & Engineering")).strip() or "Computer Science & Engineering"
                semester = str(body.get("semester", "Semester 5")).strip() or "Semester 5"
                role = str(body.get("role", "student")).strip().lower()
                institution = str(body.get("institution", "Institute of Engineering & Technology")).strip() or "Institute of Engineering & Technology"
                guide_name = str(body.get("guideName", "Prof. Meera Nair")).strip() or "Prof. Meera Nair"

                if len(name) < 2 or len(name) > 80:
                    return self.send_json(400, {"error": "Please enter your full name (2–80 characters)."})
                if not EMAIL_RE.match(email):
                    return self.send_json(400, {"error": "Please enter a valid email address."})
                if not ROLL_RE.match(roll_no):
                    return self.send_json(400, {"error": "Register / Roll No. must be 2–32 letters/numbers (e.g. CS22B1042)."})
                if len(password) < 6:
                    return self.send_json(400, {"error": "Password must be at least 6 characters long."})
                if confirm_password is not None and password != str(confirm_password):
                    return self.send_json(400, {"error": "Password and Confirm Password do not match."})
                if role not in ("student", "faculty"):
                    role = "student"

                existing = conn.execute(
                    "SELECT email, roll_no FROM users WHERE email = ? OR roll_no = ?",
                    (email, roll_no),
                ).fetchone()
                if existing:
                    if existing["email"].lower() == email:
                        return self.send_json(409, {"error": f'An account with email "{email}" already exists. Please log in instead.'})
                    return self.send_json(409, {"error": f'Roll / Register No. "{roll_no}" is already registered. Please log in instead.'})

                pw_hash, salt_hex = hash_password(password)
                now = utc_iso()
                cur = conn.execute(
                    """
                    INSERT INTO users (
                        full_name, email, roll_no, department, semester, role,
                        institution, guide_name, password_hash, password_salt, created_at, last_login_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (name, email, roll_no, department, semester, role, institution, guide_name, pw_hash, salt_hex, now, now),
                )
                user_id = cur.lastrowid
                user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                lab_state = default_lab_state(user_row)
                conn.execute(
                    "INSERT INTO lab_states (user_id, state_json, updated_at) VALUES (?, ?, ?)",
                    (user_id, json.dumps(lab_state), now),
                )
                raw_token = self.create_session(conn, user_id)
                conn.commit()
                return self.send_json(
                    201,
                    {
                        "message": "Registration successful! Welcome to CampusVLab.",
                        "user": sanitize_user(user_row),
                        "labState": lab_state,
                    },
                    set_cookie=raw_token,
                )

            if path == "/api/auth/login":
                identifier = str(body.get("identifier", "")).strip()
                password = str(body.get("password", ""))
                if not identifier or not password:
                    return self.send_json(400, {"error": "Please enter both your Email / Roll No. and Password."})

                user_row = conn.execute(
                    "SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(roll_no) = LOWER(?)",
                    (identifier, identifier),
                ).fetchone()
                if not user_row:
                    return self.send_json(
                        401,
                        {"error": "Account not found in the database. Please register first."},
                    )
                if not verify_password(password, user_row["password_hash"], user_row["password_salt"]):
                    return self.send_json(401, {"error": "Incorrect password. Please try again."})

                now = utc_iso()
                conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now, user_row["id"]))
                raw_token = self.create_session(conn, user_row["id"])
                conn.commit()
                user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_row["id"],)).fetchone()
                lab_state = self.get_lab_state(conn, user_row)
                return self.send_json(
                    200,
                    {
                        "message": f"Welcome back, {user_row['full_name']}!",
                        "user": sanitize_user(user_row),
                        "labState": lab_state,
                    },
                    set_cookie=raw_token,
                )

            if path == "/api/auth/logout":
                raw_token = self.get_session_token()
                if raw_token:
                    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(raw_token),))
                    conn.commit()
                return self.send_json(200, {"message": "Logged out successfully."}, clear_cookie=True)

            if path == "/api/faculty/review":
                user = self.get_authenticated_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Please log in first."})
                student_id = body.get("userId")
                status = str(body.get("status", "")).strip()
                if status not in ("Approved", "Revision Needed", "Pending Review", "In Progress"):
                    return self.send_json(400, {"error": "Invalid review status."})
                target = conn.execute("SELECT id FROM users WHERE id = ?", (student_id,)).fetchone()
                if not target:
                    return self.send_json(404, {"error": "Student not found."})
                conn.execute(
                    """
                    INSERT INTO student_reviews (student_user_id, status, reviewed_by, updated_at)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT(student_user_id) DO UPDATE SET
                        status = excluded.status,
                        reviewed_by = excluded.reviewed_by,
                        updated_at = excluded.updated_at
                    """,
                    (student_id, status, user["id"], utc_iso()),
                )
                conn.commit()
                return self.send_json(200, {"message": f"Updated review status to {status}."})

        self.send_json(404, {"error": "API endpoint not found."})

    # ---------------- API PUT ----------------
    def handle_api_put(self, path: str) -> None:
        try:
            body = self.read_json()
        except (ValueError, json.JSONDecodeError) as exc:
            return self.send_json(400, {"error": str(exc)})

        with get_conn() as conn:
            user = self.get_authenticated_user(conn)
            if not user:
                return self.send_json(401, {"error": "Please log in first."})

            if path == "/api/profile":
                name = str(body.get("name", user["full_name"])).strip() or user["full_name"]
                semester = str(body.get("semester", user["semester"])).strip() or user["semester"]
                department = str(body.get("department", user["department"])).strip() or user["department"]
                institution = str(body.get("institution", user["institution"])).strip() or user["institution"]
                guide_name = str(body.get("guideName", user["guide_name"])).strip() or user["guide_name"]
                roll_no = str(body.get("rollNo", user["roll_no"])).strip().upper() or user["roll_no"]

                if not ROLL_RE.match(roll_no):
                    return self.send_json(400, {"error": "Invalid Register / Roll No."})

                conflict = conn.execute(
                    "SELECT id FROM users WHERE LOWER(roll_no) = LOWER(?) AND id != ?",
                    (roll_no, user["id"]),
                ).fetchone()
                if conflict:
                    return self.send_json(409, {"error": f'Roll No. "{roll_no}" is already used by another account.'})

                conn.execute(
                    """
                    UPDATE users
                    SET full_name = ?, roll_no = ?, semester = ?, department = ?, institution = ?, guide_name = ?
                    WHERE id = ?
                    """,
                    (name, roll_no, semester, department, institution, guide_name, user["id"]),
                )
                conn.commit()
                updated = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                return self.send_json(200, {"user": sanitize_user(updated)})

            if path == "/api/state":
                allowed_state = {
                    "theme": body.get("theme") if body.get("theme") in ("light", "dark") else "light",
                    "role": body.get("role") if body.get("role") in ("student", "faculty") else "student",
                    "labProgress": body.get("labProgress") if isinstance(body.get("labProgress"), dict) else {},
                    "activity": body.get("activity") if isinstance(body.get("activity"), list) else [],
                }
                now = utc_iso()
                conn.execute(
                    """
                    INSERT INTO lab_states (user_id, state_json, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET
                        state_json = excluded.state_json,
                        updated_at = excluded.updated_at
                    """,
                    (user["id"], json.dumps(allowed_state), now),
                )
                conn.commit()
                return self.send_json(200, {"saved": True, "updatedAt": now})

        self.send_json(404, {"error": "API endpoint not found."})

    # ---------------- Static File Serving ----------------
    def serve_static(self, raw_path: str) -> None:
        rel = raw_path.lstrip("/") or "index.html"
        # Prevent path traversal and block backend/database files
        if ".." in Path(rel).parts or rel.startswith("."):
            return self.send_json(403, {"error": "Forbidden."})
        if rel not in ALLOWED_ROOT_FILES and not any(rel.startswith(p) for p in ALLOWED_STATIC_PREFIXES):
            return self.send_json(404, {"error": "Not found."})

        file_path = (BASE_DIR / rel).resolve()
        if not str(file_path).startswith(str(BASE_DIR.resolve())) or not file_path.is_file():
            return self.send_json(404, {"error": "File not found."})

        content_type, _ = mimetypes.guess_type(str(file_path))
        data = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", f"{content_type or 'application/octet-stream'}; charset=utf-8" if (content_type or "").startswith(("text/", "application/javascript")) else (content_type or "application/octet-stream"))
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)


def main() -> None:
    init_db()
    if "--init-db" in sys.argv:
        print(f"Database initialized at {DB_PATH}")
        return
    port = int(os.environ.get("PORT", "8000"))
    host = "127.0.0.1"
    server = ThreadingHTTPServer((host, port), CampusVLabHandler)
    print("=" * 60)
    print("  CampusVLab Full-Stack Server Running")
    print(f"  URL      : http://{host}:{port}")
    print(f"  Database : {DB_PATH}")
    print("  Press Ctrl+C to stop the server.")
    print("=" * 60)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down CampusVLab server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
