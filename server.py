#!/usr/bin/env python3
"""
CampusVLab Full-Stack Server
Roles: student | faculty (Staff/Faculty) | admin (Super Admin)
Departments: BSc CS I, BSc CS II, BSc CS III, MSc CS I, MSc CS II
Zero external packages required (Python stdlib + SQLite + subprocess code runner)
"""
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "campusvlab.db"
SESSION_COOKIE = "campusvlab_session"
SESSION_TTL_DAYS = 7
MAX_BODY_BYTES = 2_097_152  # 2 MB safety limit

VALID_CLASSES = (
    "BSc CS I",
    "BSc CS II",
    "BSc CS III",
    "MSc CS I",
    "MSc CS II",
)
VALID_ROLES = ("student", "faculty", "admin")
VALID_LABS = ("dsa", "dbms", "os", "networks", "digital", "coding")
VALID_ATTENDANCE = ("Present", "Absent", "Late")
VALID_REVIEWS = ("Approved", "Revision Needed", "Pending Review", "In Progress", "Submitted")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ROLL_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{1,31}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

ALLOWED_STATIC_PREFIXES = ("assets/", "js/", "tests/")
ALLOWED_ROOT_FILES = {"index.html"}

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_iso(dt: datetime | None = None) -> str:
    return (dt or utc_now()).strftime("%Y-%m-%d %H:%M:%S")


