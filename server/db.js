// server/db.js
// Unified database layer supporting:
//   1. Turso / libSQL Cloud (when TURSO_DATABASE_URL is set) — ONE shared database across all systems
//      Uses Turso's native HTTP /v2/pipeline API via built-in fetch (zero extra npm dependencies).
//   2. Local SQLite fallback (when TURSO_DATABASE_URL is not set) — uses server/databases/*.db + server/lab.db

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { LABS } = require("./curriculum");
const QUIZZES = { ...require("./quizzes_a"), ...require("./quizzes_b") };

// ---------- Zero-dependency .env Loader ----------
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) continue;
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch {
    // ignore unreadable .env files
  }
}

loadEnvFile(path.join(__dirname, ".env"));
loadEnvFile(path.join(__dirname, "..", ".env"));

const TURSO_DATABASE_URL = (process.env.TURSO_DATABASE_URL || "").trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || "").trim();
const isCloudDb = Boolean(TURSO_DATABASE_URL);
const dbMode = isCloudDb ? "turso" : "local";

// ---------- Password Helpers ----------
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

// ---------- SQL Utility Helpers ----------
function splitSqlStatements(sql) {
  const stmts = [];
  let cur = "";
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      cur += ch;
      if (ch === "\n") inLineComment = false;
      i++;
      continue;
    }
    if (inBlockComment) {
      cur += ch;
      if (ch === "*" && next === "/") {
        cur += "/";
        inBlockComment = false;
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (inSingle) {
      cur += ch;
      if (ch === "'" && next === "'") {
        cur += "'";
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      cur += ch;
      if (ch === '"' && next === '"') {
        cur += '"';
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (ch === "-" && next === "-") {
      cur += "--";
      inLineComment = true;
      i += 2;
      continue;
    }
    if (ch === "/" && next === "*") {
      cur += "/*";
      inBlockComment = true;
      i += 2;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      cur += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      cur += ch;
      i++;
      continue;
    }
    if (ch === ";") {
      const trimmed = cur.trim();
      if (trimmed) stmts.push(trimmed);
      cur = "";
      i++;
      continue;
    }
    cur += ch;
    i++;
  }
  const tail = cur.trim();
  if (tail) stmts.push(tail);
  return stmts;
}

// ---------- Turso / libSQL HTTP v2 Pipeline Adapter ----------
function normalizeTursoUrl(rawUrl) {
  let url = rawUrl.trim().replace(/\/+$/, "");
  if (url.startsWith("libsql://")) {
    url = "https://" + url.slice("libsql://".length);
  } else if (url.startsWith("wss://")) {
    url = "https://" + url.slice("wss://".length);
  } else if (url.startsWith("ws://")) {
    url = "http://" + url.slice("ws://".length);
  }
  return url;
}

function encodeTursoArg(v) {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "boolean") return { type: "integer", value: v ? "1" : "0" };
  if (typeof v === "bigint") return { type: "integer", value: v.toString() };
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return { type: "null" };
    if (Number.isInteger(v)) return { type: "integer", value: String(v) };
    return { type: "float", value: v };
  }
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) {
    return { type: "blob", base64: Buffer.from(v).toString("base64") };
  }
  return { type: "text", value: String(v) };
}

function decodeTursoCell(cell) {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer") {
    const n = Number(cell.value);
    return Number.isSafeInteger(n) ? n : cell.value;
  }
  if (cell.type === "float") return Number(cell.value);
  if (cell.type === "blob") return Buffer.from(cell.base64 || "", "base64");
  return cell.value ?? "";
}

function mapTursoResult(result) {
  const cols = (result?.cols || []).map((c) => c.name);
  const rows = (result?.rows || []).map((r) => {
    const obj = {};
    for (let i = 0; i < cols.length; i++) {
      obj[cols[i]] = decodeTursoCell(r[i]);
    }
    return obj;
  });
  return {
    rows,
    changes: result?.affected_row_count ?? 0,
    lastInsertRowid: result?.last_insert_rowid != null ? Number(result.last_insert_rowid) : 0
  };
}

