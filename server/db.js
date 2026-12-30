// server/db.js
// Unified MySQL Database Layer (mysql2/promise) for SAASC Virtual Lab
// Uses ONE MySQL database ("virtuallab") with SEPARATE tables for:
//   - student_users      (Students portal)
//   - staff_users        (Staff / Faculty portal)
//   - admin_users        (Admin portal)
//   - labs, exercises, test_cases, student_files, submissions,
//     quiz_questions, quiz_submissions, audit_logs, sessions
//   - college_students, college_courses, college_enrollments (SQL Lab sandbox)

const crypto = require("crypto");
const mysql = require("mysql2/promise");
const { LABS } = require("./curriculum");
const QUIZZES = { ...require("./quizzes_a"), ...require("./quizzes_b") };

const DB_HOST = process.env.DB_HOST || "127.0.0.1";
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD ?? "karthi191104";
const DB_NAME = process.env.DB_NAME || "virtuallab";
const DB_SSL = String(process.env.DB_SSL || "false").toLowerCase() === "true";

// Cloud MySQL providers (TiDB Cloud, Aiven, etc.) require TLS/SSL connections.
const SSL_CONFIG = DB_SSL ? { minVersion: "TLSv1.2", rejectUnauthorized: false } : undefined;

let pool = null;

function getPool() {
  if (!pool) {
    throw new Error("MySQL database pool is not initialized yet. Call initDb() first.");
  }
  return pool;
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

async function waitForMySQL(maxAttempts = 30, delayMs = 2000) {
  let lastErr;
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      const connOpts = {
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASSWORD,
        ...(SSL_CONFIG ? { ssl: SSL_CONFIG } : {})
      };
      const conn = await mysql.createConnection(connOpts);
      try {
        await conn.query(
          `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
      } catch (dbErr) {
        // Some managed cloud MySQL tiers pre-create DB_NAME and restrict CREATE DATABASE.
        if (dbErr.code !== "ER_DBACCESS_DENIED_ERROR" && dbErr.code !== "ER_SPECIFIC_ACCESS_DENIED_ERROR") {
          throw dbErr;
        }
      }
      await conn.end();
      return;
    } catch (err) {
      lastErr = err;
      console.log(`[MySQL] Waiting for ${DB_HOST}:${DB_PORT} (${i}/${maxAttempts})... ${err.code || err.message}`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

async function createTables(p) {
  // 1. Students table (individual table inside virtuallab)
  await p.query(`
    CREATE TABLE IF NOT EXISTS student_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(150) NOT NULL,
      roll_no VARCHAR(60) NOT NULL,
      email VARCHAR(190) NOT NULL,
      class_name VARCHAR(50) NOT NULL,
      semester VARCHAR(20) NOT NULL,
      password_hash VARCHAR(128) NOT NULL,
      password_salt VARCHAR(64) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at DATETIME NULL,
      UNIQUE KEY uq_student_roll (roll_no),
      UNIQUE KEY uq_student_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // 2. Staff / Faculty table (individual table inside virtuallab)
  await p.query(`
    CREATE TABLE IF NOT EXISTS staff_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(150) NOT NULL,
      staff_id VARCHAR(60) NOT NULL,
      email VARCHAR(190) NOT NULL,
      class_name VARCHAR(50) NOT NULL,
      semester VARCHAR(20) NOT NULL,
      designation VARCHAR(100) NOT NULL DEFAULT 'Assistant Professor',
      password_hash VARCHAR(128) NOT NULL,
      password_salt VARCHAR(64) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at DATETIME NULL,
      UNIQUE KEY uq_staff_id (staff_id),
      UNIQUE KEY uq_staff_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // 3. Admin table (individual table inside virtuallab)
  await p.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(150) NOT NULL,
      admin_id VARCHAR(60) NOT NULL,
      email VARCHAR(190) NOT NULL,
      class_name VARCHAR(50) NOT NULL DEFAULT 'MSc CS II',
      semester VARCHAR(20) NOT NULL DEFAULT 'Sem 4',
      title VARCHAR(100) NOT NULL DEFAULT 'Super Administrator',
      password_hash VARCHAR(128) NOT NULL,
      password_salt VARCHAR(64) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at DATETIME NULL,
      UNIQUE KEY uq_admin_id (admin_id),
      UNIQUE KEY uq_admin_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // 4. Shared platform tables
  await p.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token VARCHAR(128) PRIMARY KEY,
      role VARCHAR(20) NOT NULL,
      user_id INT NOT NULL,
      user_json LONGTEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS labs (
      id VARCHAR(40) PRIMARY KEY,
      degree VARCHAR(40) NOT NULL,
      semester VARCHAR(20) NOT NULL,
      title VARCHAR(150) NOT NULL,
      short_title VARCHAR(80) NOT NULL,
      mode VARCHAR(30) NOT NULL,
      default_lang VARCHAR(30) NOT NULL,
      color VARCHAR(30) NOT NULL,
      description TEXT NOT NULL,
      sort_order INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS exercises (
      id INT AUTO_INCREMENT PRIMARY KEY,
      lab_id VARCHAR(40) NULL,
      language VARCHAR(30) NOT NULL,
      title VARCHAR(200) NOT NULL,
      difficulty VARCHAR(30) NOT NULL DEFAULT 'Basic',
      description TEXT NOT NULL,
      filename VARCHAR(120) NOT NULL,
      starter_code LONGTEXT NOT NULL,
      sample_stdin TEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_exercises_lab (lab_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS student_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      lab_id VARCHAR(40) NOT NULL,
      filename VARCHAR(120) NOT NULL,
      language VARCHAR(30) NOT NULL,
      code LONGTEXT NOT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_student_lab_file (student_id, lab_id, filename)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      student_name VARCHAR(150) NOT NULL,
      roll_no VARCHAR(60) NOT NULL,
      class_name VARCHAR(50) NOT NULL,
      semester VARCHAR(20) NOT NULL,
      lab_id VARCHAR(40) NOT NULL,
      lab_title VARCHAR(150) NOT NULL,
      filename VARCHAR(120) NOT NULL,
      language VARCHAR(30) NOT NULL,
      code LONGTEXT NOT NULL,
      output_text LONGTEXT NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'Submitted',
      mark DOUBLE NULL,
      max_mark DOUBLE NOT NULL DEFAULT 100,
      remarks VARCHAR(350) NOT NULL DEFAULT '',
      graded_by VARCHAR(150) NULL,
      submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      graded_at DATETIME NULL,
      INDEX idx_submissions_student (student_id),
      INDEX idx_submissions_filter (class_name, semester, lab_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      role VARCHAR(30) NOT NULL,
      actor_name VARCHAR(150) NOT NULL,
      actor_id VARCHAR(60) NOT NULL,
      action VARCHAR(60) NOT NULL,
      details TEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS quiz_questions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      lab_id VARCHAR(40) NOT NULL,
      q_num INT NOT NULL,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      answer_index INT NOT NULL,
      explanation TEXT NOT NULL,
      UNIQUE KEY uq_quiz_lab_num (lab_id, q_num)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS quiz_submissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      student_name VARCHAR(150) NOT NULL,
      roll_no VARCHAR(60) NOT NULL,
      class_name VARCHAR(50) NOT NULL,
      semester VARCHAR(20) NOT NULL,
      lab_id VARCHAR(40) NOT NULL,
      lab_title VARCHAR(150) NOT NULL,
      score INT NOT NULL,
      total INT NOT NULL,
      percent DOUBLE NOT NULL,
      submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_quiz_student (student_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Sample college tables for interactive SQL Lab
  await p.query(`
    CREATE TABLE IF NOT EXISTS college_students (
      id INT PRIMARY KEY,
      roll_no VARCHAR(30),
      name VARCHAR(120),
      class_name VARCHAR(40),
      semester VARCHAR(20),
      cgpa DOUBLE,
      city VARCHAR(80)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS college_courses (
      id VARCHAR(20) PRIMARY KEY,
      title VARCHAR(120),
      credits INT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS college_enrollments (
      id INT PRIMARY KEY,
      student_id INT,
      course_id VARCHAR(20),
      grade VARCHAR(10)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function seedDefaults(p) {
  // Default Student account (only if table is empty)
  const [[stCnt]] = await p.query("SELECT COUNT(*) AS c FROM student_users");
  if (stCnt.c === 0) {
    const { hash, salt } = hashPassword("student123");
    await p.query(
      "INSERT IGNORE INTO student_users (full_name, roll_no, email, class_name, semester, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ["Aarav Kumar", "STUDENT001", "student@campusvlab.edu", "BSc CS I", "Sem 1", hash, salt]
    );
  }

  // Default Staff account (only 1 default account if table is empty)
  const [[sfCnt]] = await p.query("SELECT COUNT(*) AS c FROM staff_users");
  if (sfCnt.c === 0) {
    const { hash, salt } = hashPassword("staff123");
    await p.query(
      "INSERT IGNORE INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ["Dr. Meera Nair", "STAFF001", "meera@campusvlab.edu", "BSc CS I", "Sem 1", "Professor", hash, salt]
    );
  }

  // Default Admin account (only if table is empty)
  const [[adCnt]] = await p.query("SELECT COUNT(*) AS c FROM admin_users");
  if (adCnt.c === 0) {
    const { hash, salt } = hashPassword("admin123");
    await p.query(
      "INSERT IGNORE INTO admin_users (full_name, admin_id, email, class_name, semester, title, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ["Super Admin", "ADMIN001", "admin@campusvlab.edu", "MSc CS II", "Sem 4", "Super Administrator", hash, salt]
    );
  }

  // Sample SQL Lab tables
  const [[csCnt]] = await p.query("SELECT COUNT(*) AS c FROM college_students");
  if (csCnt.c === 0) {
    const sampleStudents = [
      [1, "CS101", "Aarav Sharma", "BSc CS I", "Sem 1", 8.8, "Chennai"],
      [2, "CS102", "Ananya Krishnan", "BSc CS II", "Sem 3", 9.3, "Madurai"],
      [3, "CS103", "Karthik Reddy", "BSc CS III", "Sem 6", 8.1, "Coimbatore"],
      [4, "CS104", "Priya Venkatesh", "BSc CS III", "Sem 6", 9.1, "Trichy"],
      [5, "MS101", "Rohan Deshmukh", "MSc CS I", "Sem 1", 8.6, "Salem"],
      [6, "MS102", "Sneha Patel", "MSc CS II", "Sem 4", 9.4, "Chennai"]
    ];
    for (const r of sampleStudents) {
      await p.query("INSERT IGNORE INTO college_students VALUES (?, ?, ?, ?, ?, ?, ?)", r);
    }

    const sampleCourses = [
      ["CS101", "C & HTML Programming", 4],
      ["CS201", "Python Programming", 4],
      ["CS301", "Java & Data Structures", 4],
      ["CS601", "SQL & DBMS", 3],
      ["MS401", "Microprocessor 8085", 4]
    ];
    for (const r of sampleCourses) {
      await p.query("INSERT IGNORE INTO college_courses VALUES (?, ?, ?)", r);
    }

    const sampleEnroll = [
      [1, 1, "CS101", "A"],
      [2, 2, "CS301", "O"],
      [3, 3, "CS601", "A"],
      [4, 4, "CS601", "O"],
      [5, 6, "MS401", "O"]
    ];
    for (const r of sampleEnroll) {
      await p.query("INSERT IGNORE INTO college_enrollments VALUES (?, ?, ?, ?)", r);
    }
  }

  // Sync 12 Labs x 10 Basic Programs = 120 Programs
  const [curLabs] = await p.query("SELECT id FROM labs");
  const curLabIds = curLabs.map((r) => r.id).sort().join(",");
  const targetLabIds = LABS.map((l) => l.id).sort().join(",");
  const needsReseed = curLabIds !== targetLabIds;

  if (needsReseed) {
    await p.query("DELETE FROM labs");
    await p.query("DELETE FROM exercises");
  }

  const [[exCnt]] = await p.query("SELECT COUNT(*) AS c FROM exercises WHERE lab_id IS NOT NULL");
  for (let idx = 0; idx < LABS.length; idx++) {
    const lab = LABS[idx];
    await p.query(
      `INSERT INTO labs (id, degree, semester, title, short_title, mode, default_lang, color, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         degree=VALUES(degree), semester=VALUES(semester), title=VALUES(title),
         short_title=VALUES(short_title), mode=VALUES(mode), default_lang=VALUES(default_lang),
         color=VALUES(color), description=VALUES(description), sort_order=VALUES(sort_order)`,
      [lab.id, lab.degree, lab.semester, lab.title, lab.shortTitle, lab.mode, lab.defaultLang, lab.color, lab.description, idx + 1]
    );
    if (needsReseed || exCnt.c === 0) {
      for (const prog of lab.programs) {
        await p.query(
          `INSERT INTO exercises (lab_id, language, title, difficulty, description, filename, starter_code, sample_stdin)
           VALUES (?, ?, ?, 'Basic', ?, ?, ?, ?)`,
          [lab.id, prog.language, prog.title, lab.description, prog.filename, prog.code, prog.stdin || ""]
        );
      }
    }
  }

  // Sync 20 Quiz Questions per Lab = 240 MCQs
  const [[qCnt]] = await p.query("SELECT COUNT(*) AS c FROM quiz_questions");
  if (qCnt.c < LABS.length * 20 || needsReseed) {
    await p.query("DELETE FROM quiz_questions");
    for (const lab of LABS) {
      const qs = QUIZZES[lab.id] || [];
      for (let i = 0; i < qs.length; i++) {
        const item = qs[i];
        await p.query(
          `INSERT INTO quiz_questions (lab_id, q_num, question, options_json, answer_index, explanation)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [lab.id, i + 1, item[0], JSON.stringify(item[1]), item[2], item[3]]
        );
      }
    }
  }
}

async function initDb() {
  await waitForMySQL();
  pool = mysql.createPool({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    ...(SSL_CONFIG ? { ssl: SSL_CONFIG } : {}),
    waitForConnections: true,
    connectionLimit: 10,
    timezone: "Z",
    dateStrings: true
  });
  await createTables(pool);
  await seedDefaults(pool);
  console.log(`[MySQL] Connected & ready -> ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME}${DB_SSL ? " (SSL)" : ""}`);
  return pool;
}

async function logAction(role, actorName, actorId, action, details = "") {
  try {
    await getPool().query(
      "INSERT INTO audit_logs (role, actor_name, actor_id, action, details) VALUES (?, ?, ?, ?, ?)",
      [role || "system", actorName || "System", actorId || "-", action, details]
    );
  } catch {
    // non-fatal
  }
}

async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  DB_NAME,
  DB_HOST,
  DB_PORT,
  DB_USER,
  initDb,
  getPool,
  closeDb,
  hashPassword,
  verifyPassword,
  logAction
};
