// server/server.js
// Full-Stack Express Backend for SAASC Virtual Lab (MySQL "virtuallab" database)
// Separate tables inside ONE MySQL database:
//   - virtuallab.student_users  (Students)
//   - virtuallab.staff_users    (Staff / Faculty)
//   - virtuallab.admin_users    (Admins)
//   - labs, exercises, student_files, submissions, quiz_questions, quiz_submissions, audit_logs, sessions

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const {
  DB_NAME,
  DB_HOST,
  DB_PORT,
  initDb,
  getPool,
  closeDb,
  hashPassword,
  verifyPassword,
  logAction
} = require("./db");
const { CLASSES } = require("./curriculum");
const { FAQ_CATEGORIES, FAQS, getSuggestedQuestions, answerFaqQuestion } = require("./faq");
const {
  runCode,
  startInteractiveRun,
  pollInteractiveSession,
  sendInteractiveInput,
  killInteractiveSession,
  WANDBOX_URL
} = require("./exec");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// ---------- Auth Helpers ----------
async function createSession(role, userObj) {
  const token = crypto.randomBytes(32).toString("hex");
  await getPool().query(
    "INSERT INTO sessions (token, role, user_id, user_json) VALUES (?, ?, ?, ?)",
    [token, role, userObj.id, JSON.stringify(userObj)]
  );
  return token;
}

