// server/server.js
// Full-Stack Express Backend for SAASC Virtual Lab
// - Separate Auth (Login + Register) for Student, Staff, and Admin (3 separate SQLite DBs)
// - 10 CS Labs x 10 Basic Programs = 100 Programs + Custom Student Files
// - Student Record Submissions, Staff Grading/Marks, Admin Full DB Explorer & Audit Logs

const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const {
  studentsDb,
  staffDb,
  adminDb,
  labDb,
  hashPassword,
  verifyPassword,
  logAction,
  checkpointDbs,
  checkpointAndClose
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
function createSession(role, userObj) {
  const token = crypto.randomBytes(32).toString("hex");
  labDb.prepare("INSERT INTO sessions (token, role, user_id, user_json) VALUES (?, ?, ?, ?)").run(
    token,
    role,
    userObj.id,
    JSON.stringify(userObj)
  );
  return token;
}

function authMiddleware(req, res, next) {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7).trim() : "";
  if (!token) return res.status(401).json({ error: "Please log in first." });
  const row = labDb.prepare("SELECT role, user_id, user_json FROM sessions WHERE token = ?").get(token);
  if (!row) return res.status(401).json({ error: "Session expired. Please log in again." });
  req.user = JSON.parse(row.user_json);
  req.token = token;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied. Required role: ${roles.join(", ")}.` });
    }
    next();
  };
}

function sanitize(row, role, idField, dbFile) {
  return {
    id: row.id,
    role,
    name: row.full_name,
    identifier: row[idField],
    email: row.email,
    className: row.class_name,
    semester: row.semester,
    extra: row.designation || row.title || "",
    dbFile,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at
  };
}

// ---------- Public Meta ----------
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    apiEngine: WANDBOX_URL,
    counts: {
      students: studentsDb.prepare("SELECT COUNT(*) AS c FROM student_users").get().c,
      staff: staffDb.prepare("SELECT COUNT(*) AS c FROM staff_users").get().c,
      admins: adminDb.prepare("SELECT COUNT(*) AS c FROM admin_users").get().c,
      labs: labDb.prepare("SELECT COUNT(*) AS c FROM labs").get().c,
      programs: labDb.prepare("SELECT COUNT(*) AS c FROM exercises").get().c,
      quizzes: labDb.prepare("SELECT COUNT(*) AS c FROM quiz_questions").get().c
    }
  });
});

app.get("/api/meta", (req, res) => {
  const labs = labDb.prepare("SELECT * FROM labs ORDER BY rowid ASC").all();
  res.json({ classes: CLASSES, labs });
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
  const result = answerFaqQuestion(question);
  res.json(result);
});

// ---------- Separate REGISTER Endpoints (Student / Staff / Admin) ----------
app.post("/api/auth/:role/register", (req, res) => {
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
    let row, userObj;
    if (role === "student") {
      const info = studentsDb.prepare(
        "INSERT INTO student_users (full_name, roll_no, email, class_name, semester, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(cleanName, cleanId, cleanEmail, cleanClass, cleanSem, hash, salt);
      row = studentsDb.prepare("SELECT * FROM student_users WHERE id = ?").get(info.lastInsertRowid);
      userObj = sanitize(row, "student", "roll_no", "students.db");
    } else if (role === "staff") {
      const info = staffDb.prepare(
        "INSERT INTO staff_users (full_name, staff_id, email, class_name, semester, designation, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(cleanName, cleanId, cleanEmail, cleanClass, cleanSem, extra || "Assistant Professor", hash, salt);
      row = staffDb.prepare("SELECT * FROM staff_users WHERE id = ?").get(info.lastInsertRowid);
      userObj = sanitize(row, "staff", "staff_id", "staff.db");
    } else {
      const info = adminDb.prepare(
        "INSERT INTO admin_users (full_name, admin_id, email, class_name, semester, title, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(cleanName, cleanId, cleanEmail, cleanClass, cleanSem, extra || "Administrator", hash, salt);
      row = adminDb.prepare("SELECT * FROM admin_users WHERE id = ?").get(info.lastInsertRowid);
      userObj = sanitize(row, "admin", "admin_id", "admin.db");
    }
    const token = createSession(role, userObj);
    logAction(role, userObj.name, userObj.identifier, "REGISTER", `Registered into ${userObj.dbFile} (${cleanClass} · ${cleanSem})`);
    checkpointDbs("PASSIVE");
    return res.status(201).json({ token, user: userObj });
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      return res.status(409).json({ error: "Email or ID is already registered in this database." });
    }
    return res.status(500).json({ error: err.message });
  }
});

// ---------- Separate LOGIN Endpoints (Student / Staff / Admin) ----------
app.post("/api/auth/:role/login", (req, res) => {
  const role = req.params.role;
  const { identifier, password } = req.body || {};
  if (!["student", "staff", "admin"].includes(role)) {
    return res.status(400).json({ error: "Invalid portal role." });
  }
  if (!identifier || !password) {
    return res.status(400).json({ error: "Enter your Email / ID and Password." });
  }
  const q = String(identifier).trim();
  let row, userObj;

  if (role === "student") {
    row = studentsDb.prepare("SELECT * FROM student_users WHERE LOWER(email)=LOWER(?) OR LOWER(roll_no)=LOWER(?)").get(q, q);
    if (!row) return res.status(401).json({ error: "Student account not found in students.db. Please register first." });
    if (!verifyPassword(password, row.password_hash, row.password_salt)) return res.status(401).json({ error: "Incorrect password." });
    studentsDb.prepare("UPDATE student_users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
    row = studentsDb.prepare("SELECT * FROM student_users WHERE id = ?").get(row.id);
    userObj = sanitize(row, "student", "roll_no", "students.db");
  } else if (role === "staff") {
    row = staffDb.prepare("SELECT * FROM staff_users WHERE LOWER(email)=LOWER(?) OR LOWER(staff_id)=LOWER(?)").get(q, q);
    if (!row) return res.status(401).json({ error: "Staff account not found in staff.db. Please register first." });
    if (!verifyPassword(password, row.password_hash, row.password_salt)) return res.status(401).json({ error: "Incorrect password." });
    staffDb.prepare("UPDATE staff_users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
    row = staffDb.prepare("SELECT * FROM staff_users WHERE id = ?").get(row.id);
    userObj = sanitize(row, "staff", "staff_id", "staff.db");
  } else {
    row = adminDb.prepare("SELECT * FROM admin_users WHERE LOWER(email)=LOWER(?) OR LOWER(admin_id)=LOWER(?)").get(q, q);
    if (!row) return res.status(401).json({ error: "Admin account not found in admin.db. Please register first." });
    if (!verifyPassword(password, row.password_hash, row.password_salt)) return res.status(401).json({ error: "Incorrect password." });
    adminDb.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
    row = adminDb.prepare("SELECT * FROM admin_users WHERE id = ?").get(row.id);
    userObj = sanitize(row, "admin", "admin_id", "admin.db");
  }

  const token = createSession(role, userObj);
  logAction(role, userObj.name, userObj.identifier, "LOGIN", `Logged in via ${role} portal`);
  checkpointDbs("PASSIVE");
  return res.json({ token, user: userObj });
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

app.post("/api/auth/logout", authMiddleware, (req, res) => {
  labDb.prepare("DELETE FROM sessions WHERE token = ?").run(req.token);
  logAction(req.user.role, req.user.name, req.user.identifier, "LOGOUT", "Signed out");
  res.json({ ok: true });
});

// ---------- Labs & 10 Basic Programs per Lab ----------
app.get("/api/labs", (req, res) => {
  const { degree, semester } = req.query;
  let rows;
  if (degree && semester) {
    rows = labDb.prepare("SELECT * FROM labs WHERE degree = ? AND semester = ? ORDER BY rowid ASC").all(degree, semester);
  } else if (degree) {
    rows = labDb.prepare("SELECT * FROM labs WHERE degree = ? ORDER BY rowid ASC").all(degree);
  } else {
    rows = labDb.prepare("SELECT * FROM labs ORDER BY rowid ASC").all();
  }
  res.json({ labs: rows });
});

app.get("/api/labs/:labId/programs", authMiddleware, (req, res) => {
  const lab = labDb.prepare("SELECT * FROM labs WHERE id = ?").get(req.params.labId);
  if (!lab) return res.status(404).json({ error: "Lab not found." });
  const programs = labDb.prepare("SELECT * FROM exercises WHERE lab_id = ? ORDER BY id ASC").all(lab.id);
  const customFiles = labDb.prepare(
    "SELECT id, filename, language, code, updated_at FROM student_files WHERE student_id = ? AND lab_id = ? ORDER BY filename ASC"
  ).all(req.user.id, lab.id);
  res.json({ lab, programs, customFiles });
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
app.post("/api/student/files", authMiddleware, (req, res) => {
  const { labId, filename, language, code = "" } = req.body || {};
  if (!labId || !filename || !language) {
    return res.status(400).json({ error: "labId, filename, and language are required." });
  }
  const safeName = String(filename).trim().replace(/[^A-Za-z0-9._-]/g, "_");
  labDb.prepare(`
    INSERT INTO student_files (student_id, lab_id, filename, language, code, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(student_id, lab_id, filename) DO UPDATE SET
      language = excluded.language, code = excluded.code, updated_at = datetime('now')
  `).run(req.user.id, labId, safeName, language, code);

  logAction(req.user.role, req.user.name, req.user.identifier, "FILE_SAVE", `${labId}/${safeName}`);
  checkpointDbs("PASSIVE");
  const customFiles = labDb.prepare(
    "SELECT id, filename, language, code, updated_at FROM student_files WHERE student_id = ? AND lab_id = ? ORDER BY filename ASC"
  ).all(req.user.id, labId);
  res.json({ message: `Saved ${safeName}`, filename: safeName, customFiles });
});

app.delete("/api/student/files/:id", authMiddleware, (req, res) => {
  labDb.prepare("DELETE FROM student_files WHERE id = ? AND student_id = ?").run(req.params.id, req.user.id);
  res.json({ ok: true });
});

// ---------- Student Submissions ----------
app.post("/api/student/submissions", authMiddleware, requireRole("student"), (req, res) => {
  const { labId, filename, language, code, outputText = "" } = req.body || {};
  const lab = labDb.prepare("SELECT * FROM labs WHERE id = ?").get(labId);
  if (!lab || !filename || typeof code !== "string") {
    return res.status(400).json({ error: "Valid lab, filename, and code are required." });
  }
  const info = labDb.prepare(`
    INSERT INTO submissions (student_id, student_name, roll_no, class_name, semester, lab_id, lab_title, filename, language, code, output_text)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id, req.user.name, req.user.identifier, req.user.className, req.user.semester,
    lab.id, lab.title, filename, language || lab.default_lang, code, String(outputText).slice(0, 10000)
  );
  logAction("student", req.user.name, req.user.identifier, "SUBMIT_RECORD", `${lab.title} · ${filename}`);
  checkpointDbs("PASSIVE");
  res.status(201).json({ message: "Lab record submitted to Staff!", id: info.lastInsertRowid });
});