function createTursoAdapter(rawUrl, authToken) {
  const baseUrl = normalizeTursoUrl(rawUrl);
  const endpoint = `${baseUrl}/v2/pipeline`;

  if (baseUrl.startsWith("https://") && !authToken) {
    throw new Error("TURSO_AUTH_TOKEN is required when connecting to a remote TURSO_DATABASE_URL.");
  }

  async function pipeline(requests) {
    const headers = { "Content-Type": "application/json" };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const resp = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ requests })
    });
    if (!resp.ok) {
      const body = await resp.text().catch(() => "");
      throw new Error(`Turso HTTP ${resp.status}: ${body || resp.statusText}`);
    }
    const data = await resp.json();
    if (!Array.isArray(data.results)) {
      throw new Error("Unexpected response from Turso pipeline API.");
    }
    for (const item of data.results) {
      if (item.type === "error") {
        throw new Error(item.error?.message || "Turso query error");
      }
    }
    return data.results;
  }

  async function executeSingle(sql, params = []) {
    const stmt = { sql };
    if (params.length > 0) stmt.args = params.map(encodeTursoArg);
    const results = await pipeline([
      { type: "execute", stmt },
      { type: "close" }
    ]);
    return mapTursoResult(results[0]?.response?.result);
  }

  async function batch(stmts, { transactional = false } = {}) {
    if (!stmts || stmts.length === 0) return [];
    const steps = [];
    if (transactional) {
      steps.push({ stmt: { sql: "BEGIN" } });
      stmts.forEach((s, idx) => {
        const stmt = { sql: s.sql };
        if (s.args && s.args.length > 0) stmt.args = s.args.map(encodeTursoArg);
        steps.push({
          condition: { type: "ok", step: idx },
          stmt
        });
      });
      const lastIdx = stmts.length;
      steps.push({
        condition: { type: "ok", step: lastIdx },
        stmt: { sql: "COMMIT" }
      });
      steps.push({
        condition: { type: "not", cond: { type: "ok", step: lastIdx } },
        stmt: { sql: "ROLLBACK" }
      });
    } else {
      for (const s of stmts) {
        const stmt = { sql: s.sql };
        if (s.args && s.args.length > 0) stmt.args = s.args.map(encodeTursoArg);
        steps.push({ stmt });
      }
    }

    const results = await pipeline([
      { type: "batch", batch: { steps } },
      { type: "close" }
    ]);
    const batchRes = results[0]?.response?.result;
    const stepErrors = batchRes?.step_errors || [];
    const firstErr = stepErrors.find((e) => e !== null && e !== undefined);
    if (firstErr) {
      throw new Error(firstErr.message || "Turso batch error");
    }
    return (batchRes?.step_results || []).map((r) => (r ? mapTursoResult(r) : null));
  }

  async function exec(sql) {
    const parts = splitSqlStatements(sql);
    if (parts.length === 0) return;
    if (parts.length === 1) {
      await executeSingle(parts[0]);
      return;
    }
    await batch(parts.map((p) => ({ sql: p })), { transactional: false });
  }

  function prepare(sql) {
    return {
      async get(...params) {
        const res = await executeSingle(sql, params);
        return res.rows[0];
      },
      async all(...params) {
        const res = await executeSingle(sql, params);
        return res.rows;
      },
      async run(...params) {
        const res = await executeSingle(sql, params);
        return { changes: res.changes, lastInsertRowid: res.lastInsertRowid };
      }
    };
  }

  return {
    exec,
    batch,
    prepare,
    checkpoint() {},
    close() {}
  };
}

// ---------- Local SQLite Fallback Adapter ----------
function createLocalAdapter(dbPath) {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require("node:sqlite"));
  } catch {
    DatabaseSync = require("better-sqlite3");
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA synchronous = NORMAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");

  return {
    async exec(sql) {
      db.exec(sql);
    },
    async batch(stmts, { transactional = false } = {}) {
      if (!stmts || stmts.length === 0) return [];
      const results = [];
      if (transactional) db.exec("BEGIN");
      try {
        for (const s of stmts) {
          const stmt = db.prepare(s.sql);
          const args = s.args || [];
          const info = stmt.run(...args);
          results.push({
            rows: [],
            changes: info?.changes ?? 0,
            lastInsertRowid: info?.lastInsertRowid != null ? Number(info.lastInsertRowid) : 0
          });
        }
        if (transactional) db.exec("COMMIT");
      } catch (err) {
        if (transactional) {
          try { db.exec("ROLLBACK"); } catch {}
        }
        throw err;
      }
      return results;
    },
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        async get(...params) {
          return stmt.get(...params);
        },
        async all(...params) {
          return stmt.all(...params);
        },
        async run(...params) {
          const info = stmt.run(...params);
          return {
            changes: info?.changes ?? 0,
            lastInsertRowid: info?.lastInsertRowid != null ? Number(info.lastInsertRowid) : 0
          };
        }
      };
    },
    checkpoint(mode = "PASSIVE") {
      const safeMode = mode === "TRUNCATE" || mode === "FULL" || mode === "RESTART" ? mode : "PASSIVE";
      try {
        db.exec(`PRAGMA wal_checkpoint(${safeMode});`);
      } catch {
        // non-fatal if another reader holds a snapshot
      }
    },
    close() {
      try {
        db.close();
      } catch {
        // ignore close errors during shutdown
      }
    }
  };
}

// ---------- Instantiate Databases ----------
let studentsDb, staffDb, adminDb, labDb;
let allDbs = [];

