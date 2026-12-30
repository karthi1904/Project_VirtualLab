// client/src/components/WorkflowPanel.jsx
// Video-inspired glowing 2-box Execution Workflow Panel:
// Left box  : MEMORY / VARIABLES / STATE (auto-extracted from code, stdin, or 8085 regs)
// Right box : STEP PIPELINE / EXECUTION FLOW (glowing step cards matching the video)

import React from "react";

const PIPELINES = {
  c: ["Parse #include & main()", "Compile (gcc)", "Bind stdin / Memory", "Execute & Print"],
  cpp: ["Parse Headers & main()", "Compile (g++)", "Bind cin / Memory", "Execute & Print"],
  java: ["Parse Class & main()", "Compile (javac → .class)", "Load JVM & Scanner", "Execute Bytecode"],
  python: ["Tokenize & Parse AST", "Allocate Variables", "Bind input() Stream", "Execute & Print"],
  javascript: ["Parse JS Syntax", "Hoist / Allocate Scope", "Run Event Loop", "Flush console.log"],
  php: ["Parse <?php Block", "Allocate $Variables", "Evaluate Logic", "Flush echo Output"],
  r: ["Parse R Script", "Create Vectors / Frames", "Run Statistical Ops", "Print Summary"],
  bash: ["Parse #!/bin/bash", "Expand $Variables", "Run Shell Commands", "Stream stdout"],
  sql: ["Parse SQL Query", "Scan College Tables", "Filter / Join / Group", "Return Result Rows"],
  html: ["Parse HTML5 DOM", "Apply CSS Rules", "Run Inline <script>", "Render Live Preview"],
  asm8085: ["Fetch Instruction", "Decode Opcode", "Update ALU & Flags", "Write Register / Mem"]
};

function extractMemoryItems(language, code, stdin) {
  const items = [];
  const src = String(code || "");

  if (language === "c" || language === "cpp") {
    const matches = src.matchAll(/\b(?:int|long|float|double|char|string)\s+([a-zA-Z_]\w*)(?:\s*=\s*([^;,\n]+))?/g);
    for (const m of matches) {
      if (m[1] === "main") continue;
      items.push({ name: m[1], val: (m[2] || "alloc").trim().slice(0, 18) });
      if (items.length >= 6) break;
    }
  } else if (language === "python") {
    const matches = src.matchAll(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/gm);
    for (const m of matches) {
      items.push({ name: m[1], val: m[2].trim().slice(0, 20) });
      if (items.length >= 6) break;
    }
  } else if (language === "java") {
    const matches = src.matchAll(/\b(?:int|long|double|boolean|String)\s+([a-zA-Z_]\w*)\s*=\s*([^;,\n]+)/g);
    for (const m of matches) {
      items.push({ name: m[1], val: m[2].trim().slice(0, 18) });
      if (items.length >= 6) break;
    }
  } else if (language === "php") {
    const matches = src.matchAll(/\$([a-zA-Z_]\w*)\s*=\s*([^;\n]+)/g);
    for (const m of matches) {
      items.push({ name: "$" + m[1], val: m[2].trim().slice(0, 18) });
      if (items.length >= 6) break;
    }
  } else if (language === "r") {
    const matches = src.matchAll(/\b([a-zA-Z_]\w*)\s*<-\s*([^\n;]+)/g);
    for (const m of matches) {
      items.push({ name: m[1], val: m[2].trim().slice(0, 18) });
      if (items.length >= 6) break;
    }
  } else if (language === "bash") {
    const matches = src.matchAll(/^([A-Za-z_]\w*)=([^\n;]+)/gm);
    for (const m of matches) {
      items.push({ name: "$" + m[1], val: m[2].trim().slice(0, 18) });
      if (items.length >= 6) break;
    }
  } else if (language === "javascript") {
    const matches = src.matchAll(/\b(?:let|const|var)\s+([a-zA-Z_]\w*)\s*=\s*([^;\n]+)/g);
    for (const m of matches) {
      items.push({ name: m[1], val: m[2].trim().slice(0, 18) });
      if (items.length >= 6) break;
    }
  } else if (language === "sql") {
    const tbls = [...new Set([...src.matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+([a-zA-Z_]\w*)/gi)].map((m) => m[1]))];
    tbls.slice(0, 4).forEach((t) => items.push({ name: "TABLE", val: t }));
  } else if (language === "html") {
    const tags = (src.match(/<[a-z][a-z0-9]*/gi) || []).length;
    const hasCss = /<style/i.test(src);
    const hasJs = /<script/i.test(src);
    items.push({ name: "DOM Tags", val: `${tags} nodes` });
    items.push({ name: "CSS", val: hasCss ? "Active" : "None" });
    items.push({ name: "JS", val: hasJs ? "Active" : "None" });
  }

  if (stdin && stdin.trim()) {
    items.push({ name: "stdin", val: stdin.trim().slice(0, 22) });
  }
  return items;
}