app.get("/api/student/submissions", authMiddleware, requireRole("student"), (req, res) => {
  const rows = labDb.prepare("SELECT * FROM submissions WHERE student_id = ? ORDER BY id DESC").all(req.user.id);
  res.json({ submissions: rows });
});

// ---------- Staff Portal (View Records & Give Marks) ----------
app.get("/api/staff/submissions", authMiddleware, requireRole("staff", "admin"), (req, res) => {
  const { className, semester, labId } = req.query;
  const clauses = [];
  const params = [];
  if (className && className !== "All") { clauses.push("class_name = ?"); params.push(className); }
  if (semester && semester !== "All") { clauses.push("semester = ?"); params.push(semester); }
  if (labId && labId !== "All") { clauses.push("lab_id = ?"); params.push(labId); }
  const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
  const rows = labDb.prepare(`SELECT * FROM submissions ${where} ORDER BY id DESC`).all(...params);
  res.json({ submissions: rows });
});

app.put("/api/staff/submissions/:id/grade", authMiddleware, requireRole("staff", "admin"), (req, res) => {
  const { mark, maxMark = 100, remarks = "", status = "Graded" } = req.body || {};
  const numMark = Number(mark);
  const numMax = Math.max(1, Number(maxMark) || 100);
  if (Number.isNaN(numMark) || numMark < 0 || numMark > numMax) {
    return res.status(400).json({ error: `Mark must be between 0 and ${numMax}.` });
  }
  const sub = labDb.prepare("SELECT * FROM submissions WHERE id = ?").get(req.params.id);
  if (!sub) return res.status(404).json({ error: "Submission not found." });

  labDb.prepare(`
    UPDATE submissions SET mark = ?, max_mark = ?, remarks = ?, status = ?, graded_by = ?, graded_at = datetime('now')
    WHERE id = ?
  `).run(numMark, numMax, String(remarks).slice(0, 300), status, req.user.name, sub.id);

  logAction(req.user.role, req.user.name, req.user.identifier, "GRADE_RECORD", `Gave ${numMark}/${numMax} to ${sub.roll_no} (${sub.lab_title})`);
  checkpointDbs("PASSIVE");
  res.json({ message: `Saved mark ${numMark}/${numMax} for ${sub.student_name}` });
});