def today_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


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


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode = WAL;")

        # Migrate old users table CHECK constraint if it only allowed student/faculty
        existing_sql = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='users'"
        ).fetchone()
        if existing_sql and "'admin'" not in existing_sql["sql"]:
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.executescript(
                """
                CREATE TABLE users_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    roll_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    department TEXT NOT NULL DEFAULT 'BSc CS I',
                    semester TEXT NOT NULL DEFAULT 'Semester 1',
                    role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student', 'faculty', 'admin')),
                    institution TEXT NOT NULL DEFAULT 'Department of Computer Science',
                    guide_name TEXT NOT NULL DEFAULT 'Staff / Lab Guide',
                    password_hash TEXT NOT NULL,
                    password_salt TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    last_login_at TEXT
                );
                INSERT INTO users_new (
                    id, full_name, email, roll_no, department, semester, role,
                    institution, guide_name, password_hash, password_salt, created_at, last_login_at
                )
                SELECT
                    id, full_name, email, roll_no,
                    CASE WHEN department IN ('BSc CS I','BSc CS II','BSc CS III','MSc CS I','MSc CS II') THEN department ELSE 'BSc CS I' END,
                    semester, role, institution, guide_name, password_hash, password_salt, created_at, last_login_at
                FROM users;
                DROP TABLE users;
                ALTER TABLE users_new RENAME TO users;
                """
            )
            conn.execute("PRAGMA foreign_keys = ON;")

        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                roll_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
                department TEXT NOT NULL DEFAULT 'BSc CS I',
                semester TEXT NOT NULL DEFAULT 'Semester 1',
                role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student', 'faculty', 'admin')),
                institution TEXT NOT NULL DEFAULT 'Department of Computer Science',
                guide_name TEXT NOT NULL DEFAULT 'Staff / Lab Guide',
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

            CREATE TABLE IF NOT EXISTS attendance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_user_id INTEGER NOT NULL,
                session_date TEXT NOT NULL,
                lab_id TEXT NOT NULL DEFAULT 'general',
                status TEXT NOT NULL CHECK(status IN ('Present', 'Absent', 'Late')),
                marked_by INTEGER,
                notes TEXT DEFAULT '',
                updated_at TEXT NOT NULL,
                UNIQUE(student_user_id, session_date, lab_id),
                FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS marks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_user_id INTEGER NOT NULL,
                lab_id TEXT NOT NULL,
                score REAL NOT NULL DEFAULT 0,
                max_score REAL NOT NULL DEFAULT 100,
                remarks TEXT DEFAULT '',
                graded_by INTEGER,
                updated_at TEXT NOT NULL,
                UNIQUE(student_user_id, lab_id),
                FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (graded_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS lab_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_user_id INTEGER NOT NULL,
                lab_id TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Submitted',
                submitted_at TEXT NOT NULL,
                exited_at TEXT,
                FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )

        # Ensure a default Super Admin account exists for full system access
        admin_exists = conn.execute("SELECT id FROM users WHERE role = 'admin' LIMIT 1").fetchone()
        if not admin_exists:
            pw_hash, salt_hex = hash_password("admin123")
            now = utc_iso()
            cur = conn.execute(
                """
                INSERT OR IGNORE INTO users (
                    full_name, email, roll_no, department, semester, role,
                    institution, guide_name, password_hash, password_salt, created_at, last_login_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "Super Admin",
                    "admin@campusvlab.edu",
                    "ADMIN001",
                    "MSc CS II",
                    "Admin",
                    "admin",
                    "Department of Computer Science",
                    "System Administrator",
                    pw_hash,
                    salt_hex,
                    now,
                    now,
                ),
            )
            if cur.lastrowid:
                conn.execute(
                    "INSERT OR IGNORE INTO lab_states (user_id, state_json, updated_at) VALUES (?, ?, ?)",
                    (cur.lastrowid, json.dumps({"theme": "light", "role": "admin", "labProgress": {}, "activity": []}), now),
                )
        conn.commit()


def default_lab_state(user_row: sqlite3.Row) -> dict:
    return {
        "theme": "light",
        "role": user_row["role"],
        "labProgress": {},
        "codeFiles": {},
        "activity": [
            {
                "time": utc_now().strftime("%H:%M"),
                "text": f"Registered ({user_row['department']} · {user_row['roll_no']})",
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
    completed = 0
    submitted = 0
    quiz_scores = []
    started = False
    for _, p in progress.items():
        if not isinstance(p, dict):
            continue
        if p.get("visited") or p.get("simulatorUsed") or p.get("tasksCompleted") or p.get("observations"):
            started = True
        pts = 0
        if p.get("simulatorUsed"):
            pts += 25
        tasks_done = len(p.get("tasksCompleted") or [])
        pts += round((tasks_done / 4) * 35)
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


def normalize_class(dept: str) -> str:
    d = dept.strip()
    if d in VALID_CLASSES:
        return d
    return "BSc CS I"


def find_java_tools() -> tuple[str | None, str | None]:
    candidates = []
    p_javac = shutil.which("javac")
    p_java = shutil.which("java")
    if p_javac and p_java:
        candidates.append((p_javac, p_java))
    if os.name == "nt":
        for root in (r"C:\Program Files\Java", r"C:\Program Files\Eclipse Adoptium", r"C:\Program Files\Microsoft"):
            rp = Path(root)
            if rp.is_dir():
                for jdk in sorted(rp.glob("jdk*"), reverse=True):
                    jc = jdk / "bin" / "javac.exe"
                    jv = jdk / "bin" / "java.exe"
                    if jc.is_file() and jv.is_file():
                        candidates.append((str(jc), str(jv)))
    for jc, jv in candidates:
        try:
            chk = subprocess.run([jc, "-version"], capture_output=True, text=True, timeout=4)
            if chk.returncode == 0:
                return jc, jv
        except Exception:
            continue
    return None, None


def detect_compilers() -> dict:
    jc, jv = find_java_tools()
    return {
        "python": bool(shutil.which("python") or shutil.which("python3") or sys.executable),
        "java": bool(jc and jv),
        "c": bool(shutil.which("gcc")),
        "cpp": bool(shutil.which("g++")),
        "javascript": True,
        "html": True,
        "sql": True,
    }


def run_code_sandbox(language: str, filename: str, code: str, stdin_data: str) -> dict:
    """Run Python, Java, C, or C++ safely in a temporary directory with a 5-second timeout."""
    lang = language.lower().strip()
    if len(code) > 65_536:
        return {"ok": False, "stdout": "", "stderr": "Code is too large (max 64 KB).", "exitCode": -1}

    timeout_sec = 5
    with tempfile.TemporaryDirectory(prefix="cvlab_") as tmpdir:
        tmp = Path(tmpdir)
        t0 = datetime.now()

        def finish(res_proc, extra_err: str = "") -> dict:
            ms = int((datetime.now() - t0).total_seconds() * 1000)
            stdout = (res_proc.stdout or "")[:20_000]
            stderr = ((extra_err + "\n" if extra_err else "") + (res_proc.stderr or ""))[:20_000].strip()
            return {
                "ok": res_proc.returncode == 0,
                "stdout": stdout,
                "stderr": stderr,
                "exitCode": res_proc.returncode,
                "durationMs": ms,
            }

        try:
            if lang == "python":
                safe_name = Path(filename).name if filename.endswith(".py") else "main.py"
                src = tmp / safe_name
                src.write_text(code, encoding="utf-8")
                res = subprocess.run(
                    [sys.executable, "-I", str(src)],
                    input=stdin_data,
                    capture_output=True,
                    text=True,
                    timeout=timeout_sec,
                    cwd=tmpdir,
                )
                return finish(res)

            if lang == "java":
                javac, java = find_java_tools()
                if not javac or not java:
                    return {
                        "ok": False,
                        "stdout": "",
                        "stderr": "Working Java compiler (javac/java) not found on this server.",
                        "exitCode": -1,
                        "durationMs": 0,
                    }
                m = re.search(r"\bpublic\s+class\s+([A-Za-z_]\w*)", code) or re.search(r"\bclass\s+([A-Za-z_]\w*)", code)
                cls_name = m.group(1) if m else "Main"
                src = tmp / f"{cls_name}.java"
                src.write_text(code, encoding="utf-8")
                comp = subprocess.run(
                    [javac, str(src)],
                    capture_output=True,
                    text=True,
                    timeout=10,
                    cwd=tmpdir,
                )
                if comp.returncode != 0:
                    return finish(comp)
                res = subprocess.run(
                    [java, "-Xmx128m", "-cp", tmpdir, cls_name],
                    input=stdin_data,
                    capture_output=True,
                    text=True,
                    timeout=timeout_sec,
                    cwd=tmpdir,
                )
                return finish(res)

            if lang in ("c", "cpp"):
                compiler_bin = shutil.which("gcc" if lang == "c" else "g++")
                ext = ".c" if lang == "c" else ".cpp"
                label = "GCC (gcc)" if lang == "c" else "G++ (g++)"
                if not compiler_bin:
                    return {
                        "ok": False,
                        "stdout": "",
                        "stderr": (
                            f"{label} is not installed on this computer yet.\n"
                            f"You can still write, edit, save, and download your {ext} file here, "
                            f"or install MinGW-w64 to enable live {lang.upper()} compilation."
                        ),
                        "exitCode": -1,
                        "durationMs": 0,
                    }
                src = tmp / f"main{ext}"
                exe = tmp / ("main.exe" if os.name == "nt" else "main")
                src.write_text(code, encoding="utf-8")
                comp = subprocess.run(
                    [compiler_bin, str(src), "-o", str(exe)],
                    capture_output=True,
                    text=True,
                    timeout=10,
                    cwd=tmpdir,
                )
                if comp.returncode != 0:
                    return finish(comp)
                res = subprocess.run(
                    [str(exe)],
                    input=stdin_data,
                    capture_output=True,
                    text=True,
                    timeout=timeout_sec,
                    cwd=tmpdir,
                )
                return finish(res)

            return {
                "ok": False,
                "stdout": "",
                "stderr": f"Server execution is not configured for language: {lang}",
                "exitCode": -1,
                "durationMs": 0,
            }
        except subprocess.TimeoutExpired:
            return {
                "ok": False,
                "stdout": "",
                "stderr": f"Execution timed out after {timeout_sec}s (check for infinite loops or missing stdin input).",
                "exitCode": -1,
                "durationMs": timeout_sec * 1000,
            }
        except Exception as exc:
            return {"ok": False, "stdout": "", "stderr": str(exc), "exitCode": -1, "durationMs": 0}


class CampusVLabHandler(BaseHTTPRequestHandler):
    server_version = "CampusVLab/3.0"

    def log_message(self, fmt: str, *args) -> None:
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
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ValueError("Invalid Content-Length header.")
        if length < 0 or length > MAX_BODY_BYTES:
            raise ValueError("Request body is too large.")
        if length == 0:
            return {}
        data = json.loads(self.rfile.read(length).decode("utf-8"))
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

    def require_roles(self, conn: sqlite3.Connection, allowed: tuple[str, ...]) -> sqlite3.Row | None:
        user = self.get_authenticated_user(conn)
        if not user:
            self.send_json(401, {"error": "Please log in first."})
            return None
        if user["role"] not in allowed:
            self.send_json(403, {"error": f"Access denied. Requires role: {', '.join(allowed)}."})
            return None
        return user

    def create_session(self, conn: sqlite3.Connection, user_id: int) -> str:
        raw_token = secrets.token_urlsafe(32)
        now = utc_now()
        exp = now + timedelta(days=SESSION_TTL_DAYS)
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (hash_token(raw_token), user_id, utc_iso(now), utc_iso(exp)),
        )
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

    # ---------------- HTTP Dispatch ----------------
    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api_get(parsed.path, parse_qs(parsed.query))
        else:
            self.serve_static(parsed.path)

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

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api_delete(parsed.path, parse_qs(parsed.query))
        else:
            self.send_json(404, {"error": "Endpoint not found."})

    # ---------------- API GET ----------------
    def handle_api_get(self, path: str, query: dict) -> None:
        with get_conn() as conn:
            if path == "/api/health":
                user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
                return self.send_json(
                    200,
                    {
                        "status": "ok",
                        "database": DB_PATH.name,
                        "registeredUsers": user_count,
                        "compilers": detect_compilers(),
                        "classes": list(VALID_CLASSES),
                    },
                )

            if path == "/api/code/compilers":
                return self.send_json(200, {"compilers": detect_compilers()})

            if path == "/api/auth/me":
                user = self.get_authenticated_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Not authenticated."})
                return self.send_json(200, {"user": sanitize_user(user), "labState": self.get_lab_state(conn, user)})

            if path == "/api/state":
                user = self.require_roles(conn, VALID_ROLES)
                if not user:
                    return
                return self.send_json(200, {"labState": self.get_lab_state(conn, user)})

            # Student's own attendance & marks summary
            if path == "/api/student/records":
                user = self.require_roles(conn, VALID_ROLES)
                if not user:
                    return
                att = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT session_date, lab_id, status, notes, updated_at FROM attendance WHERE student_user_id = ? ORDER BY session_date DESC, id DESC LIMIT 60",
                        (user["id"],),
                    ).fetchall()
                ]
                mrk = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT lab_id, score, max_score, remarks, updated_at FROM marks WHERE student_user_id = ? ORDER BY lab_id",
                        (user["id"],),
                    ).fetchall()
                ]
                rev = conn.execute(
                    "SELECT status, updated_at FROM student_reviews WHERE student_user_id = ?",
                    (user["id"],),
                ).fetchone()
                sess = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT lab_id, status, submitted_at, exited_at FROM lab_sessions WHERE student_user_id = ? ORDER BY id DESC LIMIT 20",
                        (user["id"],),
                    ).fetchall()
                ]
                return self.send_json(
                    200,
                    {
                        "attendance": att,
                        "marks": mrk,
                        "review": dict(rev) if rev else None,
                        "sessions": sess,
                    },
                )

            # Staff/Faculty & Super Admin: Cohort + Attendance + Marks
            if path == "/api/faculty/cohort":
                user = self.require_roles(conn, ("faculty", "admin"))
                if not user:
                    return
                sel_date = (query.get("date", [today_iso()])[0] or today_iso()).strip()
                if not DATE_RE.match(sel_date):
                    sel_date = today_iso()
                sel_lab = (query.get("labId", ["dsa"])[0] or "dsa").strip()

                rows = conn.execute(
                    """
                    SELECT u.id, u.full_name, u.email, u.roll_no, u.semester, u.department,
                           u.last_login_at, u.created_at, ls.state_json,
                           sr.status AS review_status
                    FROM users u
                    LEFT JOIN lab_states ls ON ls.user_id = u.id
                    LEFT JOIN student_reviews sr ON sr.student_user_id = u.id
                    WHERE u.role = 'student'
                    ORDER BY u.department, u.roll_no
                    """
                ).fetchall()

                students = []
                for r in rows:
                    try:
                        st = json.loads(r["state_json"]) if r["state_json"] else {}
                    except json.JSONDecodeError:
                        st = {}
                    summary = summarize_lab_progress(st)
                    att_totals = conn.execute(
                        """
                        SELECT COUNT(*) AS total,
                               SUM(CASE WHEN status='Present' THEN 1 ELSE 0 END) AS present,
                               SUM(CASE WHEN status='Late' THEN 1 ELSE 0 END) AS late
                        FROM attendance WHERE student_user_id = ?
                        """,
                        (r["id"],),
                    ).fetchone()
                    total_att = att_totals["total"] or 0
                    present_att = (att_totals["present"] or 0) + (att_totals["late"] or 0)
                    att_pct = round((present_att / total_att) * 100) if total_att else 0

                    today_att = conn.execute(
                        "SELECT status, notes FROM attendance WHERE student_user_id = ? AND session_date = ? AND lab_id = ?",
                        (r["id"], sel_date, sel_lab),
                    ).fetchone()

                    lab_mark = conn.execute(
                        "SELECT score, max_score, remarks FROM marks WHERE student_user_id = ? AND lab_id = ?",
                        (r["id"], sel_lab),
                    ).fetchone()

                    avg_mark_row = conn.execute(
                        "SELECT AVG((score / NULLIF(max_score, 0)) * 100) AS avg_pct FROM marks WHERE student_user_id = ?",
                        (r["id"],),
                    ).fetchone()
                    avg_mark = round(avg_mark_row["avg_pct"]) if avg_mark_row and avg_mark_row["avg_pct"] is not None else None

                    status = r["review_status"]
                    if not status:
                        if summary["submitted"] > 0:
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
                            "department": r["department"],
                            "sem": r["semester"],
                            "completed": summary["completed"],
                            "submitted": summary["submitted"],
                            "avgQuiz": summary["avgQuiz"],
                            "attendancePct": att_pct,
                            "attendanceTotal": total_att,
                            "dayStatus": today_att["status"] if today_att else "",
                            "dayNotes": today_att["notes"] if today_att else "",
                            "labScore": lab_mark["score"] if lab_mark else None,
                            "labMaxScore": lab_mark["max_score"] if lab_mark else 100,
                            "labRemarks": lab_mark["remarks"] if lab_mark else "",
                            "avgMark": avg_mark,
                            "status": status,
                            "lastActive": r["last_login_at"] or r["created_at"],
                        }
                    )
                return self.send_json(200, {"students": students, "date": sel_date, "labId": sel_lab})

            # Super Admin ONLY: Full database overview
            if path == "/api/admin/overview":
                user = self.require_roles(conn, ("admin",))
                if not user:
                    return
                users = [
                    sanitize_user(r)
                    for r in conn.execute("SELECT * FROM users ORDER BY role, department, roll_no").fetchall()
                ]
                attendance = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT a.id, a.session_date, a.lab_id, a.status, a.notes, a.updated_at,
                               u.full_name AS student_name, u.roll_no, u.department
                        FROM attendance a
                        JOIN users u ON u.id = a.student_user_id
                        ORDER BY a.session_date DESC, a.id DESC LIMIT 200
                        """
                    ).fetchall()
                ]
                marks = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT m.id, m.lab_id, m.score, m.max_score, m.remarks, m.updated_at,
                               u.full_name AS student_name, u.roll_no, u.department
                        FROM marks m
                        JOIN users u ON u.id = m.student_user_id
                        ORDER BY m.updated_at DESC LIMIT 200
                        """
                    ).fetchall()
                ]
                sessions = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT s.id, s.lab_id, s.status, s.submitted_at, s.exited_at,
                               u.full_name AS student_name, u.roll_no, u.department
                        FROM lab_sessions s
                        JOIN users u ON u.id = s.student_user_id
                        ORDER BY s.id DESC LIMIT 200
                        """
                    ).fetchall()
                ]
                stats = {
                    "totalUsers": len(users),
                    "students": sum(1 for u in users if u["role"] == "student"),
                    "faculty": sum(1 for u in users if u["role"] == "faculty"),
                    "admins": sum(1 for u in users if u["role"] == "admin"),
                    "attendanceRecords": conn.execute("SELECT COUNT(*) FROM attendance").fetchone()[0],
                    "markRecords": conn.execute("SELECT COUNT(*) FROM marks").fetchone()[0],
                    "submittedSessions": conn.execute("SELECT COUNT(*) FROM lab_sessions").fetchone()[0],
                }
                return self.send_json(
                    200,
                    {
                        "stats": stats,
                        "users": users,
                        "attendance": attendance,
                        "marks": marks,
                        "sessions": sessions,
                    },
                )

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
                department = str(body.get("department", "BSc CS I")).strip()
                semester = str(body.get("semester", "Semester 1")).strip() or "Semester 1"
                role = str(body.get("role", "student")).strip().lower()
                institution = str(body.get("institution", "Department of Computer Science")).strip() or "Department of Computer Science"
                guide_name = str(body.get("guideName", "Staff / Lab Guide")).strip() or "Staff / Lab Guide"

                if len(name) < 2 or len(name) > 80:
                    return self.send_json(400, {"error": "Please enter your full name (2–80 characters)."})
                if not EMAIL_RE.match(email):
                    return self.send_json(400, {"error": "Please enter a valid email address."})
                if not ROLL_RE.match(roll_no):
                    return self.send_json(400, {"error": "Roll / Staff ID must be 2–32 letters or numbers."})
                if department not in VALID_CLASSES:
                    return self.send_json(400, {"error": f"Department must be one of: {', '.join(VALID_CLASSES)}."})
                if len(password) < 6:
                    return self.send_json(400, {"error": "Password must be at least 6 characters long."})
                if confirm_password is not None and password != str(confirm_password):
                    return self.send_json(400, {"error": "Passwords do not match."})
                # Self-registration allows student or faculty; admin accounts are managed by Super Admin
                if role not in ("student", "faculty"):
                    role = "student"

                existing = conn.execute(
                    "SELECT email, roll_no FROM users WHERE email = ? OR roll_no = ?",
                    (email, roll_no),
                ).fetchone()
                if existing:
                    if existing["email"].lower() == email:
                        return self.send_json(409, {"error": f'Email "{email}" is already registered. Please log in.'})
                    return self.send_json(409, {"error": f'ID "{roll_no}" is already registered. Please log in.'})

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
                    {"message": "Registered successfully!", "user": sanitize_user(user_row), "labState": lab_state},
                    set_cookie=raw_token,
                )

            if path == "/api/auth/login":
                identifier = str(body.get("identifier", "")).strip()
                password = str(body.get("password", ""))
                if not identifier or not password:
                    return self.send_json(400, {"error": "Enter your Email / ID and Password."})
                user_row = conn.execute(
                    "SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(roll_no) = LOWER(?)",
                    (identifier, identifier),
                ).fetchone()
                if not user_row:
                    return self.send_json(401, {"error": "Account not found. Please register first."})
                if not verify_password(password, user_row["password_hash"], user_row["password_salt"]):
                    return self.send_json(401, {"error": "Incorrect password."})
                now = utc_iso()
                conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now, user_row["id"]))
                raw_token = self.create_session(conn, user_row["id"])
                conn.commit()
                user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_row["id"],)).fetchone()
                return self.send_json(
                    200,
                    {"message": f"Welcome back, {user_row['full_name']}!", "user": sanitize_user(user_row), "labState": self.get_lab_state(conn, user_row)},
                    set_cookie=raw_token,
                )

            if path == "/api/auth/logout":
                raw_token = self.get_session_token()
                if raw_token:
                    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(raw_token),))
                    conn.commit()
                return self.send_json(200, {"message": "Logged out."}, clear_cookie=True)

            # Student submits a lab session & exits
            if path == "/api/student/submit-session":
                user = self.require_roles(conn, VALID_ROLES)
                if not user:
                    return
                lab_id = str(body.get("labId", "")).strip()
                if lab_id not in VALID_LABS:
                    return self.send_json(400, {"error": "Invalid lab ID."})
                now = utc_iso()
                s_date = today_iso()
                conn.execute(
                    "INSERT INTO lab_sessions (student_user_id, lab_id, status, submitted_at, exited_at) VALUES (?, ?, 'Submitted', ?, ?)",
                    (user["id"], lab_id, now, now),
                )
                # Auto-record Present attendance for attending & submitting the session
                conn.execute(
                    """
                    INSERT INTO attendance (student_user_id, session_date, lab_id, status, marked_by, notes, updated_at)
                    VALUES (?, ?, ?, 'Present', ?, 'Auto-recorded on session submit', ?)
                    ON CONFLICT(student_user_id, session_date, lab_id) DO UPDATE SET
                        status = 'Present',
                        notes = CASE WHEN attendance.notes = '' THEN 'Auto-recorded on session submit' ELSE attendance.notes END,
                        updated_at = excluded.updated_at
                    """,
                    (user["id"], s_date, lab_id, user["id"], now),
                )
                conn.execute(
                    """
                    INSERT INTO student_reviews (student_user_id, status, updated_at)
                    VALUES (?, 'Pending Review', ?)
                    ON CONFLICT(student_user_id) DO UPDATE SET
                        status = CASE WHEN student_reviews.status = 'Approved' THEN 'Approved' ELSE 'Pending Review' END,
                        updated_at = excluded.updated_at
                    """,
                    (user["id"], now),
                )
                conn.commit()
                return self.send_json(200, {"message": "Session submitted and attendance recorded!", "submittedAt": now})

            # Multi-language Code Execution endpoint (Python, Java, C, C++)
            if path == "/api/code/run":
                user = self.require_roles(conn, VALID_ROLES)
                if not user:
                    return
                language = str(body.get("language", "python"))
                filename = str(body.get("filename", "main.py"))
                code = str(body.get("code", ""))
                stdin_data = str(body.get("stdin", ""))
                return self.send_json(200, run_code_sandbox(language, filename, code, stdin_data))

            # Staff / Admin: Review Status
            if path == "/api/faculty/review":
                user = self.require_roles(conn, ("faculty", "admin"))
                if not user:
                    return
                student_id = body.get("userId")
                status = str(body.get("status", "")).strip()
                if status not in VALID_REVIEWS:
                    return self.send_json(400, {"error": "Invalid status."})
                if not conn.execute("SELECT id FROM users WHERE id = ?", (student_id,)).fetchone():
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
                return self.send_json(200, {"message": f"Updated status to {status}."})

            # Staff / Admin: Save Attendance (single or batch)
            if path == "/api/faculty/attendance":
                user = self.require_roles(conn, ("faculty", "admin"))
                if not user:
                    return
                records = body.get("records")
                if not isinstance(records, list):
                    records = [body]
                now = utc_iso()
                saved = 0
                for rec in records:
                    sid = rec.get("userId")
                    s_date = str(rec.get("date", today_iso())).strip()
                    lab_id = str(rec.get("labId", "dsa")).strip()
                    status = str(rec.get("status", "Present")).strip()
                    notes = str(rec.get("notes", "")).strip()[:200]
                    if not DATE_RE.match(s_date) or status not in VALID_ATTENDANCE:
                        continue
                    if not conn.execute("SELECT id FROM users WHERE id = ?", (sid,)).fetchone():
                        continue
                    conn.execute(
                        """
                        INSERT INTO attendance (student_user_id, session_date, lab_id, status, marked_by, notes, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(student_user_id, session_date, lab_id) DO UPDATE SET
                            status = excluded.status,
                            marked_by = excluded.marked_by,
                            notes = excluded.notes,
                            updated_at = excluded.updated_at
                        """,
                        (sid, s_date, lab_id, status, user["id"], notes, now),
                    )
                    saved += 1
                conn.commit()
                return self.send_json(200, {"message": f"Saved attendance for {saved} student(s).", "saved": saved})

            # Staff / Admin: Save Marks (single or batch)
            if path == "/api/faculty/marks":
                user = self.require_roles(conn, ("faculty", "admin"))
                if not user:
                    return
                records = body.get("records")
                if not isinstance(records, list):
                    records = [body]
                now = utc_iso()
                saved = 0
                for rec in records:
                    sid = rec.get("userId")
                    lab_id = str(rec.get("labId", "dsa")).strip()
                    if lab_id not in VALID_LABS:
                        continue
                    try:
                        max_score = max(1.0, min(1000.0, float(rec.get("maxScore", 100))))
                        score = max(0.0, min(max_score, float(rec.get("score", 0))))
                    except (TypeError, ValueError):
                        continue
                    remarks = str(rec.get("remarks", "")).strip()[:240]
                    if not conn.execute("SELECT id FROM users WHERE id = ?", (sid,)).fetchone():
                        continue
                    conn.execute(
                        """
                        INSERT INTO marks (student_user_id, lab_id, score, max_score, remarks, graded_by, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(student_user_id, lab_id) DO UPDATE SET
                            score = excluded.score,
                            max_score = excluded.max_score,
                            remarks = excluded.remarks,
                            graded_by = excluded.graded_by,
                            updated_at = excluded.updated_at
                        """,
                        (sid, lab_id, score, max_score, remarks, user["id"], now),
                    )
                    saved += 1
                conn.commit()
                return self.send_json(200, {"message": f"Saved marks for {saved} student(s).", "saved": saved})

            # Super Admin ONLY: Create user with any role
            if path == "/api/admin/users":
                user = self.require_roles(conn, ("admin",))
                if not user:
                    return
                name = str(body.get("name", "")).strip()
                email = str(body.get("email", "")).strip().lower()
                roll_no = str(body.get("rollNo", "")).strip().upper()
                department = normalize_class(str(body.get("department", "BSc CS I")))
                role = str(body.get("role", "student")).strip().lower()
                password = str(body.get("password", ""))
                if role not in VALID_ROLES:
                    return self.send_json(400, {"error": "Invalid role."})
                if len(name) < 2 or not EMAIL_RE.match(email) or not ROLL_RE.match(roll_no) or len(password) < 6:
                    return self.send_json(400, {"error": "Provide valid name, email, ID, and password (min 6 chars)."})
                if conn.execute("SELECT 1 FROM users WHERE email = ? OR roll_no = ?", (email, roll_no)).fetchone():
                    return self.send_json(409, {"error": "Email or ID already exists."})
                pw_hash, salt_hex = hash_password(password)
                now = utc_iso()
                cur = conn.execute(
                    """
                    INSERT INTO users (full_name, email, roll_no, department, semester, role, institution, guide_name, password_hash, password_salt, created_at, last_login_at)
                    VALUES (?, ?, ?, ?, ?, ?, 'Department of Computer Science', 'Staff / Lab Guide', ?, ?, ?, ?)
                    """,
                    (name, email, roll_no, department, body.get("semester", "Semester 1"), role, pw_hash, salt_hex, now, now),
                )
                conn.execute(
                    "INSERT INTO lab_states (user_id, state_json, updated_at) VALUES (?, ?, ?)",
                    (cur.lastrowid, json.dumps({"theme": "light", "role": role, "labProgress": {}, "activity": []}), now),
                )
                conn.commit()
                return self.send_json(201, {"message": f"Created {role} account for {name}."})

        self.send_json(404, {"error": "API endpoint not found."})

    # ---------------- API PUT ----------------
    def handle_api_put(self, path: str) -> None:
        try:
            body = self.read_json()
        except (ValueError, json.JSONDecodeError) as exc:
            return self.send_json(400, {"error": str(exc)})

        with get_conn() as conn:
            user = self.require_roles(conn, VALID_ROLES)
            if not user:
                return

            if path == "/api/profile":
                name = str(body.get("name", user["full_name"])).strip() or user["full_name"]
                semester = str(body.get("semester", user["semester"])).strip() or user["semester"]
                department = normalize_class(str(body.get("department", user["department"])))
                institution = str(body.get("institution", user["institution"])).strip() or user["institution"]
                guide_name = str(body.get("guideName", user["guide_name"])).strip() or user["guide_name"]
                roll_no = str(body.get("rollNo", user["roll_no"])).strip().upper() or user["roll_no"]
                if not ROLL_RE.match(roll_no):
                    return self.send_json(400, {"error": "Invalid Roll / Staff ID."})
                conflict = conn.execute(
                    "SELECT id FROM users WHERE LOWER(roll_no) = LOWER(?) AND id != ?", (roll_no, user["id"])
                ).fetchone()
                if conflict:
                    return self.send_json(409, {"error": f'ID "{roll_no}" is already in use.'})
                conn.execute(
                    "UPDATE users SET full_name=?, roll_no=?, semester=?, department=?, institution=?, guide_name=? WHERE id=?",
                    (name, roll_no, semester, department, institution, guide_name, user["id"]),
                )
                conn.commit()
                return self.send_json(200, {"user": sanitize_user(conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone())})

            if path == "/api/state":
                allowed_state = {
                    "theme": body.get("theme") if body.get("theme") in ("light", "dark") else "light",
                    "role": user["role"],
                    "labProgress": body.get("labProgress") if isinstance(body.get("labProgress"), dict) else {},
                    "codeFiles": body.get("codeFiles") if isinstance(body.get("codeFiles"), dict) else {},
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

            # Super Admin ONLY: update another user's role or class
            if path == "/api/admin/users/role":
                admin = self.require_roles(conn, ("admin",))
                if not admin:
                    return
                uid = body.get("userId")
                new_role = str(body.get("role", "")).strip().lower()
                new_dept = normalize_class(str(body.get("department", "BSc CS I")))
                if new_role not in VALID_ROLES:
                    return self.send_json(400, {"error": "Invalid role."})
                if uid == admin["id"] and new_role != "admin":
                    return self.send_json(400, {"error": "Super Admin cannot remove their own admin role."})
                conn.execute("UPDATE users SET role=?, department=? WHERE id=?", (new_role, new_dept, uid))
                conn.commit()
                return self.send_json(200, {"message": "User updated."})

        self.send_json(404, {"error": "API endpoint not found."})

    # ---------------- API DELETE ----------------
    def handle_api_delete(self, path: str, query: dict) -> None:
        with get_conn() as conn:
            if path == "/api/admin/users":
                admin = self.require_roles(conn, ("admin",))
                if not admin:
                    return
                uid_str = (query.get("id", [""])[0]).strip()
                try:
                    uid = int(uid_str)
                except ValueError:
                    return self.send_json(400, {"error": "Invalid user id."})
                if uid == admin["id"]:
                    return self.send_json(400, {"error": "Cannot delete the active Super Admin account."})
                conn.execute("DELETE FROM users WHERE id = ?", (uid,))
                conn.commit()
                return self.send_json(200, {"message": "User deleted from database."})
        self.send_json(404, {"error": "API endpoint not found."})

    # ---------------- Static File Serving ----------------
    def serve_static(self, raw_path: str) -> None:
        rel = raw_path.lstrip("/") or "index.html"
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
        self.send_header(
            "Content-Type",
            f"{content_type or 'application/octet-stream'}; charset=utf-8"
            if (content_type or "").startswith(("text/", "application/javascript"))
            else (content_type or "application/octet-stream"),
        )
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
    compilers = detect_compilers()
    print("=" * 64)
    print("  CampusVLab Full-Stack Server (3-Role RBAC + SQLite)")
    print(f"  URL        : http://{host}:{port}")
    print(f"  Database   : {DB_PATH}")
    print("  Super Admin: admin@campusvlab.edu / admin123")
    print(f"  Compilers  : Python={compilers['python']} Java={compilers['java']} C={compilers['c']} C++={compilers['cpp']}")
    print("=" * 64)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
