// server/db.js
// Manages 4 clean SQLite databases using Node's built-in node:sqlite:
//   - server/databases/students.db  -> student_users
//   - server/databases/staff.db     -> staff_users
//   - server/databases/admin.db     -> admin_users
//   - server/lab.db                 -> labs, exercises, student_files, submissions, marks,
//                                      audit_logs, sessions, college_* (SQL lab sandbox)

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
let DatabaseSync;
try {
  ({ DatabaseSync } = require("node:sqlite"));
} catch {
  DatabaseSync = require("better-sqlite3");
}
const { LABS } = require("./curriculum");
const QUIZZES = { ...require("./quizzes_a"), ...require("./quizzes_b") };

const DB_DIR = path.join(__dirname, "databases");
fs.mkdirSync(DB_DIR, { recursive: true });

const studentsDb = new DatabaseSync(path.join(DB_DIR, "students.db"));
const staffDb = new DatabaseSync(path.join(DB_DIR, "staff.db"));
const adminDb = new DatabaseSync(path.join(DB_DIR, "admin.db"));
const LEGACY_LAB_DB = path.join(__dirname, "lab.db");
const LAB_DB_PATH = process.env.LAB_DB_PATH || path.join(DB_DIR, "lab.db");
if (!process.env.LAB_DB_PATH && !fs.existsSync(LAB_DB_PATH) && fs.existsSync(LEGACY_LAB_DB)) {
  fs.copyFileSync(LEGACY_LAB_DB, LAB_DB_PATH);
}
const labDb = new DatabaseSync(LAB_DB_PATH);

for (const d of [studentsDb, staffDb, adminDb, labDb]) {
  d.exec("PRAGMA journal_mode = WAL;");
  d.exec("PRAGMA foreign_keys = ON;");
}

function checkpointDbs(mode = "PASSIVE") {
  const safeMode = mode === "TRUNCATE" || mode === "FULL" || mode === "RESTART" ? mode : "PASSIVE";
  for (const d of [studentsDb, staffDb, adminDb, labDb]) {
    try {
      d.exec(`PRAGMA wal_checkpoint(${safeMode});`);
    } catch {
      // non-fatal if another reader holds a snapshot
    }
  }
}

let dbClosed = false;
function checkpointAndClose() {
  if (dbClosed) return;
  dbClosed = true;
  checkpointDbs("TRUNCATE");
  for (const d of [studentsDb, staffDb, adminDb, labDb]) {
    try {
      d.close();
    } catch {
      // ignore close errors during shutdown
    }
  }
}

function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, "hex") : crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return { hash, salt: salt.toString("hex") };
}

function verifyPassword(password, storedHash, saltHex) {
  const derived = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 32);
  const expected = Buffer.from(storedHash, "hex");
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

// ---------- 1. Students DB ----------
studentsDb.exec(`
  CREATE TABLE IF NOT EXISTS student_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    roll_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    class_name TEXT NOT NULL,
    semester TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT
  );
`);

// ---------- 2. Staff DB ----------
staffDb.exec(`
  CREATE TABLE IF NOT EXISTS staff_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    staff_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    class_name TEXT NOT NULL,
    semester TEXT NOT NULL,
    designation TEXT NOT NULL DEFAULT 'Assistant Professor',
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT
  );
`);

// ---------- 3. Admin DB ----------
adminDb.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    admin_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    class_name TEXT NOT NULL DEFAULT 'MSc CS II',
    semester TEXT NOT NULL DEFAULT 'Sem 4',
    title TEXT NOT NULL DEFAULT 'Super Administrator',
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT
  );