if (isCloudDb) {
  // Single shared Turso Cloud database for all 4 logical stores (no table name collisions)
  const sharedCloudDb = createTursoAdapter(TURSO_DATABASE_URL, TURSO_AUTH_TOKEN);
  studentsDb = sharedCloudDb;
  staffDb = sharedCloudDb;
  adminDb = sharedCloudDb;
  labDb = sharedCloudDb;
  allDbs = [sharedCloudDb];
} else {
  const DB_DIR = path.join(__dirname, "databases");
  fs.mkdirSync(DB_DIR, { recursive: true });
  const LAB_DB_PATH = process.env.LAB_DB_PATH || path.join(__dirname, "lab.db");

  studentsDb = createLocalAdapter(path.join(DB_DIR, "students.db"));
  staffDb = createLocalAdapter(path.join(DB_DIR, "staff.db"));
  adminDb = createLocalAdapter(path.join(DB_DIR, "admin.db"));
  labDb = createLocalAdapter(LAB_DB_PATH);
  allDbs = [studentsDb, staffDb, adminDb, labDb];
}

function getDbLabel(localName) {
  if (!isCloudDb) return localName;
  const map = {
    "students.db": "Turso Cloud (student_users)",
    "staff.db": "Turso Cloud (staff_users)",
    "admin.db": "Turso Cloud (admin_users)",
    "lab.db": "Turso Cloud"
  };
  return map[localName] || "Turso Cloud";
}

function checkpointDbs(mode = "PASSIVE") {
  if (isCloudDb) return;
  for (const d of allDbs) d.checkpoint(mode);
}

let dbClosed = false;
function checkpointAndClose() {
  if (dbClosed) return;
  dbClosed = true;
  if (isCloudDb) return;
  checkpointDbs("TRUNCATE");
  for (const d of allDbs) d.close();
}

// ---------- Schema Initialization & Seeding ----------
let initPromise = null;

