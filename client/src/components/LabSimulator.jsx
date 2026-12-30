// client/src/components/LabSimulator.jsx
// Full VS Code-style Interactive Lab Workbench:
// - Big full-size Monaco Editor by default
// - Clicking "Run" shows ONLY Workflow + Terminal (Output) with a "Back to Editor" button
// - Every visible panel edge has real VS Code double-direction arrow drag resizing (col-resize / row-resize)
// - Toggleable Files Explorer (Ctrl+B), Editor, Workflow, Terminal (Ctrl+`)
// - DSA Lab: Full-width Animated Visualizer with NO right-side code panel

import React, { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { API } from "../api";
import { createInitial8085, hex2, parse8085Program, runAll8085, step8085 } from "../utils/sim8085";
import {
  createLocalFileAt,
  createLocalFolderAt,
  deleteLocalEntry,
  pickLocalFolder,
  readLocalEntry,
  scanDirectoryHandle,
  writeLocalEntry
} from "../utils/localFolder";
import DSAVisualizer from "./DSAVisualizer";
import QuizPanel from "./QuizPanel";
import WorkflowPanel from "./WorkflowPanel";

const MONACO_MAP = {
  c: "c", cpp: "cpp", java: "java", python: "python",
  javascript: "javascript", php: "php", r: "r", sql: "sql",
  bash: "shell", html: "html", asm8085: "plaintext"
};

const CMD_PREVIEW = {
  c: (f) => `gcc ${f} -o a.out && ./a.out`,
  cpp: (f) => `g++ ${f} -o a.out && ./a.out`,
  java: (f) => `javac ${f} && java Main`,
  python: (f) => `python ${f}`,
  javascript: (f) => `node ${f}`,
  php: (f) => `php ${f}`,
  r: (f) => `Rscript ${f}`,
  bash: (f) => `bash ${f}`,
  sql: (f) => `sqlite3 lab.db < ${f}`,
  html: (f) => `live-server --open=${f}`,
  asm8085: (f) => `sim8085 run ${f}`
};

function guessLangFromFile(name, fallback) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  const map = {
    c: "c", cpp: "cpp", java: "java", py: "python", js: "javascript",
    php: "php", r: "r", sql: "sql", sh: "bash", html: "html", asm: "asm8085"
  };
  return map[ext] || fallback || "python";
}

