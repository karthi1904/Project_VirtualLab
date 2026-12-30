// server/exec.js
// Unified Free Code Execution Engine (Batch + Real-Time Interactive Terminal!):
// - SQL           : Local SQLite sandbox (college_* tables)
// - Python        : Local Python 3 (-u unbuffered for live interactive input()) -> fallback Wandbox
// - Java          : Local JDK (auto-discovers JDK 21 on Windows, live Scanner stdin) -> fallback Wandbox
// - JavaScript    : Local Node.js (live readline/stdin + prompt() shim!)
// - C, C++        : Local gcc/g++ (interactive) -> fallback Wandbox API
// - PHP, R, Bash  : Free Wandbox API (https://wandbox.org/api/compile.json)

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const axios = require("axios");
const { spawn, spawnSync } = require("child_process");
const { getPool } = require("./db");

const WANDBOX_URL = process.env.WANDBOX_URL || "https://wandbox.org/api/compile.json";
const MAX_SESSION_MS = 60_000; // 60s safety timeout for interactive programs

const WANDBOX_COMPILER = {
  c: "gcc-head-c",
  cpp: "gcc-head",
  java: "openjdk-jdk-22+36",
  python: "cpython-head",
  php: "php-8.3.12",
  r: "r-4.4.1",
  bash: "bash"
};

const NODE_PROMPT_SHIM = `
const __cvfs = require("fs");
globalThis.prompt = function (msg = "") {
  if (msg) process.stdout.write(String(msg));
  const buf = Buffer.alloc(1);
  let out = "";
  while (true) {
    let n = 0;
    try {
      n = __cvfs.readSync(0, buf, 0, 1, null);
    } catch (e) {
      if (e && e.code === "EAGAIN") continue;
      break;
    }
    if (n === 0) break;
    const ch = buf.toString("utf8");
    if (ch === "\\n") break;
    if (ch !== "\\r") out += ch;
  }
  return out;
};
`;

const activeSessions = new Map();

function findWorkingJava() {
  const candidates = [{ javac: "javac", java: "java" }];
  if (process.platform === "win32") {
    for (const root of ["C:\\Program Files\\Java", "C:\\Program Files\\Eclipse Adoptium", "C:\\Program Files\\Microsoft"]) {
      if (fs.existsSync(root)) {
        for (const d of fs.readdirSync(root).sort().reverse()) {
          if (d.toLowerCase().startsWith("jdk")) {
            const jc = path.join(root, d, "bin", "javac.exe");
            const jv = path.join(root, d, "bin", "java.exe");
            if (fs.existsSync(jc) && fs.existsSync(jv)) candidates.push({ javac: jc, java: jv });
          }
        }
      }
    }
  }
  for (const c of candidates) {
    const chk = spawnSync(c.javac, ["-version"], { encoding: "utf8", timeout: 4000 });
    if (chk.status === 0) return c;
  }
  return null;
}

function findWorkingPython() {
  for (const bin of ["python", "python3"]) {
    const chk = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 4000 });
    if (chk.status === 0) return bin;
  }
  return null;
}

function findWorkingCompiler(bin) {
  const chk = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 2500 });
  return chk.status === 0 ? bin : null;
}

function runLocal(cmd, args, { input = "", cwd, timeout = 5000 }) {
  return spawnSync(cmd, args, { input, cwd, encoding: "utf8", timeout, maxBuffer: 1024 * 1024 });
}

async function executeSQL(code) {
  const cleaned = String(code || "").trim().replace(/;+\s*$/, "");
  if (!cleaned) return { ok: false, stdout: "", stderr: "SQL query is empty.", columns: [], rows: [] };

  const forbidden = /\b(sessions|student_users|staff_users|admin_users|audit_logs|submissions|student_files|labs|exercises|test_cases|quiz_questions|quiz_submissions|information_schema|mysql|performance_schema|sys)\b/i;
  if (forbidden.test(cleaned)) {
    return {
      ok: false,
      stdout: "",
      stderr: "SQL Lab sandbox only allows queries on college_students, college_courses, and college_enrollments.",
      columns: [],
      rows: []
    };
  }

  const t0 = Date.now();
  try {
    const [result] = await getPool().query(cleaned);
    if (Array.isArray(result)) {
      const columns = result.length ? Object.keys(result[0]) : [];
      return { ok: true, stdout: `${result.length} row(s) returned`, stderr: "", columns, rows: result, engine: "MySQL Sandbox", durationMs: Date.now() - t0 };
    }
    return {
      ok: true,
      stdout: `Query OK. Affected rows: ${result.affectedRows ?? 0}`,
      stderr: "",
      columns: ["affected_rows"],
      rows: [{ affected_rows: result.affectedRows ?? 0 }],
      engine: "MySQL Sandbox",
      durationMs: Date.now() - t0
    };
  } catch (err) {
    return { ok: false, stdout: "", stderr: err.message, columns: [], rows: [], engine: "MySQL Sandbox", durationMs: Date.now() - t0 };
  }
}

