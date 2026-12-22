// server/exec.js
// Unified Free Code Execution Engine (No API Key Required!):
// - SQL           : Local SQLite sandbox (college_* tables)
// - Python        : Local Python 3 (instant & offline) -> fallback Wandbox
// - Java          : Local JDK (auto-discovers JDK 21 on Windows) -> fallback Wandbox
// - JavaScript    : Local Node.js (instant)
// - C, C++, PHP, R, Bash : Free Wandbox API (https://wandbox.org/api/compile.json)

const fs = require("fs");
const os = require("os");
const path = require("path");
const axios = require("axios");
const { spawnSync } = require("child_process");
const { labDb } = require("./db");

const WANDBOX_URL = process.env.WANDBOX_URL || "https://wandbox.org/api/compile.json";

const WANDBOX_COMPILER = {
  c: "gcc-head-c",
  cpp: "gcc-head",
  java: "openjdk-jdk-22+36",
  python: "cpython-head",
  php: "php-8.3.12",
  r: "r-4.4.1",
  bash: "bash"
};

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

function runLocal(cmd, args, { input = "", cwd, timeout = 5000 }) {
  return spawnSync(cmd, args, { input, cwd, encoding: "utf8", timeout, maxBuffer: 1024 * 1024 });
}

function executeSQL(code) {
  const cleaned = String(code || "").trim().replace(/;+\s*$/, "");
  if (!cleaned) return { ok: false, stdout: "", stderr: "SQL query is empty.", columns: [], rows: [] };

  const forbidden = /\b(sessions|student_users|staff_users|admin_users|audit_logs|submissions|student_files|labs|exercises|test_cases|quiz_questions|quiz_submissions)\b/i;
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
    if (/^\s*(SELECT|WITH|PRAGMA)\b/i.test(cleaned)) {
      const rows = labDb.prepare(cleaned).all();
      const columns = rows.length ? Object.keys(rows[0]) : [];
      return { ok: true, stdout: `${rows.length} row(s) returned`, stderr: "", columns, rows, engine: "SQLite Sandbox", durationMs: Date.now() - t0 };
    }
    const info = labDb.prepare(cleaned).run();
    return {
      ok: true,
      stdout: `Query OK. Changes: ${info.changes ?? 0}`,
      stderr: "",
      columns: ["changes"],
      rows: [{ changes: info.changes ?? 0 }],
      engine: "SQLite Sandbox",
      durationMs: Date.now() - t0
    };
  } catch (err) {
    return { ok: false, stdout: "", stderr: err.message, columns: [], rows: [], engine: "SQLite Sandbox", durationMs: Date.now() - t0 };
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
        const r = runLocal(py, ["-I", src], { input: stdin, cwd: tmpDir });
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
      const src = path.join(tmpDir, "index.js");
      fs.writeFileSync(src, code, "utf8");
      const r = runLocal(process.execPath, [src], { input: stdin, cwd: tmpDir });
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
      const bin = lang === "c" ? "gcc" : "g++";
      const chk = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 2500 });
      if (chk.status === 0) {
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

  // Free remote execution via Wandbox API (no key, no whitelist!)
  return runWithWandbox(lang, code, stdin);
}

module.exports = { runCode, WANDBOX_URL };
