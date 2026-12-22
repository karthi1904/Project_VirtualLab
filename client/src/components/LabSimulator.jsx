// client/src/components/LabSimulator.jsx
// Interactive W3Schools-style Lab Simulator for all 10 CS labs:
// - 10 Basic Programs + Student Custom Files (+ New File, Save, Delete, Download)
// - Right-pane Simulator adapts automatically:
//   * HTML/Web      -> Live iframe preview
//   * SQL           -> Real SQLite table viewer
//   * 8085 Assembly -> Registers (A..L), Flags (Z,S,P,CY), Memory & Step/Run
//   * Linux Bash    -> Styled dark terminal console
//   * Other langs   -> Stdin + Output console

import React, { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";
import { API } from "../api";
import { createInitial8085, hex2, parse8085Program, runAll8085, step8085 } from "../utils/sim8085";
import DSAVisualizer from "./DSAVisualizer";
import QuizPanel from "./QuizPanel";

const MONACO_MAP = {
  c: "c", cpp: "cpp", java: "java", python: "python",
  javascript: "javascript", php: "php", r: "r", sql: "sql",
  bash: "shell", html: "html", asm8085: "plaintext"
};

function guessLangFromFile(name, fallback) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  const map = {
    c: "c", cpp: "cpp", java: "java", py: "python", js: "javascript",
    php: "php", r: "r", sql: "sql", sh: "bash", html: "html", asm: "asm8085"
  };
  return map[ext] || fallback || "python";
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
  const [toast, setToast] = useState("");
  const [newFileName, setNewFileName] = useState("");
  const [showNewFile, setShowNewFile] = useState(false);
  const [viewMode, setViewMode] = useState("code"); // code | visual | quiz
  const [visConfig, setVisConfig] = useState({ mode: "sort", algo: "bubble", autoPlay: false });

  const isHtml = language === "html";
  const isSql = language === "sql";
  const is8085 = language === "asm8085";
  const isBash = language === "bash";
  const isDsa = lab.mode === "dsa";

  function syncDsaConfig(fname) {
    const f = String(fname || "").toLowerCase();
    if (f.includes("selection")) return { mode: "sort", algo: "selection", autoPlay: true };
    if (f.includes("insertion")) return { mode: "sort", algo: "insertion", autoPlay: true };
    if (f.includes("merge")) return { mode: "sort", algo: "merge", autoPlay: true };
    if (f.includes("quick")) return { mode: "sort", algo: "quick", autoPlay: true };
    if (f.includes("bst")) return { mode: "bst", algo: "bubble", autoPlay: false };
    if (f.includes("bfs") || f.includes("dfs")) return { mode: "graph", algo: "bubble", autoPlay: false };
    return { mode: "sort", algo: "bubble", autoPlay: true };
  }

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  useEffect(() => {
    let cancel = false;
    API.getLabPrograms(lab.id).then((data) => {
      if (cancel) return;
      setPrograms(data.programs || []);
      setCustomFiles(data.customFiles || []);
      const first = data.programs?.[0];
      if (first) {
        setActiveKey(`prog:${first.id}`);
        setFilename(first.filename);
        setLanguage(first.language);
        setCode(first.starter_code);
        setStdin(first.sample_stdin || "");
        setPreviewDoc(first.starter_code);
      }
      setOutput(null);
      setSim85(createInitial8085());
    });
    return () => { cancel = true; };
  }, [lab.id]);

  function loadProgram(p) {
    setActiveKey(`prog:${p.id}`);
    setFilename(p.filename);
    setLanguage(p.language);
    setCode(p.starter_code);
    setStdin(p.sample_stdin || "");
    setPreviewDoc(p.starter_code);
    setOutput(null);
    setSim85(createInitial8085());
  }

  function loadCustomFile(f) {
    setActiveKey(`file:${f.id}`);
    setFilename(f.filename);
    setLanguage(f.language);
    setCode(f.code);
    setPreviewDoc(f.code);
    setOutput(null);
    setSim85(createInitial8085());
  }

  async function handleCreateFile(e) {
    e.preventDefault();
    const raw = newFileName.trim();
    if (!raw) return;
    const extMap = { c: "c", python: "py", java: "java", php: "php", r: "R", sql: "sql", bash: "sh", html: "html", asm8085: "asm" };
    const finalName = raw.includes(".") ? raw : `${raw}.${extMap[lab.default_lang] || "py"}`;
    const lang = guessLangFromFile(finalName, lab.default_lang);
    const starter = `// Custom file: ${finalName}\n`;
    const res = await API.saveFile({ labId: lab.id, filename: finalName, language: lang, code: starter });
    setCustomFiles(res.customFiles || []);
    setFilename(res.filename);
    setLanguage(lang);
    setCode(starter);
    setNewFileName("");
    setShowNewFile(false);
    notify(`Created ${res.filename}`);
  }

  async function handleSaveFile() {
    const res = await API.saveFile({ labId: lab.id, filename, language, code });
    setCustomFiles(res.customFiles || []);
    notify(`Saved ${res.filename}`);
  }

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

  async function handleRun() {
    if (isHtml) {
      setPreviewDoc(code);
      notify("Live preview updated");
      return;
    }
    if (isDsa) {
      setVisConfig(syncDsaConfig(filename));
    }
    if (is8085) {
      const result = runAll8085(code);
      setSim85(result);
      setOutput({ ok: true, stdout: result.trace.join("\n"), stderr: "" });
      return;
    }
    setBusy(true);
    setOutput(null);
    try {
      const res = await API.runCode({ language, code, stdin, filename });
      setOutput(res);
    } catch (err) {
      setOutput({ ok: false, stdout: "", stderr: err.response?.data?.error || err.message });
    } finally {
      setBusy(false);
    }
  }

  function handleStep8085() {
    const lines = parse8085Program(code);
    const next = step8085(sim85, lines);
    setSim85(next);
    setOutput({ ok: true, stdout: next.trace.join("\n"), stderr: "" });
  }

  async function handleSubmitRecord() {
    const outSummary = is8085
      ? `A=${hex2(sim85.regs.A)}H B=${hex2(sim85.regs.B)}H C=${hex2(sim85.regs.C)}H Mem=${JSON.stringify(sim85.memory)}`
      : isSql && output?.rows
        ? `${output.rows.length} row(s) returned`
        : isHtml
          ? "HTML Live Preview verified"
          : (output?.stdout || output?.stderr || "Submitted");

    const res = await API.submitRecord({
      labId: lab.id,
      filename,
      language,
      code,
      outputText: outSummary
    });
    notify(res.message || "Record submitted to Staff!");
  }

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] bg-freeze">
      {/* Simulator Top Bar */}
      <div className="bg-heavy text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-xs font-bold">
            ← Labs
          </button>
          <div>
            <div className="text-sm font-extrabold">{lab.title}</div>
            <div className="text-[11px] text-ice">{lab.degree} · {lab.semester}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-white/15 p-0.5 rounded-full text-xs">
            <button onClick={() => setViewMode("code")} className={`px-3 py-1 rounded-full font-bold ${viewMode === "code" ? "bg-white text-heavy" : "text-white"}`}>Code</button>
            {isDsa && (
              <button onClick={() => setViewMode("visual")} className={`px-3 py-1 rounded-full font-bold ${viewMode === "visual" ? "bg-ice text-heavy" : "text-white"}`}>Animator</button>
            )}
            <button onClick={() => setViewMode("quiz")} className={`px-3 py-1 rounded-full font-bold ${viewMode === "quiz" ? "bg-lilac text-heavy" : "text-white"}`}>Quiz (20)</button>
          </div>
          {toast && <span className="px-2.5 py-1 rounded-full bg-ice text-heavy text-xs font-bold">{toast}</span>}
          {viewMode === "code" && (
            <>
              <button onClick={handleDownload} className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold">
                Download
              </button>
              <button onClick={handleSaveFile} className="px-3 py-1 rounded-full bg-lilac text-heavy text-xs font-bold">
                Save File
              </button>
              {user?.role === "student" && (
                <button onClick={handleSubmitRecord} className="px-3.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600">
                  Submit Record
                </button>
              )}
              <button
                onClick={handleRun}
                disabled={busy}
                className="px-4 py-1 rounded-full bg-violet text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Running..." : isHtml ? "Preview »" : is8085 ? "Run 8085 »" : "Run »"}
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === "quiz" ? (
        <div className="flex-1 overflow-auto bg-freeze">
          <QuizPanel lab={lab} />
        </div>
      ) : viewMode === "visual" && isDsa ? (
        <div className="flex-1 overflow-auto bg-freeze">
          <DSAVisualizer initialMode={visConfig.mode} initialAlgo={visConfig.algo} autoPlay={visConfig.autoPlay} />
        </div>
      ) : (
      /* Main 3-Pane Simulator: Files | Monaco Editor | Interactive Output/Simulator */
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Sidebar: 10 Basic Programs + Custom Files */}
        <aside className="lg:col-span-2 bg-white border-r border-slate-300 overflow-y-auto p-2.5 flex flex-col gap-3">
          <div>
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">My Files</span>
              <button
                onClick={() => setShowNewFile((v) => !v)}
                className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet text-white"
              >
                + New
              </button>
            </div>

            {showNewFile && (
              <form onSubmit={handleCreateFile} className="mb-2 flex gap-1">
                <input
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="my_prog.py"
                  className="flex-1 min-w-0 border border-slate-300 rounded px-2 py-1 text-xs font-mono"
                />
                <button type="submit" className="px-2 py-1 rounded bg-heavy text-white text-xs font-bold">Add</button>
              </form>
            )}

            {customFiles.length === 0 ? (
              <p className="text-[11px] text-slate-400 px-1">Click + New to code your own file.</p>
            ) : (
              customFiles.map((f) => (
                <div
                  key={f.id}
                  onClick={() => loadCustomFile(f)}
                  className={`flex items-center justify-between px-2 py-1.5 rounded text-xs font-mono cursor-pointer mb-0.5 ${
                    activeKey === `file:${f.id}` ? "bg-violet text-white font-bold" : "hover:bg-freeze text-heavy"
                  }`}
                >
                  <span className="truncate">{f.filename}</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteFile(f.id); }}
                    className="opacity-70 hover:opacity-100 ml-1"
                    title="Delete"
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-200 pt-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-1 mb-1.5">
              10 Basic Programs
            </div>
            <div className="space-y-0.5">
              {programs.map((p) => (
                <button
                  key={p.id}
                  onClick={() => loadProgram(p)}
                  className={`w-full text-left px-2 py-1.5 rounded text-xs leading-snug ${
                    activeKey === `prog:${p.id}` ? "bg-violet text-white font-bold" : "hover:bg-freeze text-heavy"
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* DSA Lab Custom Layout: Files (Left) | Animation (Center) | Editor (Right) | Output Console (Bottom) */}
        {isDsa ? (
          <div className="lg:col-span-10 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
              {/* Center: Animated DSA Visualizer */}
              <section className="lg:col-span-7 overflow-auto bg-freeze/60 border-b lg:border-b-0 lg:border-r border-slate-300 min-h-[340px]">
                <DSAVisualizer initialMode={visConfig.mode} initialAlgo={visConfig.algo} autoPlay={visConfig.autoPlay} />
              </section>

              {/* Right: Monaco Code Editor */}
              <section className="lg:col-span-5 flex flex-col min-h-[300px]">
                <div className="px-3 py-1.5 bg-[#2d2f3f] text-freeze text-xs font-mono flex items-center justify-between">
                  <span>{filename}</span>
                  <span className="text-ice uppercase font-bold">{language}</span>
                </div>
                <div className="flex-1 min-h-0">
                  <Editor
                    height="100%"
                    language={MONACO_MAP[language] || "plaintext"}
                    theme="vs-dark"
                    value={code}
                    onChange={(v) => setCode(v ?? "")}
                    options={{
                      fontSize: 13.5,
                      minimap: { enabled: false },
                      wordWrap: "on",
                      automaticLayout: true,
                      scrollBeyondLastLine: false
                    }}
                  />
                </div>
              </section>
            </div>

            {/* Bottom: Full-Width Output Console */}
            <section className="h-36 shrink-0 flex flex-col border-t border-slate-300">
              <div className="px-3 py-1 bg-[#232533] text-ice text-[11px] font-mono flex items-center justify-between">
                <span>Output Console</span>
                {output?.engine && <span className="text-lilac">{output.engine}{output.durationMs !== undefined ? ` · ${output.durationMs}ms` : ""}</span>}
              </div>
              <pre className="flex-1 bg-[#1e202d] text-freeze p-3 text-xs font-mono overflow-auto whitespace-pre-wrap">
                {busy ? "Running..." : output ? (
                  <>
                    {output.stdout && <span>{output.stdout}</span>}
                    {output.stderr && <span className="text-rose-300 block mt-1">{output.stderr}</span>}
                    {!output.stdout && !output.stderr && "(Program finished with no output)"}
                  </>
                ) : "Click \"Run »\" to execute code & animate the DSA diagram in the center!"}
              </pre>
            </section>
          </div>
        ) : (
        <>
        {/* Center: Monaco Editor */}
        <section className="lg:col-span-5 flex flex-col border-r border-slate-300 min-h-[340px]">
          <div className="px-3 py-1.5 bg-[#2d2f3f] text-freeze text-xs font-mono flex items-center justify-between">
            <span>{filename}</span>
            <span className="text-ice uppercase font-bold">{language}</span>
          </div>
          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              language={MONACO_MAP[language] || "plaintext"}
              theme="vs-dark"
              value={code}
              onChange={(v) => setCode(v ?? "")}
              options={{
                fontSize: 13.5,
                minimap: { enabled: false },
                wordWrap: "on",
                automaticLayout: true,
                scrollBeyondLastLine: false
              }}
            />
          </div>
        </section>

        {/* Right: Specialized Simulator Pane */}
        <section className="lg:col-span-5 flex flex-col bg-white min-h-[340px] overflow-auto">
          {isHtml ? (
            <>
              <div className="px-3 py-1.5 bg-freeze border-b border-slate-200 text-xs font-bold text-heavy">
                Live Web Browser Preview
              </div>
              <iframe title="Live Preview" srcDoc={previewDoc} sandbox="allow-scripts" className="flex-1 w-full bg-white" />
            </>
          ) : is8085 ? (
            <div className="p-3 space-y-3 bg-freeze/60 flex-1 overflow-auto">
              <div className="flex items-center justify-between">
                <strong className="text-xs uppercase tracking-wider text-heavy">Intel 8085 Simulator</strong>
                <div className="flex gap-1.5">
                  <button onClick={handleStep8085} className="px-2.5 py-1 rounded bg-heavy text-white text-xs font-bold">Step</button>
                  <button onClick={handleRun} className="px-2.5 py-1 rounded bg-violet text-white text-xs font-bold">Run All</button>
                  <button onClick={() => setSim85(createInitial8085())} className="px-2.5 py-1 rounded bg-white border border-slate-300 text-xs font-bold">Reset</button>
                </div>
              </div>

              {/* Registers */}
              <div className="grid grid-cols-4 gap-2">
                {Object.entries(sim85.regs).map(([r, v]) => (
                  <div key={r} className="bg-white border border-slate-300 rounded-lg p-2 text-center">
                    <div className="text-[10px] font-bold text-slate-500">REG {r}</div>
                    <div className="font-mono text-base font-extrabold text-violet">{hex2(v)}H</div>
                  </div>
                ))}
                <div className="bg-heavy text-white rounded-lg p-2 text-center">
                  <div className="text-[10px] text-ice font-bold">PC</div>
                  <div className="font-mono text-base font-extrabold">{sim85.pc}</div>
                </div>
              </div>

              {/* Flags */}
              <div className="grid grid-cols-4 gap-2">
                {Object.entries(sim85.flags).map(([f, v]) => (
                  <div key={f} className={`rounded-lg py-1.5 text-center font-mono text-xs font-bold border ${v ? "bg-violet text-white border-violet" : "bg-white text-slate-500 border-slate-300"}`}>
                    {f} = {v}
                  </div>
                ))}
              </div>

              {/* Memory */}
              <div className="bg-white border border-slate-300 rounded-lg p-2.5">
                <div className="text-[11px] font-bold text-heavy mb-1">Memory Locations</div>
                {Object.keys(sim85.memory).length === 0 ? (
                  <p className="text-xs text-slate-400">No STA memory writes yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(sim85.memory).map(([addr, val]) => (
                      <span key={addr} className="font-mono text-xs bg-freeze border border-slate-300 px-2 py-1 rounded">
                        <strong>{addr}</strong>: {val}H
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Trace */}
              <pre className="bg-[#232533] text-ice p-2.5 rounded-lg text-[11px] font-mono min-h-[120px] max-h-[200px] overflow-auto">
                {sim85.trace.length ? sim85.trace.join("\n") : "Click Step or Run All to trace instructions..."}
              </pre>
            </div>
          ) : isSql ? (
            <div className="flex-1 flex flex-col p-3 gap-3">
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                <span className="font-sans font-bold text-heavy">Tables:</span>
                {["college_students", "college_courses", "college_enrollments"].map((t) => (
                  <button
                    key={t}
                    onClick={() => setCode(`SELECT * FROM ${t};`)}
                    className="px-2 py-0.5 rounded-full bg-freeze border border-slate-300 hover:border-violet text-heavy"
                  >
                    {t}
                  </button>
                ))}
              </div>
              {output?.stderr && <div className="p-2 rounded bg-rose-50 text-rose-700 text-xs font-mono border border-rose-200">{output.stderr}</div>}
              {output?.columns?.length > 0 ? (
                <div className="border border-slate-300 rounded-lg overflow-auto flex-1">
                  <table className="w-full text-xs">
                    <thead className="bg-heavy text-white">
                      <tr>{output.columns.map((c) => <th key={c} className="px-2.5 py-2 text-left font-mono">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {output.rows.map((r, i) => (
                        <tr key={i} className="border-t border-slate-200 hover:bg-freeze/60">
                          {output.columns.map((c) => <td key={c} className="px-2.5 py-1.5 font-mono">{String(r[c] ?? "NULL")}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex-1 bg-freeze/40 rounded-lg p-4 text-xs text-slate-500">
                  {output?.stdout || "Click \"Run »\" to execute your SQL query against the college SQLite database."}
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              {!isBash && (
                <div className="p-3 border-b border-slate-200">
                  <label className="block text-xs font-bold text-heavy mb-1">Program Input (stdin)</label>
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    rows={2}
                    placeholder="Enter input values..."
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-violet"
                  />
                </div>
              )}
              <div className="px-3 py-1.5 bg-[#232533] text-ice text-xs font-mono flex items-center justify-between">
                <span>{isBash ? "student@campusvlab:~$" : "Output Console"}</span>
                {output?.engine && <span className="text-[10px] text-lilac">{output.engine} · {output.durationMs}ms</span>}
              </div>
              <pre className="flex-1 bg-[#1e202d] text-freeze p-3 text-xs font-mono whitespace-pre-wrap overflow-auto">
                {busy && "Executing code..."}
                {!busy && !output && (isBash ? "student@campusvlab:~$ Click \"Run »\" to execute shell script." : "Click \"Run »\" to see program output.")}
                {!busy && output && (
                  <>
                    {isBash && output.ok && <span className="text-emerald-400">student@campusvlab:~$ bash {filename}{"\n"}</span>}
                    {output.stdout && <span>{output.stdout}</span>}
                    {output.stderr && <span className="text-rose-300 block mt-1">{output.stderr}</span>}
                    {!output.stdout && !output.stderr && "(Program finished with no output)"}
                  </>
                )}
              </pre>
            </div>
          )}
        </section>
        </>
        )}
      </div>
      )}
    </div>
  );
}