async function runWithWandbox(lang, code, stdin = "") {
  const compiler = WANDBOX_COMPILER[lang];
  if (!compiler) {
    return { ok: false, stdout: "", stderr: `Unsupported language: ${lang}`, exitCode: -1, engine: "Wandbox", durationMs: 0 };
  }
  const t0 = Date.now();
  try {
    const resp = await axios.post(
      WANDBOX_URL,
      { compiler, code, stdin: stdin || "" },
      { timeout: 20000, headers: { "Content-Type": "application/json" } }
    );
    const d = resp.data || {};
    const compErr = (d.compiler_error || "").trim();
    const progErr = (d.program_error || "").trim();
    const stdout = d.program_output || "";
    const stderr = compErr || progErr;
    const exitCode = Number(d.status ?? (stderr ? 1 : 0));
    return {
      ok: !compErr && exitCode === 0,
      stdout,
      stderr,
      exitCode,
      engine: `Wandbox (${compiler})`,
      durationMs: Date.now() - t0
    };
  } catch (err) {
    const detail = err.response?.data?.message || err.message || "Network error";
    return {
      ok: false,
      stdout: "",
      stderr: `Wandbox API error for ${lang.toUpperCase()}: ${detail}. Check your internet connection and retry.`,
      exitCode: -1,
      engine: "Wandbox",
      durationMs: Date.now() - t0
    };
  }
}