async function initDatabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    // 1. Students table
    await studentsDb.exec(`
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

    // 2. Staff table
    await staffDb.exec(`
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

    // 3. Admin table
    await adminDb.exec(`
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

    // 4. Shared Lab tables
    await labDb.exec(`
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
    const exCols = (await labDb.prepare("PRAGMA table_info(exercises)").all()).map((c) => c.name);
    if (!exCols.includes("lab_id")) {
      await labDb.exec("ALTER TABLE exercises ADD COLUMN lab_id TEXT;");
    }
    if (!exCols.includes("sample_stdin")) {
      await labDb.exec("ALTER TABLE exercises ADD COLUMN sample_stdin TEXT NOT NULL DEFAULT '';");
    }

    // Seed default Staff & Admin accounts if empty
    const staffCount = (await staffDb.prepare("SELECT COUNT(*) AS c FROM staff_users").get()).c;
    if (staffCount === 0) {
      const { hash, salt } = hashPassword("staff123");
      await staffDb.batch([
        {
          sql: "INSERT INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          args: ["Dr. Meera Nair", "STAFF001", "meera@campusvlab.edu", "BSc CS I", "Sem 1", "Professor", hash, salt]
        },
        {
          sql: "INSERT INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          args: ["Prof. Arjun Rao", "STAFF002", "arjun@campusvlab.edu", "MSc CS I", "Sem 1", "Associate Professor", hash, salt]
        }
      ]);
    }

    const adminCount = (await adminDb.prepare("SELECT COUNT(*) AS c FROM admin_users").get()).c;
    if (adminCount === 0) {
      const { hash, salt } = hashPassword("admin123");
      await adminDb.prepare(
        "INSERT INTO admin_users (full_name, admin_id, email, class_name, semester, title, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run("Super Admin", "ADMIN001", "admin@campusvlab.edu", "MSc CS II", "Sem 4", "Super Administrator", hash, salt);
    }

    // Seed SQL Lab sample tables if empty
    const csCount = (await labDb.prepare("SELECT COUNT(*) AS c FROM college_students").get()).c;
    if (csCount === 0) {
      await labDb.batch([
        { sql: "INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", args: [1, "CS101", "Aarav Sharma", "BSc CS I", "Sem 1", 8.8, "Chennai"] },
        { sql: "INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", args: [2, "CS102", "Ananya Krishnan", "BSc CS II", "Sem 3", 9.3, "Madurai"] },
        { sql: "INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", args: [3, "CS103", "Karthik Reddy", "BSc CS III", "Sem 6", 8.1, "Coimbatore"] },
        { sql: "INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", args: [4, "CS104", "Priya Venkatesh", "BSc CS III", "Sem 6", 9.1, "Trichy"] },
        { sql: "INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", args: [5, "MS101", "Rohan Deshmukh", "MSc CS I", "Sem 1", 8.6, "Salem"] },
        { sql: "INSERT INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", args: [6, "MS102", "Sneha Patel", "MSc CS II", "Sem 4", 9.4, "Chennai"] },
        { sql: "INSERT INTO college_courses VALUES (?, ?, ?)", args: ["CS101", "C & HTML Programming", 4] },
        { sql: "INSERT INTO college_courses VALUES (?, ?, ?)", args: ["CS201", "Python Programming", 4] },
        { sql: "INSERT INTO college_courses VALUES (?, ?, ?)", args: ["CS301", "Java & Data Structures", 4] },
        { sql: "INSERT INTO college_courses VALUES (?, ?, ?)", args: ["CS601", "SQL & DBMS", 3] },
        { sql: "INSERT INTO college_courses VALUES (?, ?, ?)", args: ["MS401", "Microprocessor 8085", 4] },
        { sql: "INSERT INTO college_enrollments VALUES (?, ?, ?, ?)", args: [1, 1, "CS101", "A"] },
        { sql: "INSERT INTO college_enrollments VALUES (?, ?, ?, ?)", args: [2, 2, "CS301", "O"] },
        { sql: "INSERT INTO college_enrollments VALUES (?, ?, ?, ?)", args: [3, 3, "CS601", "A"] },
        { sql: "INSERT INTO college_enrollments VALUES (?, ?, ?, ?)", args: [4, 4, "CS601", "O"] },
        { sql: "INSERT INTO college_enrollments VALUES (?, ?, ?, ?)", args: [5, 6, "MS401", "O"] }
      ], { transactional: true });
    }

    // Re-sync 12 Individual Labs x 10 Programs = 120 Programs + 240 Quiz Questions
    const curLabIds = (await labDb.prepare("SELECT id FROM labs").all()).map((r) => r.id).sort().join(",");
    const targetLabIds = LABS.map((l) => l.id).sort().join(",");
    const needsReseed = curLabIds !== targetLabIds;
    const exCount = (await labDb.prepare("SELECT COUNT(*) AS c FROM exercises WHERE lab_id IS NOT NULL").get()).c;
    const qCount = (await labDb.prepare("SELECT COUNT(*) AS c FROM quiz_questions").get()).c;

    const stmts = [];
    if (needsReseed) {
      stmts.push({ sql: "DELETE FROM labs" });
      stmts.push({ sql: "DELETE FROM exercises" });
    }
    for (const lab of LABS) {
      stmts.push({
        sql: `INSERT INTO labs (id, degree, semester, title, short_title, mode, default_lang, color, description)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                degree=excluded.degree, semester=excluded.semester, title=excluded.title,
                short_title=excluded.short_title, mode=excluded.mode, default_lang=excluded.default_lang,
                color=excluded.color, description=excluded.description`,
        args: [lab.id, lab.degree, lab.semester, lab.title, lab.shortTitle, lab.mode, lab.defaultLang, lab.color, lab.description]
      });
      if (needsReseed || exCount === 0) {
        for (const p of lab.programs) {
          stmts.push({
            sql: `INSERT INTO exercises (lab_id, language, title, difficulty, description, filename, starter_code, sample_stdin)
                  VALUES (?, ?, ?, 'Basic', ?, ?, ?, ?)`,
            args: [lab.id, p.language, p.title, lab.description, p.filename, p.code, p.stdin || ""]
          });
        }
      }
    }
    if (qCount < LABS.length * 20 || needsReseed) {
      stmts.push({ sql: "DELETE FROM quiz_questions" });
      for (const lab of LABS) {
        const qs = QUIZZES[lab.id] || [];
        qs.forEach((item, idx) => {
          stmts.push({
            sql: `INSERT INTO quiz_questions (lab_id, q_num, question, options_json, answer_index, explanation)
                  VALUES (?, ?, ?, ?, ?, ?)`,
            args: [lab.id, idx + 1, item[0], JSON.stringify(item[1]), item[2], item[3]]
          });
        });
      }
    }

    if (stmts.length > 0 && (needsReseed || exCount === 0 || qCount < LABS.length * 20)) {
      await labDb.batch(stmts, { transactional: true });
    }

    checkpointDbs("TRUNCATE");
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

async function logAction(role, actorName, actorId, action, details = "") {
  try {
    await labDb.prepare("INSERT INTO audit_logs (role, actor_name, actor_id, action, details) VALUES (?, ?, ?, ?, ?)").run(
      role || "system",
      actorName || "System",
      actorId || "-",
      action,
      details
    );
  } catch {
    // non-fatal
  }
}

module.exports = {
  studentsDb,
  staffDb,
  adminDb,
  labDb,
  isCloudDb,
  dbMode,
  getDbLabel,
  initDatabase,
  hashPassword,
  verifyPassword,
  logAction,
  checkpointDbs,
  checkpointAndClose
};