function findActiveLine(code, language, isErr, stderrText) {
  const lines = String(code || "").split(/\r?\n/);
  if (isErr && stderrText) {
    const m = stderrText.match(/line\s+(\d+)|:(\d+):/i);
    if (m) {
      const ln = parseInt(m[1] || m[2], 10);
      if (ln >= 1 && ln <= lines.length) return ln;
    }
  }
  const patterns = {
    c: /printf|scanf|return/,
    cpp: /cout|cin|return/,
    java: /System\.out|println/,
    python: /print\(/,
    javascript: /console\.log/,
    php: /echo\s/,
    r: /cat\(|print\(/,
    bash: /echo\s/,
    sql: /SELECT|INSERT|UPDATE|DELETE/i,
    html: /<body|<h1|<button|<script/i,
    asm8085: /ADD|SUB|STA|HLT/i
  };
  const pat = patterns[language];
  if (pat) {
    const idx = lines.findIndex((l) => pat.test(l));
    if (idx !== -1) return idx + 1;
  }
  return Math.max(1, Math.min(3, lines.length));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function needsCloudInput(lang, code) {
  const src = String(code || "");
  if (lang === "c") return /\b(scanf|gets|fgets|getchar|getline)\s*\(/.test(src);
  if (lang === "cpp") return /\b(cin\s*>>|getline\s*\(|scanf\s*\(|getchar\s*\()/.test(src);
  if (lang === "php") return /\b(fgets\s*\(\s*STDIN|readline\s*\(|fscanf\s*\(\s*STDIN)/i.test(src);
  if (lang === "r") return /\b(readline\s*\(|scan\s*\(|readLines\s*\(\s*["']stdin)/i.test(src);
  if (lang === "bash") return /(^|[;\n|&])\s*read(\s|$)/.test(src);
  return false;
}

export default function LabSimulator({ lab, user, onBack }) {
  const [programs, setPrograms] = useState([]);
  const [customFiles, setCustomFiles] = useState([]);
  const [filename, setFilename] = useState("main.txt");
  const [language, setLanguage] = useState(lab.default_lang || "python");
  const [code, setCode] = useState("");
  const [stdin, setStdin] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const [previewDoc, setPreviewDoc] = useState("");
  const [output, setOutput] = useState(null);
  const [sim85, setSim85] = useState(createInitial8085());
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | running | success | error
  const [activeStep, setActiveStep] = useState(0);

  // Toggleable VS Code panels
  const [showExplorer, setShowExplorer] = useState(true);
  const [showEditor, setShowEditor] = useState(true);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [showTerminal, setShowTerminal] = useState(false);
  const [termTab, setTermTab] = useState("TERMINAL"); // TERMINAL | PROBLEMS | INPUT

  // Manual VS Code resizable panel sizes (pixels)
  const [explorerW, setExplorerW] = useState(224);
  const [workflowH, setWorkflowH] = useState(250);
  const [terminalH, setTerminalH] = useState(220);
  const [dragging, setDragging] = useState(null); // null | "x" | "y"

  const [cursorPos, setCursorPos] = useState({ ln: 1, col: 1 });
  const [toast, setToast] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [showNewFile, setShowNewFile] = useState(false);
  const [viewMode, setViewMode] = useState("code"); // code | visual | quiz
  const [visConfig, setVisConfig] = useState({ mode: "sort", algo: "bubble", autoPlay: false, title: "1. Bubble Sort" });
  const [workflowResetKey, setWorkflowResetKey] = useState(0);

  // Local System Folder + Auto-Save (works across ALL 12 labs)
  const [localFolder, setLocalFolder] = useState(null); // { type, name, dirHandle, entries, canWrite }
  const [activeLocalPath, setActiveLocalPath] = useState("");
  const [showNewLocal, setShowNewLocal] = useState(null); // null | "file" | "folder"
  const [newLocalName, setNewLocalName] = useState("");
  const [autoSave, setAutoSave] = useState(true);
  const [saveState, setSaveState] = useState("idle"); // idle | dirty | saving | saved | error

  // Interactive Terminal state (live stdin/stdout/stderr streaming + inline cloud input prompt)
  const [sessionId, setSessionId] = useState(null);
  const [termLog, setTermLog] = useState([]); // [{ type: "cmd"|"out"|"err"|"in"|"sys", text }]
  const [termInput, setTermInput] = useState("");
  const [awaitingCloudInput, setAwaitingCloudInput] = useState(false);
  const [pendingCloudCode, setPendingCloudCode] = useState(null);

  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decoRef = useRef([]);
  const stepTimerRef = useRef(null);
  const lastSavedRef = useRef({ key: "", code: "" });
  const autoSaveTimerRef = useRef(null);
  const saveFnRef = useRef(null);
  const pollTimerRef = useRef(null);
  const sessionIdRef = useRef(null);
  const cursorsRef = useRef({ out: 0, err: 0 });
  const termInputRef = useRef(null);
  const termEndRef = useRef(null);

  const isHtml = language === "html";
  const is8085 = language === "asm8085";
  const isDsa = lab.mode === "dsa";
  const hasWorkflow = is8085 || isHtml; // Workflow UI shown only for 8085 (plus live preview for HTML)
  const showWorkflowButton = is8085; // DSA uses its dedicated Workflow tab; 8085 keeps Workflow button

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }

  // Smooth VS Code double-direction arrow drag resizer
  function beginResize(axis, e, onDelta) {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    setDragging(axis);
    document.body.style.cursor = axis === "x" ? "col-resize" : "row-resize";
    document.body.style.userSelect = "none";

    function onMove(ev) {
      onDelta(ev.clientX - startX, ev.clientY - startY);
    }
    function onUp() {
      setDragging(null);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function startExplorerResize(e) {
    const base = explorerW;
    beginResize("x", e, (dx) => setExplorerW(clamp(base + dx, 150, 480)));
  }

  function startWorkflowResize(e) {
    const base = workflowH;
    beginResize("y", e, (_, dy) => setWorkflowH(clamp(base - dy, 130, Math.round(window.innerHeight * 0.65))));
  }

  function startTerminalResize(e) {
    const base = terminalH;
    beginResize("y", e, (_, dy) => setTerminalH(clamp(base - dy, 100, Math.round(window.innerHeight * 0.65))));
  }

  function clearStepTimer() {
    if (stepTimerRef.current) { clearInterval(stepTimerRef.current); stepTimerRef.current = null; }
  }

  function clearPollTimer() {
    if (pollTimerRef.current) { clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
  }

  function stopInteractive(sendKill = true) {
    clearPollTimer();
    const sid = sessionIdRef.current;
    sessionIdRef.current = null;
    setSessionId(null);
    setAwaitingCloudInput(false);
    setPendingCloudCode(null);
    if (sid && sendKill) {
      API.runKill(sid).catch(() => {});
    }
  }

  function appendLog(type, text) {
    if (!text && text !== "") return;
    setTermLog((prev) => [...prev, { type, text }]);
  }

  useEffect(() => {
    if (termEndRef.current) {
      termEndRef.current.scrollIntoView({ behavior: "auto", block: "end" });
    }
  }, [termLog, busy, awaitingCloudInput]);

  useEffect(() => {
    if ((sessionId || awaitingCloudInput) && showTerminal && termTab === "TERMINAL") {
      setTimeout(() => termInputRef.current?.focus(), 60);
    }
  }, [sessionId, awaitingCloudInput, showTerminal, termTab]);

  useEffect(() => {
    return () => {
      clearStepTimer();
      stopInteractive(true);
    };
  }, []);

  function starterForLang(fname, lang) {
    if (lang === "python" || lang === "r" || lang === "bash") return `# Custom file: ${fname}\n`;
    if (lang === "sql") return `-- Custom file: ${fname}\n`;
    if (lang === "html") return `<!-- Custom file: ${fname} -->\n<!DOCTYPE html>\n<html>\n<body>\n  \n</body>\n</html>\n`;
    if (lang === "asm8085") return `; Custom file: ${fname}\nHLT\n`;
    if (lang === "php") return `<?php\n// Custom file: ${fname}\n`;
    return `// Custom file: ${fname}\n`;
  }

  function resetWorkflow(nextDoc = "", hidePanels = false) {
    clearStepTimer();
    stopInteractive(true);
    setPhase("idle");
    setActiveStep(0);
    setOutput(null);
    setTermLog([]);
    setTermInput("");
    setBusy(false);
    setPreviewDoc(nextDoc);
    setSim85(createInitial8085());
    setCursorPos({ ln: 1, col: 1 });
    setWorkflowResetKey((k) => k + 1);
    if (hidePanels) {
      setShowWorkflow(false);
      setShowTerminal(false);
      setTermTab("TERMINAL");
    }
  }

  function startWorkflowAnim() {
    clearStepTimer();
    setPhase("running");
    setActiveStep(0);
    stepTimerRef.current = setInterval(() => {
      setActiveStep((s) => (s < 3 ? s + 1 : 3));
    }, 180);
  }

  function syncDsaConfig(fname, title = "") {
    const f = String(fname || "").toLowerCase();
    if (f.includes("selection")) return { mode: "sort", algo: "selection", autoPlay: true, title };
    if (f.includes("insertion")) return { mode: "sort", algo: "insertion", autoPlay: true, title };
    if (f.includes("merge")) return { mode: "sort", algo: "merge", autoPlay: true, title };
    if (f.includes("quick")) return { mode: "sort", algo: "quick", autoPlay: true, title };
    if (f.includes("binary_search") || f.includes("binary-search") || f.includes("search")) return { mode: "binary_search", algo: "bubble", autoPlay: true, title };
    if (f.includes("stack")) return { mode: "stack", algo: "bubble", autoPlay: false, title };
    if (f.includes("queue")) return { mode: "queue", algo: "bubble", autoPlay: false, title };
    if (f.includes("bst") || f.includes("tree")) return { mode: "bst", algo: "bubble", autoPlay: false, title };
    if (f.includes("bfs") || f.includes("dfs") || f.includes("graph")) return { mode: "graph", algo: "bubble", autoPlay: true, title };
    return { mode: "sort", algo: "bubble", autoPlay: true, title };
  }

  // VS Code keyboard shortcuts: Ctrl+B (Files), Ctrl+` (Terminal), Ctrl+S (Save)
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setShowExplorer((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "`") {
        e.preventDefault();
        setShowTerminal((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (saveFnRef.current) saveFnRef.current(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Active execution line highlight inside Monaco
  useEffect(() => {
    const ed = editorRef.current;
    const mon = monacoRef.current;
    if (!ed || !mon) return;
    if (phase === "idle") {
      decoRef.current = ed.deltaDecorations(decoRef.current, []);
      return;
    }
    const ln = findActiveLine(code, language, phase === "error", output?.stderr || "");
    const cls = phase === "success" ? "cvlab-line-ok" : phase === "error" ? "cvlab-line-err" : "cvlab-line-run";
    decoRef.current = ed.deltaDecorations(decoRef.current, [
      { range: new mon.Range(ln, 1, ln, 1), options: { isWholeLine: true, className: cls } }
    ]);
  }, [phase, output, language, code]);

  useEffect(() => {
    let cancel = false;
    clearStepTimer();
    setPhase("idle");
    setShowExplorer(true);
    setShowEditor(true);
    setShowWorkflow(false);
    setShowTerminal(false);
    setViewMode("code");
    API.getLabPrograms(lab.id).then((data) => {
      if (cancel) return;
      setPrograms(data.programs || []);
      setCustomFiles(data.customFiles || []);
      const first = data.programs?.[0];
      if (first) {
        setActiveKey(`prog:${first.id}`);
        setActiveLocalPath("");
        setFilename(first.filename);
        setLanguage(first.language);
        setCode(first.starter_code);
        setStdin(first.sample_stdin || "");
        setPreviewDoc(first.starter_code);
        lastSavedRef.current = { key: `prog:${first.id}`, code: first.starter_code };
        setSaveState("idle");
        if (lab.mode === "dsa") {
          setVisConfig({ ...syncDsaConfig(first.filename, first.title), autoPlay: false });
        }
      }
      setOutput(null);
      setSim85(createInitial8085());
    });
    return () => { cancel = true; clearStepTimer(); };
  }, [lab.id]);

  function loadProgram(p) {
    const key = `prog:${p.id}`;
    setActiveKey(key);
    setActiveLocalPath("");
    setFilename(p.filename);
    setLanguage(p.language);
    setCode(p.starter_code);
    setStdin(p.sample_stdin || "");
    lastSavedRef.current = { key, code: p.starter_code };
    setSaveState("idle");
    resetWorkflow(p.starter_code, false);
    if (isDsa) {
      setVisConfig(syncDsaConfig(p.filename, p.title));
    } else {
      setShowEditor(true);
    }
  }

  function loadCustomFile(f) {
    const key = `file:${f.id}`;
    setActiveKey(key);
    setActiveLocalPath("");
    setFilename(f.filename);
    setLanguage(f.language);
    setCode(f.code);
    setStdin("");
    lastSavedRef.current = { key, code: f.code };
    setSaveState("idle");
    resetWorkflow(f.code, false);
    if (isDsa) setVisConfig({ ...syncDsaConfig(f.filename, f.filename), autoPlay: false });
    setViewMode("code");
    setShowEditor(true);
  }

  async function refreshLocalFolder(folderOverride) {
    const target = folderOverride || localFolder;
    if (!target?.dirHandle) return;
    const entries = await scanDirectoryHandle(target.dirHandle);
    setLocalFolder({ ...target, entries });
  }

  async function handleOpenFolder() {
    try {
      const folder = await pickLocalFolder();
      setLocalFolder(folder);
      setShowExplorer(true);
      setShowNewLocal(null);
      notify(folder.canWrite ? `Opened folder: ${folder.name} (Auto-Save ready)` : `Opened folder: ${folder.name} (read-only)`);
    } catch (err) {
      if (err?.name !== "AbortError") notify(`Folder open error: ${err.message}`);
    }
  }

  async function handleLoadLocalFile(entry) {
    try {
      const text = await readLocalEntry(entry);
      const lang = guessLangFromFile(entry.name, lab.default_lang);
      const key = `local:${entry.path}`;
      setActiveKey(key);
      setActiveLocalPath(entry.path);
      setFilename(entry.name);
      setLanguage(lang);
      setCode(text);
      setStdin("");
      lastSavedRef.current = { key, code: text };
      setSaveState(localFolder?.canWrite ? "saved" : "idle");
      resetWorkflow(text, false);
      if (isDsa) setVisConfig({ ...syncDsaConfig(entry.name, entry.name), autoPlay: false });
      setViewMode("code");
      setShowEditor(true);
    } catch (err) {
      notify(err.message || "Could not open file");
    }
  }

  async function handleCreateLocalItem(e) {
    e.preventDefault();
    const raw = newLocalName.trim();
    if (!raw || !localFolder?.dirHandle) return;
    try {
      if (showNewLocal === "folder") {
        const createdPath = await createLocalFolderAt(localFolder.dirHandle, raw);
        await refreshLocalFolder();
        setNewLocalName("");
        setShowNewLocal(null);
        notify(`Folder created: ${createdPath}`);
      } else {
        const extMap = { c: "c", python: "py", java: "java", php: "php", r: "R", sql: "sql", bash: "sh", html: "html", asm8085: "asm" };
        const finalPath = raw.split("/").pop().includes(".") ? raw : `${raw}.${extMap[lab.default_lang] || "py"}`;
        const baseName = finalPath.split("/").pop();
        const lang = guessLangFromFile(baseName, lab.default_lang);
        const starter = starterForLang(baseName, lang);
        const created = await createLocalFileAt(localFolder.dirHandle, finalPath, starter);
        await refreshLocalFolder();
        const key = `local:${created.path}`;
        setActiveKey(key);
        setActiveLocalPath(created.path);
        setFilename(created.fileName);
        setLanguage(lang);
        setCode(starter);
        setStdin("");
        lastSavedRef.current = { key, code: starter };
        setSaveState("saved");
        setNewLocalName("");
        setShowNewLocal(null);
        resetWorkflow(starter, true);
        if (isDsa) setVisConfig({ ...syncDsaConfig(created.fileName, created.fileName), autoPlay: false });
        setViewMode("code");
        setShowEditor(true);
        notify(`Created & saved: ${created.path}`);
      }
    } catch (err) {
      notify(err.message || "Create failed");
    }
  }

  async function handleDeleteLocalFile(entry) {
    if (!localFolder?.canWrite) return;
    try {
      await deleteLocalEntry(entry.parentHandle, entry.name);
      if (activeLocalPath === entry.path) {
        setActiveLocalPath("");
        setSaveState("idle");
      }
      await refreshLocalFolder();
      notify(`Deleted ${entry.name}`);
    } catch (err) {
      notify(err.message || "Delete failed");
    }
  }

  function backToEditor() {
    setShowEditor(true);
    setShowExplorer(true);
  }

  async function handleCreateFile(e) {
    e.preventDefault();
    const raw = newFileName.trim();
    if (!raw) return;
    const extMap = { c: "c", python: "py", java: "java", php: "php", r: "R", sql: "sql", bash: "sh", html: "html", asm8085: "asm" };
    const finalName = raw.includes(".") ? raw : `${raw}.${extMap[lab.default_lang] || "py"}`;
    const lang = guessLangFromFile(finalName, lab.default_lang);
    const starter = starterForLang(finalName, lang);
    const res = await API.saveFile({ labId: lab.id, filename: finalName, language: lang, code: starter });
    const files = res.customFiles || [];
    setCustomFiles(files);
    const created = files.find((f) => f.filename === res.filename);
    const key = created ? `file:${created.id}` : activeKey;
    if (created) setActiveKey(key);
    setActiveLocalPath("");
    setFilename(res.filename);
    setLanguage(lang);
    setCode(starter);
    setStdin("");
    lastSavedRef.current = { key, code: starter };
    setSaveState("saved");
    setNewFileName("");
    setShowNewFile(false);
    // Reset workflow cleanly for the new file across ALL 12 labs
    resetWorkflow(starter, true);
    if (isDsa) {
      setVisConfig({ ...syncDsaConfig(res.filename, res.filename), autoPlay: false });
    }
    setViewMode("code");
    setShowEditor(true);
    notify(`Created ${res.filename} (workflow reset)`);
  }

  async function handleSaveFile(silent = false) {
    try {
      setSaveState("saving");
      if (activeKey.startsWith("local:") && localFolder?.canWrite) {
        const entry = localFolder.entries.find((en) => en.kind === "file" && en.path === activeLocalPath);
        if (!entry) throw new Error("Local file not found");
        await writeLocalEntry(entry, code);
        lastSavedRef.current = { key: activeKey, code };
        setSaveState("saved");
        if (!silent) notify(`Saved to disk: ${entry.path}`);
        return;
      }

      const res = await API.saveFile({ labId: lab.id, filename, language, code });
      const files = res.customFiles || [];
      setCustomFiles(files);
      const savedEntry = files.find((f) => f.filename === res.filename);
      const nextKey = savedEntry ? `file:${savedEntry.id}` : activeKey;
      setActiveKey(nextKey);
      lastSavedRef.current = { key: nextKey, code };
      setSaveState("saved");
      if (!silent) notify(`Saved ${res.filename}`);
    } catch (err) {
      setSaveState("error");
      if (!silent) notify(`Save failed: ${err.message}`);
    }
  }

  saveFnRef.current = handleSaveFile;

  // VS Code-style Auto-Save (700ms debounce):
  // - Local folder files save directly to disk
  // - My Files save directly to SQLite backend
  useEffect(() => {
    if (!autoSave) return;
    const isSavable = (activeKey.startsWith("local:") && localFolder?.canWrite) || activeKey.startsWith("file:");
    if (!isSavable) return;
    if (lastSavedRef.current.key !== activeKey) return;
    if (lastSavedRef.current.code === code) return;

    setSaveState("dirty");
    clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      handleSaveFile(true);
    }, 700);
    return () => clearTimeout(autoSaveTimerRef.current);
  }, [code, activeKey, autoSave, localFolder]);

  async function handleDeleteFile(id) {
    await API.deleteFile(id);
    setCustomFiles((prev) => prev.filter((f) => f.id !== id));
    notify("File deleted");
  }

  function handleDownload() {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Clicking Run focuses cleanly on Workflow + Output for 8085/HTML, or Editor + Output for all other labs
  function focusRunOutput() {
    if (hasWorkflow) {
      setShowExplorer(false);
      setShowEditor(false);
      setShowWorkflow(true);
    } else {
      setShowWorkflow(false);
      setShowEditor(true);
    }
    setShowTerminal(true);
    setTermTab("TERMINAL");
  }

  async function executeCloudWithStdin(src, collectedStdin) {
    setAwaitingCloudInput(false);
    setPendingCloudCode(null);
    setBusy(true);
    startWorkflowAnim();
    try {
      const res = await API.runStart({ language, code: src, stdin: collectedStdin });
      clearStepTimer();
      const r = res.result || res;
      if (r.stdout) appendLog("out", r.stdout);
      if (r.stderr) appendLog("err", r.stderr);
      setOutput(r);
      setActiveStep(4);
      setPhase(r.ok ? "success" : "error");
    } catch (err) {
      clearStepTimer();
      const msg = err.response?.data?.error || err.message;
      appendLog("err", msg);
      setOutput({ ok: false, stdout: "", stderr: msg, engine: "API" });
      setPhase("error");
    } finally {
      setBusy(false);
    }
  }

  function startPollingSession(sid, engine) {
    sessionIdRef.current = sid;
    setSessionId(sid);
    cursorsRef.current = { out: 0, err: 0 };
    clearPollTimer();

    pollTimerRef.current = setInterval(async () => {
      if (sessionIdRef.current !== sid) {
        clearPollTimer();
        return;
      }
      try {
        const data = await API.runPoll(sid, cursorsRef.current.out, cursorsRef.current.err);
        if (data.stdoutChunk) appendLog("out", data.stdoutChunk);
        if (data.stderrChunk) appendLog("err", data.stderrChunk);
        cursorsRef.current = { out: data.outCursor ?? cursorsRef.current.out, err: data.errCursor ?? cursorsRef.current.err };

        if (data.done) {
          clearPollTimer();
          clearStepTimer();
          sessionIdRef.current = null;
          setSessionId(null);
          setBusy(false);
          const ok = (data.exitCode ?? 0) === 0;
          setOutput({
            ok,
            stdout: data.stdout || "",
            stderr: data.stderr || "",
            exitCode: data.exitCode,
            engine: data.engine || engine,
            durationMs: data.durationMs
          });
          setActiveStep(4);
          setPhase(ok ? "success" : "error");
        }
      } catch {
        clearPollTimer();
        clearStepTimer();
        sessionIdRef.current = null;
        setSessionId(null);
        setBusy(false);
      }
    }, 120);
  }

  async function handleSendTerminalInput(e, sendEof = false) {
    if (e) e.preventDefault();
    const val = termInput;

    // Case 1: Inline stdin prompt for Wandbox cloud language (C / C++ / PHP / R / Bash)
    if (awaitingCloudInput && pendingCloudCode !== null) {
      setTermInput("");
      if (val) appendLog("in", `${val}\n`);
      await executeCloudWithStdin(pendingCloudCode, val);
      return;
    }

    // Case 2: Live interactive running process (Python / Java / Node.js / local gcc/g++)
    if (sessionIdRef.current) {
      setTermInput("");
      appendLog("in", `${val}\n`);
      try {
        await API.runInput(sessionIdRef.current, val, sendEof);
      } catch (err) {
        appendLog("err", err.message || "Failed to send input");
      }
      setTimeout(() => termInputRef.current?.focus(), 20);
    }
  }

  function handleStopRun() {
    if (!sessionIdRef.current && !awaitingCloudInput) return;
    stopInteractive(true);
    clearStepTimer();
    setBusy(false);
    setPhase("idle");
    appendLog("sys", "\n[Stopped by user]\n");
  }

  async function handleRun(overrideCode) {
    const src = typeof overrideCode === "string" ? overrideCode : code;
    stopInteractive(true);
    setTermInput("");
    setTermLog([{ type: "cmd", text: cmdString }]);

    if (isDsa && viewMode === "visual") {
      setVisConfig(syncDsaConfig(filename, visConfig.title));
      setShowTerminal(true);
      setTermTab("TERMINAL");
    } else if (!isDsa) {
      focusRunOutput();
    } else {
      // DSA lab has no separate Workflow panel — show output in Terminal alongside editor
      setShowWorkflow(false);
      setShowTerminal(true);
      setTermTab("TERMINAL");
    }

    if (isHtml) {
      startWorkflowAnim();
      setPreviewDoc(src);
      setTimeout(() => {
        clearStepTimer();
        setPhase("success");
        setActiveStep(4);
        const msg = "HTML/CSS/JS rendered cleanly in live preview.";
        appendLog("out", msg);
        setOutput({ ok: true, stdout: msg, stderr: "", engine: "Browser Iframe", durationMs: 12 });
      }, 280);
      return;
    }

    if (is8085) {
      startWorkflowAnim();
      const result = runAll8085(src);
      setTimeout(() => {
        clearStepTimer();
        setSim85(result);
        const trace = result.trace.join("\n");
        appendLog("out", trace);
        setOutput({ ok: true, stdout: trace, stderr: "", engine: "Sim8085", durationMs: 8 });
        setPhase("success");
        setActiveStep(4);
      }, 260);
      return;
    }

    // For cloud-executed languages that need input and no stdin was pre-filled, prompt interactively right inside Terminal!
    const isCloudLang = ["c", "cpp", "php", "r", "bash"].includes(language);
    if (isCloudLang && !stdin.trim() && needsCloudInput(language, src)) {
      setPendingCloudCode(src);
      setAwaitingCloudInput(true);
      setPhase("running");
      setOutput(null);
      return;
    }

    setBusy(true);
    setOutput(null);
    startWorkflowAnim();
    try {
      const res = await API.runStart({ language, code: src, stdin });
      if (res.interactive && res.sessionId) {
        startPollingSession(res.sessionId, res.engine);
      } else {
        clearStepTimer();
        const r = res.result || res;
        if (r.stdout) appendLog("out", r.stdout);
        if (r.stderr) appendLog("err", r.stderr);
        setOutput(r);
        setActiveStep(4);
        setPhase(r.ok ? "success" : "error");
        setBusy(false);
      }
    } catch (err) {
      clearStepTimer();
      const msg = err.response?.data?.error || err.message;
      appendLog("err", msg);
      setOutput({ ok: false, stdout: "", stderr: msg, engine: "API" });
      setPhase("error");
      setBusy(false);
    }
  }

  function handleStep8085() {
    const lines = parse8085Program(code);
    const next = step8085(sim85, lines);
    const trace = next.trace.join("\n");
    setSim85(next);
    setPhase("success");
    setShowTerminal(true);
    setTermTab("TERMINAL");
    setTermLog([{ type: "cmd", text: cmdString }, { type: "out", text: trace }]);
    setOutput({ ok: true, stdout: trace, stderr: "", engine: "Sim8085 (Step)" });
  }

  async function handleSubmitRecord() {
    const outSummary = is8085
      ? `A=${hex2(sim85.regs.A)}H B=${hex2(sim85.regs.B)}H C=${hex2(sim85.regs.C)}H Mem=${JSON.stringify(sim85.memory)}`
      : output?.rows
        ? `${output.rows.length} row(s) returned`
        : isHtml
          ? "HTML Live Preview verified"
          : (output?.stdout || output?.stderr || "Submitted");

    const res = await API.submitRecord({ labId: lab.id, filename, language, code, outputText: outSummary });
    notify(res.message || "Record submitted to Staff!");
  }

  function handleEditorMount(editor, monaco) {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.onDidChangeCursorPosition((e) => {
      setCursorPos({ ln: e.position.lineNumber, col: e.position.column });
    });
  }

  const errCount = phase === "error" ? 1 : 0;
  const cmdString = (CMD_PREVIEW[language] || CMD_PREVIEW.python)(filename);
  const statusBarBg = phase === "error" ? "bg-rose-700" : phase === "success" ? "bg-emerald-700" : "bg-[#007acc]";
  const isRunOnlyView = !isDsa && hasWorkflow && viewMode === "code" && !showEditor && showWorkflow;

  // VS Code double-arrow drag handle helpers
  const HResizer = ({ onMouseDown, title }) => (
    <div
      onMouseDown={onMouseDown}
      title={title || "Drag to resize"}
      className="h-2 shrink-0 bg-[#1a2033] hover:bg-ice/70 border-y border-[#262d42] cursor-row-resize flex items-center justify-center group transition-colors"
    >
      <span className="w-10 h-0.5 rounded bg-slate-500 group-hover:bg-heavy" />
    </div>
  );

  const VResizer = ({ onMouseDown, title }) => (
    <div
      onMouseDown={onMouseDown}
      title={title || "Drag to resize"}
      className="w-1.5 shrink-0 bg-[#1a2033] hover:bg-ice/70 border-x border-[#262d42] cursor-col-resize flex items-center justify-center group transition-colors"
    >
      <span className="h-10 w-0.5 rounded bg-slate-500 group-hover:bg-heavy" />
    </div>
  );

  // Unified Terminal (output displays directly inside TERMINAL!)
  const terminalPanel = showTerminal && (
    <>
      <HResizer onMouseDown={startTerminalResize} title="Drag up/down to resize Terminal" />
      <section
        style={{ height: (showEditor || (!isDsa && hasWorkflow && showWorkflow) || (isDsa && viewMode === "visual")) ? `${terminalH}px` : undefined }}
        className={`${(showEditor || (!isDsa && hasWorkflow && showWorkflow) || (isDsa && viewMode === "visual")) ? "shrink-0" : "flex-1"} flex flex-col bg-[#0b0f19] min-h-[100px]`}
      >
        <div className="px-3 bg-[#101522] border-b border-[#262d42] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-4 text-[11px] font-mono uppercase tracking-wider">
            <button onClick={() => setTermTab("TERMINAL")} className={`py-2 border-b-2 ${termTab === "TERMINAL" ? "border-ice text-white font-bold" : "border-transparent text-slate-400 hover:text-slate-200"}`}>
              TERMINAL
            </button>
            <button onClick={() => setTermTab("PROBLEMS")} className={`py-2 border-b-2 ${termTab === "PROBLEMS" ? "border-ice text-white font-bold" : "border-transparent text-slate-400 hover:text-slate-200"}`}>
              PROBLEMS {errCount > 0 ? `(${errCount})` : ""}
            </button>
            <button onClick={() => setTermTab("INPUT")} className={`py-2 border-b-2 ${termTab === "INPUT" ? "border-ice text-white font-bold" : "border-transparent text-slate-400 hover:text-slate-200"}`}>
              INPUT (STDIN)
            </button>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono">
            {(sessionId || awaitingCloudInput) && (
              <button onClick={handleStopRun} className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold">
                ■ Stop
              </button>
            )}
            {output?.engine && <span className="hidden sm:inline text-ice">{output.engine}{output.durationMs !== undefined ? ` · ${output.durationMs}ms` : ""}</span>}
            <button onClick={() => { setOutput(null); setTermLog([]); }} className="px-1.5 py-0.5 rounded text-slate-400 hover:text-white hover:bg-[#232a3e]">Clear</button>
            <button onClick={() => setShowTerminal(false)} title="Hide Terminal (Ctrl+`)" className="px-1.5 py-0.5 rounded text-slate-400 hover:text-white hover:bg-[#232a3e] text-sm leading-none">×</button>
          </div>
        </div>

        <div
          className="flex-1 overflow-auto p-3 font-mono text-xs cursor-text"
          onClick={() => {
            if (termTab === "TERMINAL" && (sessionId || awaitingCloudInput)) {
              termInputRef.current?.focus();
            }
          }}
        >
          {termTab === "INPUT" ? (
            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Optional: pre-fill batch stdin values here (one per line). Or just click ▶ Run and type interactively right inside TERMINAL!"
              className="w-full h-full bg-[#141a29] border border-[#2d3650] rounded p-2 text-ice font-mono text-xs outline-none focus:border-ice resize-none"
            />
          ) : termTab === "PROBLEMS" ? (
            errCount === 0 ? (
              <div className="text-emerald-400">No problems detected in {filename}. ✓</div>
            ) : (
              <pre className="text-rose-300 whitespace-pre-wrap">{output?.stderr}</pre>
            )
          ) : (
            <div className="space-y-0.5 text-[13px] leading-relaxed">
              {termLog.length === 0 && !busy && !awaitingCloudInput ? (
                <div className="text-slate-300">
                  <span className="text-sky-400">PS R:\SAASC-VLab\{lab.id}&gt;</span>{" "}
                </div>
              ) : (
                <div className="whitespace-pre-wrap break-words">
                  {termLog.map((item, idx) => {
                    if (item.type === "cmd") {
                      return (
                        <div key={idx} className="mb-1 text-slate-300">
                          <span className="text-sky-400">PS R:\SAASC-VLab\{lab.id}&gt;</span>{" "}
                          <span className="text-slate-100">{item.text}</span>
                        </div>
                      );
                    }
                    if (item.type === "sys") return <div key={idx} className="text-slate-400">{item.text}</div>;
                    if (item.type === "in") return <span key={idx} className="text-white">{item.text}</span>;
                    if (item.type === "err") return <span key={idx} className="text-rose-400">{item.text}</span>;
                    return <span key={idx} className="text-emerald-300">{item.text}</span>;
                  })}
                </div>
              )}

              {/* Seamless normal terminal input (just type & press Enter) */}
              {(sessionId || awaitingCloudInput) && (
                <form onSubmit={(e) => handleSendTerminalInput(e, false)} className="flex items-start gap-1">
                  {awaitingCloudInput ? (
                    <textarea
                      ref={termInputRef}
                      rows={1}
                      value={termInput}
                      onChange={(e) => setTermInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendTerminalInput(e, false);
                        }
                      }}
                      placeholder="Enter input..."
                      className="flex-1 bg-transparent border-0 text-white font-mono text-[13px] outline-none resize-none placeholder:text-slate-500 p-0"
                    />
                  ) : (
                    <input
                      ref={termInputRef}
                      type="text"
                      value={termInput}
                      onChange={(e) => setTermInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.ctrlKey && e.key.toLowerCase() === "d") {
                          e.preventDefault();
                          handleSendTerminalInput(e, true);
                        }
                      }}
                      className="flex-1 bg-transparent border-0 text-white font-mono text-[13px] outline-none p-0 caret-white"
                      autoFocus
                    />
                  )}
                </form>
              )}

              {busy && !sessionId && !awaitingCloudInput && (
                <div className="text-slate-400">Running...</div>
              )}

              {!busy && !sessionId && !awaitingCloudInput && output && (
                <div className="pt-1 text-slate-300">
                  <span className="text-sky-400">PS R:\SAASC-VLab\{lab.id}&gt;</span>
                </div>
              )}
              <div ref={termEndRef} />
            </div>
          )}
        </div>
      </section>
    </>
  );

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] bg-[#0d111a] text-slate-200 overflow-hidden relative">
      {/* Transparent overlay during drag so iframe/Monaco never swallows mousemove */}
      {dragging && (
        <div
          className="fixed inset-0 z-50"
          style={{ cursor: dragging === "x" ? "col-resize" : "row-resize" }}
        />
      )}

      <style>{`
        .cvlab-line-ok { background: rgba(16, 185, 129, 0.18) !important; border-left: 3px solid #22c55e; }
        .cvlab-line-err { background: rgba(244, 63, 94, 0.2) !important; border-left: 3px solid #ef4444; }
        .cvlab-line-run { background: rgba(245, 158, 11, 0.18) !important; border-left: 3px solid #f59e0b; }
      `}</style>

      {/* Top VS Code Title Bar */}
      <div className="h-10 bg-[#141926] border-b border-[#262d42] px-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 mr-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
          <button onClick={onBack} className="px-2 py-0.5 rounded bg-[#232a3e] hover:bg-[#313b56] text-[11px] font-bold text-slate-200 shrink-0">
            ← Labs
          </button>
          <span className="text-xs font-mono text-slate-300 truncate">
            {filename} — <strong className="text-white">{lab.title}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {toast && <span className="hidden xl:inline-block px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-bold">{toast}</span>}

          {/* Show / Hide Panel Toggles */}
          {viewMode !== "quiz" && (
            <div className="hidden md:inline-flex items-center gap-1 mr-1">
              <button onClick={() => setShowExplorer((v) => !v)} title="Show / Hide Files (Ctrl+B)" className={`px-2 py-1 rounded text-[11px] font-bold border ${showExplorer ? "bg-[#232a3e] border-ice text-ice" : "border-[#2a3248] text-slate-400 hover:text-white"}`}>
                Files
              </button>
              {viewMode === "code" && (
                <>
                  <button onClick={() => setShowEditor((v) => !v)} title="Show / Hide Editor" className={`px-2 py-1 rounded text-[11px] font-bold border ${showEditor ? "bg-[#232a3e] border-ice text-ice" : "border-[#2a3248] text-slate-400 hover:text-white"}`}>
                    Editor
                  </button>
                  {showWorkflowButton && (
                    <button onClick={() => setShowWorkflow((v) => !v)} title="Show / Hide Workflow" className={`px-2 py-1 rounded text-[11px] font-bold border ${showWorkflow ? "bg-[#232a3e] border-emerald-400 text-emerald-300" : "border-[#2a3248] text-slate-400 hover:text-white"}`}>
                      Workflow
                    </button>
                  )}
                </>
              )}
              <button onClick={() => setShowTerminal((v) => !v)} title="Show / Hide Terminal (Ctrl+`)" className={`px-2 py-1 rounded text-[11px] font-bold border ${showTerminal ? "bg-[#232a3e] border-ice text-ice" : "border-[#2a3248] text-slate-400 hover:text-white"}`}>
                Terminal
              </button>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="inline-flex bg-[#1f2639] p-0.5 rounded-md text-[11px]">
            {isDsa && (
              <button onClick={() => setViewMode("visual")} className={`px-2.5 py-0.5 rounded font-bold ${viewMode === "visual" ? "bg-ice text-heavy" : "text-slate-300"}`}>Workflow</button>
            )}
            <button onClick={() => { setViewMode("code"); setShowEditor(true); }} className={`px-2.5 py-0.5 rounded font-bold ${viewMode === "code" ? "bg-violet text-white" : "text-slate-300"}`}>Code</button>
            <button onClick={() => setViewMode("quiz")} className={`px-2.5 py-0.5 rounded font-bold ${viewMode === "quiz" ? "bg-violet text-white" : "text-slate-300"}`}>Quiz (20)</button>
          </div>

          {viewMode === "code" && isRunOnlyView && (
            <button onClick={backToEditor} className="px-3 py-1 rounded bg-ice text-heavy text-[11px] font-extrabold hover:opacity-90">
              ← Back to Editor
            </button>
          )}

          {viewMode === "code" && (
            <>
              <button onClick={handleDownload} className="hidden lg:inline-block px-2.5 py-1 rounded bg-[#232a3e] hover:bg-[#313b56] text-[11px] font-semibold">Download</button>
              <button onClick={() => handleSaveFile(false)} className="px-2.5 py-1 rounded bg-lilac text-heavy text-[11px] font-bold">Save</button>
              {user?.role === "student" && (
                <button onClick={handleSubmitRecord} className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-600 text-black text-[11px] font-extrabold">Submit</button>
              )}
              <button onClick={() => handleRun()} disabled={busy} className="px-3.5 py-1 rounded bg-violet hover:opacity-90 text-white text-[11px] font-extrabold disabled:opacity-50">
                {busy ? "Running..." : isHtml ? "▶ Preview" : "▶ Run"}
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === "quiz" ? (
        <div className="flex-1 overflow-auto bg-freeze text-heavy">
          <QuizPanel lab={lab} />
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Far-Left VS Code Activity Rail */}
          <nav className="w-11 shrink-0 bg-[#101522] border-r border-[#262d42] flex flex-col items-center py-2.5 gap-2">
            <button onClick={() => setShowExplorer((v) => !v)} title="Show/Hide Files (Ctrl+B)" className={`w-8 h-8 rounded-lg grid place-items-center text-sm ${showExplorer ? "bg-[#232a3e] text-white border-l-2 border-ice" : "text-slate-400 hover:text-white"}`}>
              📁
            </button>
            <button
              onClick={() => {
                if (viewMode !== "code") {
                  setViewMode("code");
                  setShowEditor(true);
                } else {
                  setShowEditor((v) => !v);
                }
              }}
              title="Open / Show / Hide Code Editor"
              className={`w-8 h-8 rounded-lg grid place-items-center text-xs font-mono font-bold ${showEditor && viewMode === "code" ? "bg-[#232a3e] text-ice border-l-2 border-ice" : "text-slate-400 hover:text-white"}`}
            >
              {"{}"}
            </button>
            {(isDsa || showWorkflowButton) && (
              <button
                onClick={() => {
                  if (isDsa) {
                    setViewMode("visual");
                  } else if (viewMode !== "code") {
                    setViewMode("code");
                    setShowWorkflow(true);
                  } else {
                    setShowWorkflow((v) => !v);
                  }
                }}
                title={isDsa ? "Open DSA Workflow" : "Show/Hide Workflow"}
                className={`w-8 h-8 rounded-lg grid place-items-center text-sm ${(isDsa ? viewMode === "visual" : showWorkflow) ? "bg-[#232a3e] text-emerald-300 border-l-2 border-emerald-400" : "text-slate-400 hover:text-white"}`}
              >
                ⚡
              </button>
            )}
            <button onClick={() => setShowTerminal((v) => !v)} title="Show/Hide Terminal (Ctrl+`)" className={`w-8 h-8 rounded-lg grid place-items-center text-xs font-mono font-bold ${showTerminal ? "bg-[#232a3e] text-ice border-l-2 border-ice" : "text-slate-400 hover:text-white"}`}>
              &gt;_
            </button>
            <button onClick={() => handleRun()} title="Run Program" className="w-8 h-8 rounded-lg grid place-items-center text-sm text-emerald-400 hover:bg-[#232a3e]">
              ▶
            </button>
            <button onClick={() => { setShowTerminal(true); setTermTab("INPUT"); }} title="Program Stdin" className="w-8 h-8 rounded-lg grid place-items-center text-sm text-slate-400 hover:text-white hover:bg-[#232a3e]">
              ⌨
            </button>
            <button onClick={() => setViewMode("quiz")} title="Quiz (20 MCQs)" className="w-8 h-8 rounded-lg grid place-items-center text-sm text-lilac hover:bg-[#232a3e] mt-auto">
              ?
            </button>
          </nav>

          {/* Resizable Files Explorer Sidebar */}
          {showExplorer && (
            <>
              <aside style={{ width: `${explorerW}px` }} className="shrink-0 bg-[#111624] overflow-y-auto p-2.5 flex flex-col gap-3">
                {/* System Local Folder Section (VS Code Open Folder + Auto-Save) */}
                <div className="border-b border-[#262d42] pb-2.5">
                  {!localFolder ? (
                    <button
                      onClick={handleOpenFolder}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-[#1c2438] hover:bg-[#27324d] border border-ice/40 text-ice text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                      title="Open any folder from your computer with Auto-Save"
                    >
                      <span>📂</span> Open Folder
                    </button>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1 px-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-ice truncate" title={localFolder.name}>
                          📂 {localFolder.name}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {localFolder.canWrite && (
                            <>
                              <button onClick={() => setShowNewLocal(showNewLocal === "file" ? null : "file")} title="New File in Folder" className="px-1 py-0.5 rounded hover:bg-[#232a3e] text-[10px] font-bold text-slate-300">+F</button>
                              <button onClick={() => setShowNewLocal(showNewLocal === "folder" ? null : "folder")} title="New Subfolder" className="px-1 py-0.5 rounded hover:bg-[#232a3e] text-[10px] font-bold text-slate-300">+D</button>
                              <button onClick={() => refreshLocalFolder()} title="Refresh Folder" className="px-1 py-0.5 rounded hover:bg-[#232a3e] text-[11px] text-slate-300">↻</button>
                            </>
                          )}
                          <button onClick={() => { setLocalFolder(null); setActiveLocalPath(""); setShowNewLocal(null); }} title="Close Folder" className="px-1 py-0.5 rounded hover:bg-[#232a3e] text-xs text-slate-400 hover:text-white">×</button>
                        </div>
                      </div>

                      {!localFolder.canWrite && (
                        <div className="text-[10px] text-amber-300 px-1">Read-only mode (use Chrome/Edge for disk auto-save)</div>
                      )}

                      {showNewLocal && (
                        <form onSubmit={handleCreateLocalItem} className="flex gap-1 px-0.5 py-1">
                          <input
                            value={newLocalName}
                            onChange={(e) => setNewLocalName(e.target.value)}
                            placeholder={showNewLocal === "folder" ? "folder_name" : "script.py"}
                            className="flex-1 min-w-0 bg-[#0b0f19] border border-[#2f3852] rounded px-2 py-1 text-xs font-mono text-white"
                            autoFocus
                          />
                          <button type="submit" className="px-2 py-1 rounded bg-ice text-heavy text-[11px] font-bold">Add</button>
                        </form>
                      )}

                      <div className="max-h-44 overflow-y-auto space-y-0.5">
                        {localFolder.entries.length === 0 ? (
                          <p className="text-[11px] text-slate-500 px-1">Empty folder. Click +F to create a file.</p>
                        ) : localFolder.entries.map((entry) =>
                          entry.kind === "directory" ? (
                            <div
                              key={entry.path}
                              style={{ paddingLeft: `${8 + entry.depth * 10}px` }}
                              className="py-0.5 text-[11px] font-mono text-slate-400 truncate"
                            >
                              📁 {entry.name}
                            </div>
                          ) : (
                            <div
                              key={entry.path}
                              onClick={() => handleLoadLocalFile(entry)}
                              style={{ paddingLeft: `${8 + entry.depth * 10}px` }}
                              className={`flex items-center justify-between pr-1.5 py-1 rounded text-xs font-mono cursor-pointer ${activeKey === `local:${entry.path}` ? "bg-ice/20 border border-ice/60 text-white" : "text-slate-300 hover:bg-[#1c2336]"}`}
                            >
                              <span className="truncate">{entry.name}</span>
                              {localFolder.canWrite && (
                                <button onClick={(e) => { e.stopPropagation(); handleDeleteLocalFile(entry); }} className="opacity-60 hover:opacity-100 hover:text-rose-400 ml-1">×</button>
                              )}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between px-1 mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">My Files</span>
                    <button onClick={() => setShowNewFile((v) => !v)} className="text-[10px] font-bold px-2 py-0.5 rounded bg-violet text-white">+ New</button>
                  </div>
                  {showNewFile && (
                    <form onSubmit={handleCreateFile} className="mb-2 flex gap-1">
                      <input value={newFileName} onChange={(e) => setNewFileName(e.target.value)} placeholder="prog.py" className="flex-1 min-w-0 bg-[#0b0f19] border border-[#2f3852] rounded px-2 py-1 text-xs font-mono text-white" />
                      <button type="submit" className="px-2 py-1 rounded bg-ice text-heavy text-[11px] font-bold">Add</button>
                    </form>
                  )}
                  {customFiles.length === 0 ? (
                    <p className="text-[11px] text-slate-500 px-1">Click + New to create a file.</p>
                  ) : customFiles.map((f) => (
                    <div key={f.id} onClick={() => loadCustomFile(f)} className={`flex items-center justify-between px-2 py-1 rounded text-xs font-mono cursor-pointer mb-0.5 ${activeKey === `file:${f.id}` ? "bg-violet/30 border border-violet text-white" : "text-slate-300 hover:bg-[#1c2336]"}`}>
                      <span className="truncate">{f.filename}</span>
                      <button onClick={(e) => { e.stopPropagation(); handleDeleteFile(f.id); }} className="opacity-70 hover:text-rose-400 ml-1">×</button>
                    </div>
                  ))}
                </div>

                <div className="border-t border-[#262d42] pt-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">10 Basic Programs</div>
                  <div className="space-y-0.5">
                    {programs.map((p) => (
                      <button key={p.id} onClick={() => loadProgram(p)} className={`w-full text-left px-2 py-1.5 rounded text-xs leading-snug ${activeKey === `prog:${p.id}` ? "bg-violet text-white font-bold" : "text-slate-300 hover:bg-[#1c2336]"}`}>
                        {p.title}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
              <VResizer onMouseDown={startExplorerResize} title="Drag left/right to resize Files Explorer" />
            </>
          )}

          {/* Main Area */}
          {isDsa && viewMode === "visual" ? (
            /* DSA Full-Width Animated Visualizer (NO right-side code panel!) */
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              <div className="flex-1 overflow-auto bg-freeze text-heavy">
                <DSAVisualizer key={workflowResetKey} initialMode={visConfig.mode} initialAlgo={visConfig.algo} autoPlay={visConfig.autoPlay} activeTitle={visConfig.title} />
              </div>
              {terminalPanel}
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              {/* Editor Tab Bar + Editor (Hidden automatically on Run so ONLY Workflow + Output show!) */}
              {showEditor && (
                <>
                  <div className="bg-[#141926] border-b border-[#262d42] px-3 flex items-center justify-between h-8 shrink-0">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="px-2.5 py-1 rounded-t bg-[#0f1320] border-t-2 border-ice text-amber-300 font-bold">
                        {language.toUpperCase()} {filename}
                      </span>
                      <span className="hidden sm:inline text-slate-500 text-[11px]">{activeLocalPath ? `${localFolder?.name}/${activeLocalPath}` : `${lab.id} > ${filename}`}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-[11px] font-mono ${saveState === "saving" ? "text-amber-300" : saveState === "saved" ? "text-emerald-400" : saveState === "dirty" ? "text-amber-300" : saveState === "error" ? "text-rose-400" : "text-slate-500"}`}>
                        {saveState === "saving" ? "Saving..." : saveState === "saved" ? "✓ Auto-saved" : saveState === "dirty" ? "● Unsaved" : saveState === "error" ? "✗ Save failed" : ""}
                      </span>
                      <span className={`text-[11px] font-mono font-bold ${phase === "success" ? "text-emerald-400" : phase === "error" ? "text-rose-400" : phase === "running" ? "text-amber-300" : "text-slate-500"}`}>
                        {phase === "success" ? "● Passed" : phase === "error" ? "● Error" : phase === "running" ? "● Running" : "● Ready"}
                      </span>
                    </div>
                  </div>
                  <section className="flex-1 min-h-[140px] bg-[#0f1320]">
                    <Editor
                      height="100%"
                      language={MONACO_MAP[language] || "plaintext"}
                      theme="vs-dark"
                      value={code}
                      onChange={(v) => setCode(v ?? "")}
                      onMount={handleEditorMount}
                      options={{ fontSize: 15, minimap: { enabled: false }, wordWrap: "on", automaticLayout: true, scrollBeyondLastLine: false, padding: { top: 10 } }}
                    />
                  </section>
                </>
              )}

              {/* Resizable Workflow Panel (8085 Workflow & HTML Live Preview only; DSA uses its Workflow tab!) */}
              {!isDsa && hasWorkflow && showWorkflow && (
                <>
                  {showEditor && <HResizer onMouseDown={startWorkflowResize} title="Drag up/down to resize Workflow Panel" />}
                  <section
                    style={showEditor ? { height: `${workflowH}px` } : undefined}
                    className={`${showEditor ? "shrink-0" : "flex-1"} min-h-[140px] overflow-hidden`}
                  >
                    <WorkflowPanel
                      key={workflowResetKey}
                      language={language}
                      code={code}
                      stdin={stdin}
                      phase={phase}
                      activeStep={activeStep}
                      output={output}
                      previewDoc={previewDoc}
                      sim85={sim85}
                      onStep8085={handleStep8085}
                      onRunAll8085={() => handleRun()}
                      onReset8085={() => { setSim85(createInitial8085()); setPhase("idle"); setOutput(null); }}
                      onQuickSql={(q) => { setCode(q); handleRun(q); }}
                    />
                  </section>
                </>
              )}

              {/* Empty state hint if user hid all panels */}
              {!showEditor && (!hasWorkflow || !showWorkflow) && !showTerminal && (
                <div className="flex-1 grid place-items-center text-slate-400 text-sm gap-3 p-6 text-center">
                  <div>
                    <p className="mb-3">All panels are hidden.</p>
                    <button onClick={backToEditor} className="px-4 py-2 rounded-full bg-violet text-white text-xs font-bold">
                      Open Editor
                    </button>
                  </div>
                </div>
              )}

              {/* Resizable Unified Terminal (includes Output!) */}
              {terminalPanel}
            </div>
          )}
        </div>
      )}

      {/* Bottom VS Code Status Bar */}
      <footer className={`h-6 ${statusBarBg} text-white px-3 text-[11px] font-mono flex items-center justify-between shrink-0 transition-colors`}>
        <div className="flex items-center gap-3">
          <span>⑂ main</span>
          <button onClick={() => { setShowTerminal(true); setTermTab("PROBLEMS"); }} className="hover:underline">⊗ {errCount}</button>
          <button onClick={() => setShowExplorer((v) => !v)} className="hidden sm:inline hover:underline">{showExplorer ? "Hide Files" : "Show Files"}</button>
          <button onClick={() => setShowTerminal((v) => !v)} className="hidden sm:inline hover:underline">{showTerminal ? "Hide Terminal" : "Show Terminal"}</button>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoSave((v) => !v)}
            title="Toggle Auto-Save (disk files & My Files)"
            className="hover:underline font-bold"
          >
            Auto Save: {autoSave ? "ON" : "OFF"}
          </button>
          <span>Ln {cursorPos.ln}, Col {cursorPos.col}</span>
          <span className="hidden sm:inline">UTF-8</span>
          <span className="uppercase font-bold">{language}</span>
        </div>
      </footer>
    </div>
  );
}