// ---------- Batch Execution (/api/run) ----------
async function runCode({ language, code, stdin = "" }) {
  const lang = String(language || "").toLowerCase().trim();
  const t0 = Date.now();

  if (lang === "sql") return executeSQL(code);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cvlab-"));
  try {
    if (lang === "python") {
      const py = findWorkingPython();
      if (py) {
        const src = path.join(tmpDir, "main.py");
        fs.writeFileSync(src, code, "utf8");
        const r = runLocal(py, ["-u", "-I", src], { input: stdin, cwd: tmpDir });
        return {
          ok: r.status === 0,
          stdout: r.stdout || "",
          stderr: r.stderr || (r.error ? r.error.message : ""),
          exitCode: r.status ?? -1,
          engine: "Local Python",
          durationMs: Date.now() - t0
        };
      }
    }

    if (lang === "java") {
      const jdk = findWorkingJava();
      if (jdk) {
        const m = code.match(/\bpublic\s+class\s+([A-Za-z_]\w*)/) || code.match(/\bclass\s+([A-Za-z_]\w*)/);
        const cls = m ? m[1] : "Main";
        const src = path.join(tmpDir, `${cls}.java`);
        fs.writeFileSync(src, code, "utf8");
        const comp = runLocal(jdk.javac, [src], { cwd: tmpDir, timeout: 10000 });
        if (comp.status !== 0) {
          return {
            ok: false,
            stdout: "",
            stderr: comp.stderr || comp.stdout || "Compilation failed",
            exitCode: comp.status ?? -1,
            engine: "Local JDK",
            durationMs: Date.now() - t0
          };
        }
        const r = runLocal(jdk.java, ["-Xmx128m", "-cp", tmpDir, cls], { input: stdin, cwd: tmpDir });
        return {
          ok: r.status === 0,
          stdout: r.stdout || "",
          stderr: r.stderr || (r.error ? r.error.message : ""),
          exitCode: r.status ?? -1,
          engine: "Local JDK",
          durationMs: Date.now() - t0
        };
      }
    }

    if (lang === "javascript" || lang === "js") {
      const shim = path.join(tmpDir, "__prompt_shim.js");
      const src = path.join(tmpDir, "index.js");
      fs.writeFileSync(shim, NODE_PROMPT_SHIM, "utf8");
      fs.writeFileSync(src, code, "utf8");
      const r = runLocal(process.execPath, ["--require", shim, src], { input: stdin, cwd: tmpDir });
      return {
        ok: r.status === 0,
        stdout: r.stdout || "",
        stderr: r.stderr || (r.error ? r.error.message : ""),
        exitCode: r.status ?? -1,
        engine: "Local Node.js",
        durationMs: Date.now() - t0
      };
    }

    if (lang === "c" || lang === "cpp") {
      const bin = findWorkingCompiler(lang === "c" ? "gcc" : "g++");
      if (bin) {
        const ext = lang === "c" ? "c" : "cpp";
        const src = path.join(tmpDir, `main.${ext}`);
        const exe = path.join(tmpDir, process.platform === "win32" ? "main.exe" : "main");
        fs.writeFileSync(src, code, "utf8");
        const comp = runLocal(bin, [src, "-o", exe], { cwd: tmpDir, timeout: 10000 });
        if (comp.status !== 0) {
          return { ok: false, stdout: "", stderr: comp.stderr || "Compilation failed", exitCode: comp.status ?? -1, engine: `Local ${bin}`, durationMs: Date.now() - t0 };
        }
        const r = runLocal(exe, [], { input: stdin, cwd: tmpDir });
        return { ok: r.status === 0, stdout: r.stdout || "", stderr: r.stderr || "", exitCode: r.status ?? -1, engine: `Local ${bin}`, durationMs: Date.now() - t0 };
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return runWithWandbox(lang, code, stdin);
}

// ---------- Interactive Terminal Session Manager ----------
function cleanupSession(sessionId) {
  const s = activeSessions.get(sessionId);
  if (!s) return;
  if (s.timeoutId) clearTimeout(s.timeoutId);
  try {
    if (s.proc && !s.proc.killed && !s.done) s.proc.kill("SIGKILL");
  } catch {}
  try {
    if (s.tmpDir && fs.existsSync(s.tmpDir)) fs.rmSync(s.tmpDir, { recursive: true, force: true });
  } catch {}
  activeSessions.delete(sessionId);
}

function killUserSessions(userId) {
  for (const [id, s] of activeSessions.entries()) {
    if (s.userId === userId) cleanupSession(id);
  }
}

function spawnInteractive(userId, cmd, args, tmpDir, engine, initialStdin = "") {
  killUserSessions(userId);
  const sessionId = crypto.randomBytes(12).toString("hex");
  const proc = spawn(cmd, args, {
    cwd: tmpDir,
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, PYTHONUNBUFFERED: "1" }
  });

  const session = {
    id: sessionId,
    userId,
    proc,
    tmpDir,
    engine,
    startedAt: Date.now(),
    stdout: "",
    stderr: "",
    done: false,
    exitCode: null,
    durationMs: 0,
    timeoutId: null
  };

  proc.stdout.on("data", (chunk) => {
    session.stdout += chunk.toString("utf8");
  });

  proc.stderr.on("data", (chunk) => {
    session.stderr += chunk.toString("utf8");
  });

  proc.on("error", (err) => {
    session.stderr += err.message || "Process failed to start";
    session.done = true;
    session.exitCode = -1;
    session.durationMs = Date.now() - session.startedAt;
  });

  proc.on("close", (code) => {
    session.done = true;
    session.exitCode = code ?? 0;
    session.durationMs = Date.now() - session.startedAt;
    if (session.timeoutId) clearTimeout(session.timeoutId);
    // Give client 15s to fetch final output chunk before deleting temp folder
    session.timeoutId = setTimeout(() => cleanupSession(sessionId), 15_000);
  });

  session.timeoutId = setTimeout(() => {
    if (!session.done) {
      session.stderr += "\n[Process stopped: 60s execution limit reached]";
      try { proc.kill("SIGKILL"); } catch {}
    }
  }, MAX_SESSION_MS);

  activeSessions.set(sessionId, session);

  // If user pre-filled stdin before pressing Run, feed it cleanly line by line
  if (initialStdin && String(initialStdin).trim().length > 0) {
    const normalized = String(initialStdin).endsWith("\n") ? String(initialStdin) : `${initialStdin}\n`;
    try { proc.stdin.write(normalized); } catch {}
  }

  return { interactive: true, sessionId, engine };
}

async function startInteractiveRun({ userId, language, code, stdin = "" }) {
  const lang = String(language || "").toLowerCase().trim();
  const t0 = Date.now();

  if (lang === "sql") {
    return { interactive: false, result: executeSQL(code) };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cvlab-i-"));
  let keepTmp = false;

  try {
    if (lang === "python") {
      const py = findWorkingPython();
      if (py) {
        const src = path.join(tmpDir, "main.py");
        fs.writeFileSync(src, code, "utf8");
        keepTmp = true;
        return spawnInteractive(userId, py, ["-u", "-I", src], tmpDir, "Local Python (Interactive)", stdin);
      }
    }

    if (lang === "java") {
      const jdk = findWorkingJava();
      if (jdk) {
        const m = code.match(/\bpublic\s+class\s+([A-Za-z_]\w*)/) || code.match(/\bclass\s+([A-Za-z_]\w*)/);
        const cls = m ? m[1] : "Main";
        const src = path.join(tmpDir, `${cls}.java`);
        fs.writeFileSync(src, code, "utf8");
        const comp = runLocal(jdk.javac, [src], { cwd: tmpDir, timeout: 10000 });
        if (comp.status !== 0) {
          return {
            interactive: false,
            result: {
              ok: false,
              stdout: "",
              stderr: comp.stderr || comp.stdout || "Compilation failed",
              exitCode: comp.status ?? -1,
              engine: "Local JDK",
              durationMs: Date.now() - t0
            }
          };
        }
        keepTmp = true;
        return spawnInteractive(userId, jdk.java, ["-Xmx128m", "-cp", tmpDir, cls], tmpDir, "Local JDK (Interactive)", stdin);
      }
    }

    if (lang === "javascript" || lang === "js") {
      const shim = path.join(tmpDir, "__prompt_shim.js");
      const src = path.join(tmpDir, "index.js");
      fs.writeFileSync(shim, NODE_PROMPT_SHIM, "utf8");
      fs.writeFileSync(src, code, "utf8");
      keepTmp = true;
      return spawnInteractive(userId, process.execPath, ["--require", shim, src], tmpDir, "Local Node.js (Interactive)", stdin);
    }

    if (lang === "c" || lang === "cpp") {
      const bin = findWorkingCompiler(lang === "c" ? "gcc" : "g++");
      if (bin) {
        const ext = lang === "c" ? "c" : "cpp";
        const src = path.join(tmpDir, `main.${ext}`);
        const exe = path.join(tmpDir, process.platform === "win32" ? "main.exe" : "main");
        fs.writeFileSync(src, code, "utf8");
        const comp = runLocal(bin, [src, "-o", exe], { cwd: tmpDir, timeout: 10000 });
        if (comp.status !== 0) {
          return {
            interactive: false,
            result: {
              ok: false,
              stdout: "",
              stderr: comp.stderr || "Compilation failed",
              exitCode: comp.status ?? -1,
              engine: `Local ${bin}`,
              durationMs: Date.now() - t0
            }
          };
        }
        keepTmp = true;
        return spawnInteractive(userId, exe, [], tmpDir, `Local ${bin} (Interactive)`, stdin);
      }
    }
  } finally {
    if (!keepTmp) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Fallback: Wandbox stateless cloud execution (C, C++, PHP, R, Bash without local compiler)
  const result = await runWithWandbox(lang, code, stdin);
  return { interactive: false, result };
}

function pollInteractiveSession(userId, sessionId, outCursor = 0, errCursor = 0) {
  const s = activeSessions.get(sessionId);
  if (!s || s.userId !== userId) {
    return { notFound: true, done: true, stdoutChunk: "", stderrChunk: "", outCursor, errCursor };
  }
  const stdoutChunk = s.stdout.slice(outCursor);
  const stderrChunk = s.stderr.slice(errCursor);
  const nextOut = s.stdout.length;
  const nextErr = s.stderr.length;
  const payload = {
    done: s.done,
    exitCode: s.exitCode,
    durationMs: s.done ? s.durationMs : Date.now() - s.startedAt,
    engine: s.engine,
    stdoutChunk,
    stderrChunk,
    outCursor: nextOut,
    errCursor: nextErr,
    stdout: s.stdout,
    stderr: s.stderr
  };
  if (s.done) {
    // All final output delivered — clean up right away
    cleanupSession(sessionId);
  }
  return payload;
}

function sendInteractiveInput(userId, sessionId, text, eof = false) {
  const s = activeSessions.get(sessionId);
  if (!s || s.userId !== userId || s.done) {
    return { ok: false, error: "No active running process." };
  }
  try {
    if (typeof text === "string" && text.length > 0) {
      s.proc.stdin.write(`${text}\n`);
    } else if (!eof) {
      s.proc.stdin.write("\n");
    }
    if (eof) s.proc.stdin.end();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function killInteractiveSession(userId, sessionId) {
  const s = activeSessions.get(sessionId);
  if (!s || s.userId !== userId) return { ok: true };
  cleanupSession(sessionId);
  return { ok: true };
}

module.exports = {
  runCode,
  startInteractiveRun,
  pollInteractiveSession,
  sendInteractiveInput,
  killInteractiveSession,
  WANDBOX_URL
};
