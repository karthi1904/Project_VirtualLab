// client/src/components/LabEditor.jsx
// Reusable Split-Screen W3Schools-style Lab Editor:
// - Left  : Monaco Code Editor
// - Right : Stdin + Output Console (for C/C++/Java/Python/JS)
//           OR live sandboxed iframe preview (for Web HTML/CSS/JS)

import React, { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";
import { runCode } from "../api";

const MONACO_LANG_MAP = {
  c: "c",
  cpp: "cpp",
  java: "java",
  python: "python",
  javascript: "javascript",
  web: "html"
};

export default function LabEditor({ language, exercise }) {
  const [code, setCode] = useState(exercise?.starter_code || "");
  const [stdin, setStdin] = useState(exercise?.testCases?.[0]?.input_data || "");
  const [previewDoc, setPreviewDoc] = useState(exercise?.starter_code || "");
  const [output, setOutput] = useState(null);
  const [testResults, setTestResults] = useState(null);
  const [running, setRunning] = useState(false);

  const isWeb = language === "web";

  // Reset editor whenever the selected exercise or language changes
  useEffect(() => {
    setCode(exercise?.starter_code || "");
    setStdin(exercise?.testCases?.[0]?.input_data || "");
    setPreviewDoc(exercise?.starter_code || "");
    setOutput(null);
    setTestResults(null);
  }, [exercise?.id, language]);

  async function handleRun() {
    if (isWeb) {
      setPreviewDoc(code);
      return;
    }
    setRunning(true);
    setOutput(null);
    setTestResults(null);
    try {
      const res = await runCode({
        language,
        code,
        stdin,
        filename: exercise?.filename
      });
      setOutput(res);
    } catch (err) {
      const msg = err.response?.data?.error || err.message || "Execution failed.";
      setOutput({ stdout: "", stderr: msg, exitCode: -1, durationMs: 0 });
    } finally {
      setRunning(false);
    }
  }

  async function handleRunTests() {
    if (!exercise?.id || isWeb) return;
    setRunning(true);
    setOutput(null);
    setTestResults(null);
    try {
      const res = await runCode({
        language,
        code,
        filename: exercise.filename,
        exerciseId: exercise.id,
        runTests: true
      });
      setTestResults(res);
    } catch (err) {
      const msg = err.response?.data?.error || err.message || "Test execution failed.";
      setOutput({ stdout: "", stderr: msg, exitCode: -1, durationMs: 0 });
    } finally {
      setRunning(false);
    }
  }

  function handleReset() {
    setCode(exercise?.starter_code || "");
    if (isWeb) setPreviewDoc(exercise?.starter_code || "");
    setOutput(null);
    setTestResults(null);
  }

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
      {/* Exercise Header */}
      {exercise && (
        <div className="px-4 py-3 bg-freeze border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-heavy">{exercise.title}</h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-lilac text-heavy">
                {exercise.difficulty}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">{exercise.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              className="px-3 py-1.5 text-xs font-semibold rounded-full border border-slate-300 bg-white text-heavy hover:bg-slate-100"
            >
              Reset
            </button>
            {!isWeb && exercise.testCases?.length > 0 && (
              <button
                onClick={handleRunTests}
                disabled={running}
                className="px-3.5 py-1.5 text-xs font-bold rounded-full bg-heavy text-white hover:opacity-90 disabled:opacity-50"
              >
                {running ? "Testing..." : "Run Tests"}
              </button>
            )}
            <button
              onClick={handleRun}
              disabled={running}
              className="px-4 py-1.5 text-xs font-bold rounded-full bg-violet text-white hover:opacity-90 disabled:opacity-50"
            >
              {running ? "Running..." : isWeb ? "Update Preview »" : "Run »"}
            </button>
          </div>
        </div>
      )}

      {/* Split Screen: Editor (Left) | Console or Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 flex-1 min-h-[480px]">
        {/* Left Pane: Monaco Editor */}
        <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-slate-300">
          <div className="px-3 py-1.5 bg-heavy text-freeze text-xs font-mono flex items-center justify-between">
            <span>{exercise?.filename || `main.${language}`}</span>
            <span className="uppercase text-ice font-bold">{language}</span>
          </div>
          <div className="flex-1 min-h-[360px]">
            <Editor
              height="100%"
              language={MONACO_LANG_MAP[language] || "plaintext"}
              theme="vs-dark"
              value={code}
              onChange={(val) => setCode(val ?? "")}
              options={{
                fontSize: 13.5,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: "on",
                automaticLayout: true,
                tabSize: 4
              }}
            />
          </div>
        </div>

        {/* Right Pane: Live Preview (Web) OR Input/Output Console */}
        {isWeb ? (
          <div className="flex flex-col bg-white">
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-xs font-bold text-heavy">
              Live Output Preview
            </div>
            <iframe
              title="Web Lab Live Preview"
              srcDoc={previewDoc}
              sandbox="allow-scripts"
              className="flex-1 w-full min-h-[360px] bg-white"
            />
          </div>
        ) : (
          <div className="flex flex-col bg-slate-50">
            {/* Stdin */}
            <div className="p-3 border-b border-slate-200 bg-white">
              <label className="block text-xs font-bold text-heavy mb-1">
                Input (stdin)
              </label>
              <textarea
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                rows={3}
                placeholder="Enter input values here..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-violet"
              />
            </div>

            {/* Output Console */}
            <div className="flex-1 flex flex-col p-3 overflow-auto">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-heavy">Output Console</span>
                {output?.durationMs > 0 && (
                  <span className="text-[11px] font-mono text-slate-500">
                    {output.language} {output.version} · {output.durationMs} ms
                  </span>
                )}
              </div>

              <pre className="flex-1 min-h-[160px] rounded-lg bg-[#232533] text-freeze p-3 text-xs font-mono whitespace-pre-wrap overflow-auto">
                {running && "Executing via Piston API..."}
                {!running && !output && !testResults && "Click \"Run »\" to execute your code or \"Run Tests\" to verify sample cases."}
                {!running && output && (
                  <>
                    {output.stdout && <span>{output.stdout}</span>}
                    {output.stderr && (
                      <span className="text-rose-300 block mt-1">{output.stderr}</span>
                    )}
                    {!output.stdout && !output.stderr && "(Program finished with no output)"}
                  </>
                )}
              </pre>

              {/* Sample Test Case Results */}
              {testResults && (
                <div className="mt-3 space-y-2">
                  <div className="text-xs font-bold text-heavy">
                    Test Results:{" "}
                    <span className={testResults.passedCount === testResults.totalTests ? "text-emerald-700" : "text-amber-700"}>
                      {testResults.passedCount} / {testResults.totalTests} Passed
                    </span>
                  </div>
                  {testResults.testResults.map((tc) => (
                    <div
                      key={tc.id}
                      className={`p-2 rounded-lg border text-xs flex items-start justify-between gap-2 ${
                        tc.passed ? "bg-emerald-50 border-emerald-300" : "bg-rose-50 border-rose-300"
                      }`}
                    >
                      <div className="font-mono">
                        <div className="font-sans font-bold text-heavy">{tc.label}</div>
                        <div className="text-slate-600">Input: {tc.input || "(empty)"}</div>
                        <div>Expected: <strong>{tc.expected}</strong> · Got: <strong>{tc.actual}</strong></div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          tc.passed ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                        }`}
                      >
                        {tc.passed ? "PASS" : "FAIL"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