// ---------- 20-Question Quiz per Lab ----------
app.get("/api/labs/:labId/quiz", authMiddleware, (req, res) => {
  const lab = labDb.prepare("SELECT id, title FROM labs WHERE id = ?").get(req.params.labId);
  if (!lab) return res.status(404).json({ error: "Lab not found." });
  const rows = labDb.prepare("SELECT id, q_num, question, options_json FROM quiz_questions WHERE lab_id = ? ORDER BY q_num ASC").all(lab.id);
  const questions = rows.map((r) => ({
    id: r.id,
    qNum: r.q_num,
    question: r.question,
    options: JSON.parse(r.options_json)
  }));
  const latest = req.user.role === "student"
    ? labDb.prepare(
      "SELECT score, total, percent, submitted_at FROM quiz_submissions WHERE student_id = ? AND lab_id = ? ORDER BY id DESC LIMIT 1"
    ).get(req.user.id, lab.id)
    : null;
  res.json({ lab, questions, latest: latest || null });
});

app.post("/api/student/quiz/submit", authMiddleware, (req, res) => {
  const { labId, answers } = req.body || {};
  const lab = labDb.prepare("SELECT id, title FROM labs WHERE id = ?").get(labId);
  if (!lab || !answers || typeof answers !== "object") {
    return res.status(400).json({ error: "Valid labId and answers map are required." });
  }
  const rows = labDb.prepare("SELECT * FROM quiz_questions WHERE lab_id = ? ORDER BY q_num ASC").all(lab.id);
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
    labDb.prepare(`
      INSERT INTO quiz_submissions (student_id, student_name, roll_no, class_name, semester, lab_id, lab_title, score, total, percent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, req.user.name, req.user.identifier, req.user.className, req.user.semester, lab.id, lab.title, score, total, percent);
    logAction("student", req.user.name, req.user.identifier, "SUBMIT_QUIZ", `${lab.title}: ${score}/${total} (${percent}%)`);
    checkpointDbs("PASSIVE");
  }
  res.json({ score, total, percent, review });
});

app.get("/api/student/quizzes", authMiddleware, requireRole("student"), (req, res) => {
  const rows = labDb.prepare("SELECT * FROM quiz_submissions WHERE student_id = ? ORDER BY id DESC").all(req.user.id);
  res.json({ quizzes: rows });
});

app.get("/api/staff/quizzes", authMiddleware, requireRole("staff", "admin"), (req, res) => {
  const rows = labDb.prepare("SELECT * FROM quiz_submissions ORDER BY id DESC LIMIT 200").all();
  res.json({ quizzes: rows });
});

// ---------- Admin Portal (Full Database Explorer) ----------
app.get("/api/admin/overview", authMiddleware, requireRole("admin"), (req, res) => {
  const students = studentsDb.prepare("SELECT * FROM student_users ORDER BY id DESC").all().map((r) => sanitize(r, "student", "roll_no", "students.db"));
  const staff = staffDb.prepare("SELECT * FROM staff_users ORDER BY id DESC").all().map((r) => sanitize(r, "staff", "staff_id", "staff.db"));
  const admins = adminDb.prepare("SELECT * FROM admin_users ORDER BY id DESC").all().map((r) => sanitize(r, "admin", "admin_id", "admin.db"));
  const submissions = labDb.prepare("SELECT * FROM submissions ORDER BY id DESC LIMIT 300").all();
  const quizzes = labDb.prepare("SELECT * FROM quiz_submissions ORDER BY id DESC LIMIT 300").all();
  const logs = labDb.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 300").all();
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
});

app.delete("/api/admin/users/:role/:id", authMiddleware, requireRole("admin"), (req, res) => {
  const { role, id } = req.params;
  const uid = Number(id);
  if (role === "admin" && uid === req.user.id) {
    return res.status(400).json({ error: "Cannot delete the currently signed-in admin." });
  }
  let info;
  if (role === "student") info = studentsDb.prepare("DELETE FROM student_users WHERE id = ?").run(uid);
  else if (role === "staff") info = staffDb.prepare("DELETE FROM staff_users WHERE id = ?").run(uid);
  else if (role === "admin") info = adminDb.prepare("DELETE FROM admin_users WHERE id = ?").run(uid);
  else return res.status(400).json({ error: "Invalid role." });
  if (!info || info.changes === 0) {
    return res.status(404).json({ error: `${role} #${uid} not found.` });
  }
  labDb.prepare("DELETE FROM sessions WHERE role = ? AND user_id = ?").run(role, uid);
  logAction("admin", req.user.name, req.user.identifier, "DELETE_USER", `Deleted ${role} #${uid}`);
  checkpointDbs("PASSIVE");
  res.json({ ok: true });
});

const server = app.listen(PORT, () => {
  console.log(`SAASC Virtual Lab server running at http://localhost:${PORT}`);
});

function gracefulShutdown(signal) {
  console.log(`${signal} received: checkpointing and closing SQLite databases...`);
  server.close(() => {
    checkpointAndClose();
    process.exit(0);
  });
  setTimeout(() => {
    checkpointAndClose();
    process.exit(0);
  }, 5000).unref();
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