`);

// ---------- 4. Shared Lab DB ----------
labDb.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    role TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    user_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS labs (
    id TEXT PRIMARY KEY,
    degree TEXT NOT NULL,
    semester TEXT NOT NULL,
    title TEXT NOT NULL,
    short_title TEXT NOT NULL,
    mode TEXT NOT NULL,
    default_lang TEXT NOT NULL,
    color TEXT NOT NULL,
    description TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lab_id TEXT,
    language TEXT NOT NULL,
    title TEXT NOT NULL,
    difficulty TEXT NOT NULL DEFAULT 'Easy',
    description TEXT NOT NULL DEFAULT '',
    filename TEXT NOT NULL,
    starter_code TEXT NOT NULL,
    sample_stdin TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS test_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exercise_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    input_data TEXT NOT NULL DEFAULT '',
    expected_output TEXT NOT NULL,
    is_sample INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS student_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    lab_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    language TEXT NOT NULL,
    code TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(student_id, lab_id, filename)
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    roll_no TEXT NOT NULL,
    class_name TEXT NOT NULL,
    semester TEXT NOT NULL,
    lab_id TEXT NOT NULL,
    lab_title TEXT NOT NULL,
    filename TEXT NOT NULL,
    language TEXT NOT NULL,
    code TEXT NOT NULL,
    output_text TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Submitted',
    mark REAL,
    max_mark REAL NOT NULL DEFAULT 100,
    remarks TEXT NOT NULL DEFAULT '',
    graded_by TEXT,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
    graded_at TEXT
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lab_id TEXT NOT NULL,
    q_num INTEGER NOT NULL,
    question TEXT NOT NULL,
    options_json TEXT NOT NULL,
    answer_index INTEGER NOT NULL,
    explanation TEXT NOT NULL,
    UNIQUE(lab_id, q_num)
  );

  CREATE TABLE IF NOT EXISTS quiz_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    roll_no TEXT NOT NULL,
    class_name TEXT NOT NULL,
    semester TEXT NOT NULL,
    lab_id TEXT NOT NULL,
    lab_title TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    percent REAL NOT NULL,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Sample college tables for the interactive SQL Lab
  CREATE TABLE IF NOT EXISTS college_students (
    id INTEGER PRIMARY KEY,
    roll_no TEXT,
    name TEXT,
    class_name TEXT,
    semester TEXT,
    cgpa REAL,
    city TEXT
  );
  CREATE TABLE IF NOT EXISTS college_courses (
    id TEXT PRIMARY KEY,
    title TEXT,
    credits INTEGER
  );
  CREATE TABLE IF NOT EXISTS college_enrollments (
    id INTEGER PRIMARY KEY,
    student_id INTEGER,
    course_id TEXT,
    grade TEXT
  );
`);

// Ensure exercises table has lab_id & sample_stdin columns if created by older schema
const exCols = labDb.prepare("PRAGMA table_info(exercises)").all().map((c) => c.name);
if (!exCols.includes("lab_id")) {
  labDb.exec("ALTER TABLE exercises ADD COLUMN lab_id TEXT;");
}
if (!exCols.includes("sample_stdin")) {
  labDb.exec("ALTER TABLE exercises ADD COLUMN sample_stdin TEXT NOT NULL DEFAULT '';");
}