export default function WorkflowPanel({
  language,
  code,
  stdin,
  phase,       // "idle" | "running" | "success" | "error"
  activeStep,  // 0..3
  output,
  previewDoc,
  sim85,
  onStep8085,
  onRunAll8085,
  onReset8085,
  onQuickSql
}) {
  const steps = PIPELINES[language] || PIPELINES.python;
  const memItems = extractMemoryItems(language, code, stdin);

  const frameBorder =
    phase === "success" ? "border-emerald-400/80 shadow-[0_0_18px_rgba(16,185,129,0.22)]"
      : phase === "error" ? "border-rose-500/80 shadow-[0_0_18px_rgba(244,63,94,0.22)]"
        : phase === "running" ? "border-amber-400/80 shadow-[0_0_18px_rgba(245,158,11,0.2)]"
          : "border-[#30364a]";

  const accentText =
    phase === "success" ? "text-emerald-400"
      : phase === "error" ? "text-rose-400"
        : phase === "running" ? "text-amber-300"
          : "text-ice";

  // HTML / Fullstack view: clean full-width live browser preview (no workflow/DOM box)
  if (language === "html") {
    return (
      <div className="p-3 bg-[#0d111a] h-full min-h-0 flex flex-col">
        <div className={`flex-1 rounded-xl border overflow-hidden flex flex-col bg-white min-h-[200px] ${frameBorder}`}>
          <div className="px-3 py-1.5 bg-[#161b2a] border-b border-[#2a3248] text-[11px] font-mono text-ice flex justify-between shrink-0">
            <span>LIVE BROWSER PREVIEW</span>
            <span className="text-emerald-400">● ready</span>
          </div>
          <iframe title="Live Web Preview" srcDoc={previewDoc} sandbox="allow-scripts" className="flex-1 w-full bg-white" />
        </div>
      </div>
    );
  }

  // Specialized SQL view: Memory/Tables + Pipeline + Live SQLite Result Table
  if (language === "sql") {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 p-3 bg-[#0d111a] h-full min-h-0 overflow-auto">
        <div className={`xl:col-span-4 rounded-xl border bg-[#111726] p-3 flex flex-col gap-2 ${frameBorder}`}>
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
            <span className={accentText}>Memory · Tables</span>
            <span className="text-slate-400">sqlite3</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["college_students", "college_courses", "college_enrollments"].map((t) => (
              <button key={t} onClick={() => onQuickSql && onQuickSql(`SELECT * FROM ${t};`)} className="px-2 py-1 rounded border border-[#2f3852] bg-[#0b0f19] hover:border-ice text-[11px] font-mono text-ice">
                {t}
              </button>
            ))}
          </div>
          <div className="space-y-1.5 mt-1">
            {steps.map((lbl, i) => {
              const done = phase === "success" || (phase === "running" && i < activeStep);
              const errHere = phase === "error" && i === 1;
              return (
                <div key={lbl} className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-mono ${errHere ? "border-rose-500 bg-rose-500/10 text-rose-300" : done ? "border-emerald-500/70 bg-emerald-500/10 text-emerald-200" : "border-[#252c40] bg-[#0b0f19] text-slate-400"}`}>
                  <span>{i + 1}. {lbl}</span>
                  <span className={done ? "text-emerald-400 font-bold" : errHere ? "text-rose-400" : ""}>{errHere ? "✗" : done ? "✓" : "•"}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className={`xl:col-span-8 rounded-xl border bg-[#111726] flex flex-col overflow-hidden min-h-[180px] ${frameBorder}`}>
          <div className="px-3 py-1 bg-[#161b2a] border-b border-[#2a3248] text-[11px] font-mono text-ice flex justify-between">
            <span>QUERY RESULT TABLE</span>
            <span className={accentText}>{output?.rows ? `${output.rows.length} rows` : "idle"}</span>
          </div>
          {output?.columns?.length > 0 ? (
            <div className="overflow-auto flex-1">
              <table className="w-full text-xs font-mono">
                <thead className="bg-[#1b2236] text-ice">
                  <tr>{output.columns.map((c) => <th key={c} className="px-3 py-1.5 text-left border-b border-[#2a3248]">{c}</th>)}</tr>
                </thead>
                <tbody className="text-slate-200">
                  {output.rows.map((r, i) => (
                    <tr key={i} className="border-b border-[#1f263a] hover:bg-[#1a2135]">
                      {output.columns.map((c) => <td key={c} className="px-3 py-1.5">{String(r[c] ?? "NULL")}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex-1 grid place-items-center text-xs font-mono text-slate-500 p-4">
              {output?.stderr ? <span className="text-rose-400">{output.stderr}</span> : "Click Run » to execute SQL query and view table rows here."}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Specialized MP 8085 view: glowing MEMORY (Registers + Flags) & EXECUTION (Memory + Controls)
  if (language === "asm8085" && sim85) {
    const h2 = (n) => ((n ?? 0) & 0xff).toString(16).toUpperCase().padStart(2, "0");
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 p-3 bg-[#0d111a] h-full min-h-0 overflow-auto">
        <div className={`xl:col-span-6 rounded-xl border bg-[#111726] p-3 flex flex-col gap-2.5 ${frameBorder}`}>
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
            <span className={accentText}>Memory · Registers &amp; Flags</span>
            <span className="text-slate-400">PC = {sim85.pc}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {Object.entries(sim85.regs).map(([r, v]) => (
              <div key={r} className="rounded-lg border border-[#2a3248] bg-[#0b0f19] p-1.5 text-center font-mono">
                <div className="text-[10px] text-slate-400">REG {r}</div>
                <div className="text-sm font-extrabold text-emerald-300">{h2(v)}H</div>
              </div>
            ))}
            <div className="rounded-lg border border-violet/60 bg-violet/20 p-1.5 text-center font-mono">
              <div className="text-[10px] text-ice">PC</div>
              <div className="text-sm font-extrabold text-white">{sim85.pc}</div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {Object.entries(sim85.flags).map(([f, v]) => (
              <div key={f} className={`rounded-lg py-1 text-center font-mono text-[11px] font-bold border ${v ? "border-emerald-400 bg-emerald-500/20 text-emerald-300" : "border-[#252c40] bg-[#0b0f19] text-slate-500"}`}>
                {f} = {v}
              </div>
            ))}
          </div>
        </div>
        <div className={`xl:col-span-6 rounded-xl border bg-[#111726] p-3 flex flex-col gap-2 ${frameBorder}`}>
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
            <span className={accentText}>Execution · RAM &amp; Controls</span>
            <div className="flex gap-1.5 normal-case">
              <button onClick={onStep8085} className="px-2.5 py-0.5 rounded bg-[#2a3248] hover:bg-[#3a4563] text-white text-[11px] font-bold">Step</button>
              <button onClick={onRunAll8085} className="px-2.5 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-black text-[11px] font-bold">Run All</button>
              <button onClick={onReset8085} className="px-2.5 py-0.5 rounded border border-[#3a4563] text-slate-300 text-[11px] font-bold">Reset</button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(sim85.memory).length === 0 ? (
              <span className="text-xs font-mono text-slate-500">No STA memory writes yet.</span>
            ) : (
              Object.entries(sim85.memory).map(([addr, val]) => (
                <span key={addr} className="rounded-lg border border-emerald-500/60 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-200">
                  <b>{addr}</b> → {val}H
                </span>
              ))
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-auto">
            {sim85.halted ? "● Processor Halted (HLT)" : "● Ready to execute"}
          </div>
        </div>
      </div>
    );
  }

  // Standard Video-Style 2-Box Workflow: [ MEMORY ]  [ PIPELINE STEPS ]
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 bg-[#0d111a] h-full min-h-0 overflow-auto">
      {/* Left Box: MEMORY */}
      <div className={`md:col-span-5 rounded-xl border bg-[#111726] p-3 flex flex-col justify-between gap-2 ${frameBorder}`}>
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
          <span className={accentText}>Memory</span>
          <span className="text-slate-400">{language}</span>
        </div>

        {memItems.length === 0 ? (
          <div className="flex-1 grid place-items-center rounded-lg border border-dashed border-[#2a3248] bg-[#0b0f19] p-3 text-center">
            <span className="text-xs font-mono text-slate-400">
              {phase === "success" ? "execution safe ✓" : phase === "error" ? "runtime error ✗" : "global scope ready"}
            </span>
          </div>
        ) : (
          <div className={`rounded-lg border p-2.5 bg-[#0b0f19] flex-1 flex flex-wrap content-center justify-center gap-2 ${phase === "success" ? "border-emerald-500/60" : phase === "error" ? "border-rose-500/60" : "border-[#2a3248]"}`}>
            {memItems.map((it) => (
              <div key={it.name} className={`px-2.5 py-1 rounded-md border font-mono text-xs ${phase === "success" ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200" : phase === "error" ? "border-rose-500/50 bg-rose-500/10 text-rose-200" : "border-[#2f3852] bg-[#141a2b] text-ice"}`}>
                <span className="text-slate-400">{it.name}:</span> <strong>{it.val}</strong>
              </div>
            ))}
          </div>
        )}

        <div className="text-[11px] font-mono text-slate-500 text-center">
          {phase === "success" ? "Memory state verified ✓" : phase === "error" ? "Check PROBLEMS tab ✗" : phase === "running" ? "Executing instructions..." : "Press Run » to trace workflow"}
        </div>
      </div>

      {/* Right Box: EXECUTION PIPELINE (like TIMERS box in the video) */}
      <div className={`md:col-span-7 rounded-xl border bg-[#111726] p-3 flex flex-col gap-2 ${frameBorder}`}>
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
          <span className={accentText}>Execution Pipeline</span>
          <span className="text-slate-400">{output?.durationMs !== undefined ? `${output.durationMs}ms` : "live"}</span>
        </div>

        <div className="flex-1 flex flex-col justify-center gap-1.5">
          {steps.map((lbl, idx) => {
            const done = phase === "success" || (phase === "running" && idx < activeStep);
            const cur = phase === "running" && idx === activeStep;
            const failed = phase === "error" && idx === steps.length - 1;
            return (
              <div
                key={lbl}
                className={`flex items-center justify-between px-3 py-1.5 rounded-lg border font-mono text-xs transition-all duration-200 ${
                  failed
                    ? "border-rose-500 bg-rose-500/15 text-rose-200"
                    : done
                      ? "border-emerald-500/75 bg-emerald-500/10 text-emerald-100"
                      : cur
                        ? "border-amber-400 bg-amber-500/15 text-amber-200"
                        : "border-[#252c40] bg-[#0b0f19] text-slate-400"
                }`}
              >
                <span>Step {idx + 1}: {lbl}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    failed
                      ? "bg-rose-500 text-white"
                      : done
                        ? "bg-emerald-400 text-[#071911]"
                        : cur
                          ? "bg-amber-400 text-black"
                          : "bg-[#1e2436] text-slate-400"
                  }`}
                >
                  {failed ? "→ ERR ✗" : done ? "→ OK ✓" : cur ? "RUN..." : "WAIT"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