async function authMiddleware(req, res, next) {
  try {
    const hdr = req.headers.authorization || "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7).trim() : "";
    if (!token) return res.status(401).json({ error: "Please log in first." });
    const [rows] = await getPool().query(
      "SELECT role, user_id, user_json FROM sessions WHERE token = ? LIMIT 1",
      [token]
    );
    if (!rows.length) return res.status(401).json({ error: "Session expired. Please log in again." });
    req.user = JSON.parse(rows[0].user_json);
    req.token = token;
    next();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied. Required role: ${roles.join(", ")}.` });
    }
    next();
  };
}

function sanitize(row, role, idField, tableLabel) {
  return {
    id: row.id,
    role,
    name: row.full_name,
    identifier: row[idField],
    email: row.email,
    className: row.class_name,
    semester: row.semester,
    extra: row.designation || row.title || "",
    dbFile: `${DB_NAME}.${tableLabel}`,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at
  };
}

// ---------- Public Meta ----------
app.get("/api/health", async (req, res) => {
  try {
    const p = getPool();
    const [[st]] = await p.query("SELECT COUNT(*) AS c FROM student_users");
    const [[sf]] = await p.query("SELECT COUNT(*) AS c FROM staff_users");
    const [[ad]] = await p.query("SELECT COUNT(*) AS c FROM admin_users");
    const [[lb]] = await p.query("SELECT COUNT(*) AS c FROM labs");
    const [[ex]] = await p.query("SELECT COUNT(*) AS c FROM exercises");
    const [[qz]] = await p.query("SELECT COUNT(*) AS c FROM quiz_questions");
    res.json({
      status: "ok",
      database: { engine: "MySQL", host: DB_HOST, port: DB_PORT, name: DB_NAME },
      apiEngine: WANDBOX_URL,
      counts: {
        students: st.c,
        staff: sf.c,
        admins: ad.c,
        labs: lb.c,
        programs: ex.c,
        quizzes: qz.c
      }
    });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.get("/api/meta", async (req, res) => {
  try {
    const [labs] = await getPool().query("SELECT * FROM labs ORDER BY sort_order ASC, id ASC");
    res.json({ classes: CLASSES, labs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- AI-Powered FAQ Chatbot Endpoints ----------
app.get("/api/faq", (req, res) => {
  const category = req.query.category || "all";
  const suggested = getSuggestedQuestions(category, 6);
  const items = category === "all" ? FAQS : FAQS.filter((f) => f.category === category);
  res.json({
    categories: FAQ_CATEGORIES,
    suggested,
    faqs: items.map(({ id, category: cat, question, answer }) => ({ id, category: cat, question, answer }))
  });
});

app.post("/api/faq/ask", (req, res) => {
  const { question } = req.body || {};
  res.json(answerFaqQuestion(question));
});

// ---------- Separate REGISTER Endpoints (MySQL tables: student_users / staff_users / admin_users) ----------
app.post("/api/auth/:role/register", async (req, res) => {
  const role = req.params.role;
  const { name, identifier, email, className, semester, password, extra } = req.body || {};

  if (!["student", "staff", "admin"].includes(role)) {
    return res.status(400).json({ error: "Invalid portal role." });
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanId = String(identifier || "").trim().toUpperCase();
  const cleanName = String(name || "").trim();
  const rawPassword = typeof password === "string" ? password : "";
  if (!cleanName || !cleanId || !cleanEmail || !cleanEmail.includes("@") || rawPassword.length < 6) {
    return res.status(400).json({ error: "Fill all fields with a valid email. Password must be at least 6 characters." });
  }
  const cleanClass = CLASSES.some((c) => c.name === className) ? className : "BSc CS I";
  const validSems = CLASSES.find((c) => c.name === cleanClass)?.semesters || ["Sem 1"];
  const cleanSem = validSems.includes(semester) ? semester : validSems[0];
  const { hash, salt } = hashPassword(rawPassword);

  try {
    const p = getPool();
    let userObj;
    if (role === "student") {
      const [info] = await p.query(
        "INSERT INTO student_users (full_name, roll_no, email, class_name, semester, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [cleanName, cleanId, cleanEmail, cleanClass, cleanSem, hash, salt]
      );
      const [[row]] = await p.query("SELECT * FROM student_users WHERE id = ?", [info.insertId]);
      userObj = sanitize(row, "student", "roll_no", "student_users");
    } else if (role === "staff") {
      const [info] = await p.query(
        "INSERT INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [cleanName, cleanId, cleanEmail, cleanClass, cleanSem, extra || "Assistant Professor", hash, salt]
      );
      const [[row]] = await p.query("SELECT * FROM staff_users WHERE id = ?", [info.insertId]);
      userObj = sanitize(row, "staff", "staff_id", "staff_users");
    } else {
      const [info] = await p.query(
        "INSERT INTO admin_users (full_name, admin_id, email, class_name, semester, title, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [cleanName, cleanId, cleanEmail, cleanClass, cleanSem, extra || "Administrator", hash, salt]
      );
      const [[row]] = await p.query("SELECT * FROM admin_users WHERE id = ?", [info.insertId]);
      userObj = sanitize(row, "admin", "admin_id", "admin_users");
    }
    const token = await createSession(role, userObj);
    await logAction(role, userObj.name, userObj.identifier, "REGISTER", `Registered into ${userObj.dbFile} (${cleanClass} · ${cleanSem})`);
    return res.status(201).json({ token, user: userObj });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY" || String(err.message).includes("Duplicate entry")) {
      return res.status(409).json({ error: "Email or ID is already registered in this MySQL table." });
    }
    return res.status(500).json({ error: err.message });
  }
});

// ---------- Separate LOGIN Endpoints (Student / Staff / Admin) ----------
app.post("/api/auth/:role/login", async (req, res) => {
  try {
    const role = req.params.role;
    const { identifier, password } = req.body || {};
    if (!["student", "staff", "admin"].includes(role)) {
      return res.status(400).json({ error: "Invalid portal role." });
    }
    if (!identifier || !password) {
      return res.status(400).json({ error: "Enter your Email / ID and Password." });
    }
    const q = String(identifier).trim();
    const p = getPool();
    let row, userObj;

    if (role === "student") {
      const [rows] = await p.query("SELECT * FROM student_users WHERE LOWER(email)=LOWER(?) OR LOWER(roll_no)=LOWER(?) LIMIT 1", [q, q]);
      row = rows[0];
      if (!row) return res.status(401).json({ error: `Student account not found in ${DB_NAME}.student_users. Please register first.` });
      if (!verifyPassword(password, row.password_hash, row.password_salt)) return res.status(401).json({ error: "Incorrect password." });
      await p.query("UPDATE student_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
      const [[updated]] = await p.query("SELECT * FROM student_users WHERE id = ?", [row.id]);
      userObj = sanitize(updated, "student", "roll_no", "student_users");
    } else if (role === "staff") {
      const [rows] = await p.query("SELECT * FROM staff_users WHERE LOWER(email)=LOWER(?) OR LOWER(staff_id)=LOWER(?) LIMIT 1", [q, q]);
      row = rows[0];
      if (!row) return res.status(401).json({ error: `Staff account not found in ${DB_NAME}.staff_users. Please register first.` });
      if (!verifyPassword(password, row.password_hash, row.password_salt)) return res.status(401).json({ error: "Incorrect password." });
      await p.query("UPDATE staff_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
      const [[updated]] = await p.query("SELECT * FROM staff_users WHERE id = ?", [row.id]);
      userObj = sanitize(updated, "staff", "staff_id", "staff_users");
    } else {
      const [rows] = await p.query("SELECT * FROM admin_users WHERE LOWER(email)=LOWER(?) OR LOWER(admin_id)=LOWER(?) LIMIT 1", [q, q]);
      row = rows[0];
      if (!row) return res.status(401).json({ error: `Admin account not found in ${DB_NAME}.admin_users. Please register first.` });
      if (!verifyPassword(password, row.password_hash, row.password_salt)) return res.status(401).json({ error: "Incorrect password." });
      await p.query("UPDATE admin_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
      const [[updated]] = await p.query("SELECT * FROM admin_users WHERE id = ?", [row.id]);
      userObj = sanitize(updated, "admin", "admin_id", "admin_users");
    }

    const token = await createSession(role, userObj);
    await logAction(role, userObj.name, userObj.identifier, "LOGIN", `Logged in via ${role} portal`);
    return res.json({ token, user: userObj });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

app.post("/api/auth/logout", authMiddleware, async (req, res) => {
  try {
    await getPool().query("DELETE FROM sessions WHERE token = ?", [req.token]);
    await logAction(req.user.role, req.user.name, req.user.identifier, "LOGOUT", "Signed out");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Labs & 10 Basic Programs per Lab ----------
app.get("/api/labs", async (req, res) => {
  try {
    const { degree, semester } = req.query;
    const p = getPool();
    let rows;
    if (degree && semester) {
      [rows] = await p.query("SELECT * FROM labs WHERE degree = ? AND semester = ? ORDER BY sort_order ASC, id ASC", [degree, semester]);
    } else if (degree) {
      [rows] = await p.query("SELECT * FROM labs WHERE degree = ? ORDER BY sort_order ASC, id ASC", [degree]);
    } else {
      [rows] = await p.query("SELECT * FROM labs ORDER BY sort_order ASC, id ASC");
    }
    res.json({ labs: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/labs/:labId/programs", authMiddleware, async (req, res) => {
  try {
    const p = getPool();
    const [[lab]] = await p.query("SELECT * FROM labs WHERE id = ?", [req.params.labId]);
    if (!lab) return res.status(404).json({ error: "Lab not found." });
    const [programs] = await p.query("SELECT * FROM exercises WHERE lab_id = ? ORDER BY id ASC", [lab.id]);
    const [customFiles] = await p.query(
      "SELECT id, filename, language, code, updated_at FROM student_files WHERE student_id = ? AND lab_id = ? ORDER BY filename ASC",
      [req.user.id, lab.id]
    );
    res.json({ lab, programs, customFiles });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Code Execution (Batch + Interactive Terminal) ----------
app.post("/api/run", authMiddleware, async (req, res) => {
  const { language, code, stdin = "", filename } = req.body || {};
  if (!language || typeof code !== "string") {
    return res.status(400).json({ error: "Both 'language' and 'code' are required." });
  }
  const result = await runCode({ language, code, stdin, filename });
  res.json(result);
});

app.post("/api/run/start", authMiddleware, async (req, res) => {
  const { language, code, stdin = "" } = req.body || {};
  if (!language || typeof code !== "string") {
    return res.status(400).json({ error: "Both 'language' and 'code' are required." });
  }
  const result = await startInteractiveRun({ userId: req.user.id, language, code, stdin });
  res.json(result);
});

app.get("/api/run/poll/:sessionId", authMiddleware, (req, res) => {
  const outCursor = parseInt(req.query.out || "0", 10) || 0;
  const errCursor = parseInt(req.query.err || "0", 10) || 0;
  const data = pollInteractiveSession(req.user.id, req.params.sessionId, outCursor, errCursor);
  res.json(data);
});

app.post("/api/run/input/:sessionId", authMiddleware, (req, res) => {
  const { text = "", eof = false } = req.body || {};
  const data = sendInteractiveInput(req.user.id, req.params.sessionId, String(text), Boolean(eof));
  res.json(data);
});

app.post("/api/run/kill/:sessionId", authMiddleware, (req, res) => {
  res.json(killInteractiveSession(req.user.id, req.params.sessionId));
});

// ---------- Student Custom Files ----------
app.post("/api/student/files", authMiddleware, async (req, res) => {
  try {
    const { labId, filename, language, code = "" } = req.body || {};
    if (!labId || !filename || !language) {
      return res.status(400).json({ error: "labId, filename, and language are required." });
    }
    const safeName = String(filename).trim().replace(/[^A-Za-z0-9._-]/g, "_");
    const p = getPool();
    await p.query(
      `INSERT INTO student_files (student_id, lab_id, filename, language, code, updated_at)
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
         language = VALUES(language), code = VALUES(code), updated_at = UTC_TIMESTAMP()`,
      [req.user.id, labId, safeName, language, code]
    );

    await logAction(req.user.role, req.user.name, req.user.identifier, "FILE_SAVE", `${labId}/${safeName}`);
    const [customFiles] = await p.query(
      "SELECT id, filename, language, code, updated_at FROM student_files WHERE student_id = ? AND lab_id = ? ORDER BY filename ASC",
      [req.user.id, labId]
    );
    res.json({ message: `Saved ${safeName}`, filename: safeName, customFiles });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/student/files/:id", authMiddleware, async (req, res) => {
  try {
    await getPool().query("DELETE FROM student_files WHERE id = ? AND student_id = ?", [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Student Submissions ----------
app.post("/api/student/submissions", authMiddleware, requireRole("student"), async (req, res) => {
  try {
    const { labId, filename, language, code, outputText = "" } = req.body || {};
    const p = getPool();
    const [[lab]] = await p.query("SELECT * FROM labs WHERE id = ?", [labId]);
    if (!lab || !filename || typeof code !== "string") {
      return res.status(400).json({ error: "Valid lab, filename, and code are required." });
    }
    const [info] = await p.query(
      `INSERT INTO submissions (student_id, student_name, roll_no, class_name, semester, lab_id, lab_title, filename, language, code, output_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id, req.user.name, req.user.identifier, req.user.className, req.user.semester,
        lab.id, lab.title, filename, language || lab.default_lang, code, String(outputText).slice(0, 10000)
      ]
    );
    await logAction("student", req.user.name, req.user.identifier, "SUBMIT_RECORD", `${lab.title} · ${filename}`);
    res.status(201).json({ message: "Lab record submitted to Staff!", id: info.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/student/submissions", authMiddleware, requireRole("student"), async (req, res) => {
  try {
    const [rows] = await getPool().query("SELECT * FROM submissions WHERE student_id = ? ORDER BY id DESC", [req.user.id]);
    res.json({ submissions: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Staff Portal (View Records & Give Marks) ----------
app.get("/api/staff/submissions", authMiddleware, requireRole("staff", "admin"), async (req, res) => {
  try {
    const { className, semester, labId } = req.query;
    const clauses = [];
    const params = [];
    if (className && className !== "All") { clauses.push("class_name = ?"); params.push(className); }
    if (semester && semester !== "All") { clauses.push("semester = ?"); params.push(semester); }
    if (labId && labId !== "All") { clauses.push("lab_id = ?"); params.push(labId); }
    const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
    const [rows] = await getPool().query(`SELECT * FROM submissions ${where} ORDER BY id DESC`, params);
    res.json({ submissions: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/staff/submissions/:id/grade", authMiddleware, requireRole("staff", "admin"), async (req, res) => {
  try {
    const { mark, maxMark = 100, remarks = "", status = "Graded" } = req.body || {};
    const numMark = Number(mark);
    const numMax = Math.max(1, Number(maxMark) || 100);
    if (Number.isNaN(numMark) || numMark < 0 || numMark > numMax) {
      return res.status(400).json({ error: `Mark must be between 0 and ${numMax}.` });
    }
    const p = getPool();
    const [[sub]] = await p.query("SELECT * FROM submissions WHERE id = ?", [req.params.id]);
    if (!sub) return res.status(404).json({ error: "Submission not found." });

    await p.query(
      `UPDATE submissions SET mark = ?, max_mark = ?, remarks = ?, status = ?, graded_by = ?, graded_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [numMark, numMax, String(remarks).slice(0, 300), status, req.user.name, sub.id]
    );
    await logAction(req.user.role, req.user.name, req.user.identifier, "GRADE_RECORD", `Gave ${numMark}/${numMax} to ${sub.roll_no} (${sub.lab_title})`);
    res.json({ message: `Saved mark ${numMark}/${numMax} for ${sub.student_name}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- 20-Question Quiz per Lab ----------
app.get("/api/labs/:labId/quiz", authMiddleware, async (req, res) => {
  try {
    const p = getPool();
    const [[lab]] = await p.query("SELECT id, title FROM labs WHERE id = ?", [req.params.labId]);
    if (!lab) return res.status(404).json({ error: "Lab not found." });
    const [rows] = await p.query("SELECT id, q_num, question, options_json FROM quiz_questions WHERE lab_id = ? ORDER BY q_num ASC", [lab.id]);
    const questions = rows.map((r) => ({
      id: r.id,
      qNum: r.q_num,
      question: r.question,
      options: JSON.parse(r.options_json)
    }));
    let latest = null;
    if (req.user.role === "student") {
      const [lr] = await p.query(
        "SELECT score, total, percent, submitted_at FROM quiz_submissions WHERE student_id = ? AND lab_id = ? ORDER BY id DESC LIMIT 1",
        [req.user.id, lab.id]
      );
      latest = lr[0] || null;
    }
    res.json({ lab, questions, latest });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/student/quiz/submit", authMiddleware, async (req, res) => {
  try {
    const { labId, answers } = req.body || {};
    const p = getPool();
    const [[lab]] = await p.query("SELECT id, title FROM labs WHERE id = ?", [labId]);
    if (!lab || !answers || typeof answers !== "object") {
      return res.status(400).json({ error: "Valid labId and answers map are required." });
    }
    const [rows] = await p.query("SELECT * FROM quiz_questions WHERE lab_id = ? ORDER BY q_num ASC", [lab.id]);
    let score = 0;
    const review = rows.map((r) => {
      const picked = Number(answers[r.id]);
      const correct = picked === r.answer_index;
      if (correct) score++;
      return {
        id: r.id,
        qNum: r.q_num,
        picked: Number.isNaN(picked) ? -1 : picked,
        answerIndex: r.answer_index,
        correct,
        explanation: r.explanation
      };
    });
    const total = rows.length || 1;
    const percent = Math.round((score / total) * 100);

    if (req.user.role === "student") {
      await p.query(
        `INSERT INTO quiz_submissions (student_id, student_name, roll_no, class_name, semester, lab_id, lab_title, score, total, percent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id, req.user.name, req.user.identifier, req.user.className, req.user.semester, lab.id, lab.title, score, total, percent]
      );
      await logAction("student", req.user.name, req.user.identifier, "SUBMIT_QUIZ", `${lab.title}: ${score}/${total} (${percent}%)`);
    }
    res.json({ score, total, percent, review });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/student/quizzes", authMiddleware, requireRole("student"), async (req, res) => {
  try {
    const [rows] = await getPool().query("SELECT * FROM quiz_submissions WHERE student_id = ? ORDER BY id DESC", [req.user.id]);
    res.json({ quizzes: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/staff/quizzes", authMiddleware, requireRole("staff", "admin"), async (req, res) => {
  try {
    const [rows] = await getPool().query("SELECT * FROM quiz_submissions ORDER BY id DESC LIMIT 200");
    res.json({ quizzes: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Admin Portal (Full Database Explorer) ----------
app.get("/api/admin/overview", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const p = getPool();
    const [studentRows] = await p.query("SELECT * FROM student_users ORDER BY id DESC");
    const [staffRows] = await p.query("SELECT * FROM staff_users ORDER BY id DESC");
    const [adminRows] = await p.query("SELECT * FROM admin_users ORDER BY id DESC");
    const [submissions] = await p.query("SELECT * FROM submissions ORDER BY id DESC LIMIT 300");
    const [quizzes] = await p.query("SELECT * FROM quiz_submissions ORDER BY id DESC LIMIT 300");
    const [logs] = await p.query("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 300");

    const students = studentRows.map((r) => sanitize(r, "student", "roll_no", "student_users"));
    const staff = staffRows.map((r) => sanitize(r, "staff", "staff_id", "staff_users"));
    const admins = adminRows.map((r) => sanitize(r, "admin", "admin_id", "admin_users"));

    res.json({
      stats: {
        students: students.length,
        staff: staff.length,
        admins: admins.length,
        submissions: submissions.length,
        quizSubmits: quizzes.length,
        logs: logs.length
      },
      students,
      staff,
      admins,
      submissions,
      quizzes,
      logs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/admin/users/:role/:id", authMiddleware, requireRole("admin"), async (req, res) => {
  try {
    const { role, id } = req.params;
    const uid = Number(id);
    if (role === "admin" && uid === req.user.id) {
      return res.status(400).json({ error: "Cannot delete the currently signed-in admin." });
    }
    const p = getPool();
    let result;
    if (role === "student") [result] = await p.query("DELETE FROM student_users WHERE id = ?", [uid]);
    else if (role === "staff") [result] = await p.query("DELETE FROM staff_users WHERE id = ?", [uid]);
    else if (role === "admin") [result] = await p.query("DELETE FROM admin_users WHERE id = ?", [uid]);
    else return res.status(400).json({ error: "Invalid role." });
    if (!result || result.affectedRows === 0) {
      return res.status(404).json({ error: `${role} #${uid} not found.` });
    }
    await p.query("DELETE FROM sessions WHERE role = ? AND user_id = ?", [role, uid]);
    await logAction("admin", req.user.name, req.user.identifier, "DELETE_USER", `Deleted ${role} #${uid}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Start Server After MySQL Connects ----------
let server;
async function start() {
  await initDb();
  server = app.listen(PORT, () => {
    console.log(`SAASC Virtual Lab server running at http://localhost:${PORT} (MySQL: ${DB_NAME})`);
  });
}

function gracefulShutdown(signal) {
  console.log(`${signal} received: closing HTTP server & MySQL pool...`);
  const done = async () => {
    await closeDb().catch(() => {});
    process.exit(0);
  };
  if (server) server.close(() => done());
  else done();
  setTimeout(() => done(), 5000).unref();
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

start().catch((err) => {
  console.error("Failed to start SAASC Virtual Lab server:", err);
  process.exit(1);
});