// Seed default Student, Staff & Admin accounts if missing/empty
if (!studentsDb.prepare("SELECT id FROM student_users WHERE LOWER(roll_no) = LOWER(?) OR LOWER(email) = LOWER(?)").get("STUDENT001", "student@campusvlab.edu")) {
  const { hash, salt } = hashPassword("student123");
  studentsDb.prepare(
    "INSERT INTO student_users (full_name, roll_no, email, class_name, semester, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run("Aarav Kumar", "STUDENT001", "student@campusvlab.edu", "BSc CS I", "Sem 1", hash, salt);
}

if (staffDb.prepare("SELECT COUNT(*) AS c FROM staff_users").get().c === 0) {
  const { hash, salt } = hashPassword("staff123");
  staffDb.prepare(
    "INSERT INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run("Dr. Meera Nair", "STAFF001", "meera@campusvlab.edu", "BSc CS I", "Sem 1", "Professor", hash, salt);
  staffDb.prepare(
    "INSERT INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run("Prof. Arjun Rao", "STAFF002", "arjun@campusvlab.edu", "MSc CS I", "Sem 1", "Associate Professor", hash, salt);
}

if (adminDb.prepare("SELECT COUNT(*) AS c FROM admin_users").get().c === 0) {
  const { hash, salt } = hashPassword("admin123");
  adminDb.prepare(
    "INSERT INTO admin_users (full_name, admin_id, email, class_name, semester, title, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run("Super Admin", "ADMIN001", "admin@campusvlab.edu", "MSc CS II", "Sem 4", "Super Administrator", hash, salt);
}

// Seed SQL Lab sample tables if empty
if (labDb.prepare("SELECT COUNT(*) AS c FROM college_students").get().c === 0) {
  const insS = labDb.prepare("INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)");
  [
    [1, "CS101", "Aarav Sharma", "BSc CS I", "Sem 1", 8.8, "Chennai"],
    [2, "CS102", "Ananya Krishnan", "BSc CS II", "Sem 3", 9.3, "Madurai"],
    [3, "CS103", "Karthik Reddy", "BSc CS III", "Sem 6", 8.1, "Coimbatore"],
    [4, "CS104", "Priya Venkatesh", "BSc CS III", "Sem 6", 9.1, "Trichy"],
    [5, "MS101", "Rohan Deshmukh", "MSc CS I", "Sem 1", 8.6, "Salem"],
    [6, "MS102", "Sneha Patel", "MSc CS II", "Sem 4", 9.4, "Chennai"]
  ].forEach((r) => insS.run(...r));

  const insC = labDb.prepare("INSERT INTO college_courses VALUES (?, ?, ?)");
  [
    ["CS101", "C & HTML Programming", 4],
    ["CS201", "Python Programming", 4],
    ["CS301", "Java & Data Structures", 4],
    ["CS601", "SQL & DBMS", 3],
    ["MS401", "Microprocessor 8085", 4]
  ].forEach((r) => insC.run(...r));

  const insE = labDb.prepare("INSERT INTO college_enrollments VALUES (?, ?, ?, ?)");
  [
    [1, 1, "CS101", "A"],
    [2, 2, "CS301", "O"],
    [3, 3, "CS601", "A"],
    [4, 4, "CS601", "O"],
    [5, 6, "MS401", "O"]
  ].forEach((r) => insE.run(...r));
}

// Re-sync 12 Individual Labs x 10 Programs = 120 Programs + 240 Quiz Questions
const curLabIds = labDb.prepare("SELECT id FROM labs").all().map((r) => r.id).sort().join(",");
const targetLabIds = LABS.map((l) => l.id).sort().join(",");
const needsReseed = curLabIds !== targetLabIds;

labDb.exec("BEGIN");
try {
  if (needsReseed) {
    labDb.exec("DELETE FROM labs;");
    labDb.exec("DELETE FROM exercises;");
  }
  const upsertLab = labDb.prepare(`
    INSERT INTO labs (id, degree, semester, title, short_title, mode, default_lang, color, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      degree=excluded.degree, semester=excluded.semester, title=excluded.title,
      short_title=excluded.short_title, mode=excluded.mode, default_lang=excluded.default_lang,
      color=excluded.color, description=excluded.description
  `);
  const insEx = labDb.prepare(`
    INSERT INTO exercises (lab_id, language, title, difficulty, description, filename, starter_code, sample_stdin)
    VALUES (?, ?, ?, 'Basic', ?, ?, ?, ?)
  `);
  const exCount = labDb.prepare("SELECT COUNT(*) AS c FROM exercises WHERE lab_id IS NOT NULL").get().c;

  for (const lab of LABS) {
    upsertLab.run(lab.id, lab.degree, lab.semester, lab.title, lab.shortTitle, lab.mode, lab.defaultLang, lab.color, lab.description);
    if (needsReseed || exCount === 0) {
      for (const p of lab.programs) {
        insEx.run(lab.id, p.language, p.title, lab.description, p.filename, p.code, p.stdin || "");
      }
    }
  }

  // Seed 20 Quiz Questions per lab (240 MCQs total)
  const qCount = labDb.prepare("SELECT COUNT(*) AS c FROM quiz_questions").get().c;
  if (qCount < LABS.length * 20 || needsReseed) {
    labDb.exec("DELETE FROM quiz_questions;");
    const insQ = labDb.prepare(`
      INSERT INTO quiz_questions (lab_id, q_num, question, options_json, answer_index, explanation)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const lab of LABS) {
      const qs = QUIZZES[lab.id] || [];
      qs.forEach((item, idx) => {
        insQ.run(lab.id, idx + 1, item[0], JSON.stringify(item[1]), item[2], item[3]);
      });
    }
  }
  labDb.exec("COMMIT");
} catch (err) {
  labDb.exec("ROLLBACK");
  throw err;
}

// Flush seeded schema & default rows from WAL into the main .db files
checkpointDbs("TRUNCATE");

function logAction(role, actorName, actorId, action, details = "") {
  try {
    labDb.prepare("INSERT INTO audit_logs (role, actor_name, actor_id, action, details) VALUES (?, ?, ?, ?, ?)").run(
      role || "system",
      actorName || "System",
      actorId || "-",
      action,
      details
    );
  } catch (e) {
    // non-fatal
  }
}

module.exports = {
  studentsDb,
  staffDb,
  adminDb,
  labDb,
  hashPassword,
  verifyPassword,
  logAction,
  checkpointDbs,
  checkpointAndClose
};
