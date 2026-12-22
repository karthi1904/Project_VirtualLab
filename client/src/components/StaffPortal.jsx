// client/src/components/StaffPortal.jsx
import React, { useEffect, useState } from "react";
import { API } from "../api";

const CLASSES = ["All", "BSc CS I", "BSc CS II", "BSc CS III", "MSc CS I", "MSc CS II"];
const SEMS = ["All", "Sem 1", "Sem 2", "Sem 3", "Sem 4", "Sem 5", "Sem 6"];

export default function StaffPortal({ user }) {
  const [submissions, setSubmissions] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [view, setView] = useState("records"); // records | quizzes
  const [className, setClassName] = useState("All");
  const [semester, setSemester] = useState("All");
  const [selected, setSelected] = useState(null);
  const [mark, setMark] = useState("");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState("Graded");
  const [msg, setMsg] = useState("");

  async function load() {
    const [list, qlist] = await Promise.all([
      API.getStaffSubmissions({ className, semester }),
      API.getStaffQuizzes()
    ]);
    setSubmissions(list);
    setQuizzes(qlist);
  }

  useEffect(() => { load(); }, [className, semester]);

  function openGrade(sub) {
    setSelected(sub);
    setMark(sub.mark ?? "");
    setRemarks(sub.remarks || "");
    setStatus(sub.status === "Submitted" ? "Graded" : sub.status);
    setMsg("");
  }

  async function saveGrade(e) {
    e.preventDefault();
    if (!selected) return;
    const res = await API.gradeSubmission(selected.id, { mark: Number(mark), maxMark: 100, remarks, status });
    setMsg(res.message);
    setSelected(null);
    load();
  }

  function exportCSV() {
    const headers = ["Roll No", "Student", "Class", "Sem", "Lab", "File", "Mark", "Status", "Remarks"];
    const rows = submissions.map((s) => [s.roll_no, s.student_name, s.class_name, s.semester, s.lab_title, s.filename, s.mark ?? "", s.status, s.remarks]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "staff_lab_marks.csv";
    a.click();
  }

  return (
    <div className="max-w-6xl mx-auto p-5">
      <div className="rounded-2xl bg-gradient-to-r from-heavy to-[#3b607e] text-white p-6 mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full">Staff Portal</span>
          <h1 className="text-2xl font-extrabold mt-2">{user.name}</h1>
          <p className="text-sm text-ice">Inspect submitted student lab records and assign marks.</p>
        </div>
        <button onClick={exportCSV} className="px-4 py-2 rounded-full bg-white text-heavy text-sm font-bold">
          Export Marks CSV
        </button>
      </div>

      {msg && <div className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold">{msg}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-3 mb-4 flex flex-wrap gap-3 items-center">
        <div className="inline-flex bg-freeze p-1 rounded-full">
          <button onClick={() => setView("records")} className={`px-3 py-1 rounded-full text-xs font-bold ${view === "records" ? "bg-violet text-white" : "text-heavy"}`}>Lab Records ({submissions.length})</button>
          <button onClick={() => setView("quizzes")} className={`px-3 py-1 rounded-full text-xs font-bold ${view === "quizzes" ? "bg-violet text-white" : "text-heavy"}`}>Quiz Scores ({quizzes.length})</button>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-500 mr-2">Class</label>
          <select value={className} onChange={(e) => setClassName(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm">
            {CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-500 mr-2">Semester</label>
          <select value={semester} onChange={(e) => setSemester(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm">
            {SEMS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {view === "quizzes" ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-freeze text-xs uppercase text-heavy">
              <tr>
                <th className="px-4 py-2.5 text-left">Roll No</th>
                <th className="px-4 py-2.5 text-left">Student</th>
                <th className="px-4 py-2.5 text-left">Class / Sem</th>
                <th className="px-4 py-2.5 text-left">Lab</th>
                <th className="px-4 py-2.5 text-left">Score</th>
                <th className="px-4 py-2.5 text-left">%</th>
                <th className="px-4 py-2.5 text-left">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {quizzes.filter((q) => (className === "All" || q.class_name === className) && (semester === "All" || q.semester === semester)).length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-slate-500 text-xs">No quiz submissions yet.</td></tr>
              ) : quizzes.filter((q) => (className === "All" || q.class_name === className) && (semester === "All" || q.semester === semester)).map((q) => (
                <tr key={q.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-mono font-bold">{q.roll_no}</td>
                  <td className="px-4 py-2.5">{q.student_name}</td>
                  <td className="px-4 py-2.5 text-xs">{q.class_name} · {q.semester}</td>
                  <td className="px-4 py-2.5">{q.lab_title}</td>
                  <td className="px-4 py-2.5 font-mono font-bold">{q.score}/{q.total}</td>
                  <td className="px-4 py-2.5 font-bold">{q.percent}%</td>
                  <td className="px-4 py-2.5 text-xs font-mono text-slate-500">{q.submitted_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-freeze text-xs uppercase text-heavy">
            <tr>
              <th className="px-4 py-2.5 text-left">Roll No</th>
              <th className="px-4 py-2.5 text-left">Student</th>
              <th className="px-4 py-2.5 text-left">Class / Sem</th>
              <th className="px-4 py-2.5 text-left">Lab</th>
              <th className="px-4 py-2.5 text-left">File</th>
              <th className="px-4 py-2.5 text-left">Mark</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <tr><td colSpan={8} className="p-6 text-center text-slate-500 text-xs">No student submissions yet for this filter.</td></tr>
            ) : submissions.map((s) => (
              <tr key={s.id} className="border-t border-slate-100 hover:bg-freeze/40">
                <td className="px-4 py-2.5 font-mono font-bold">{s.roll_no}</td>
                <td className="px-4 py-2.5">{s.student_name}</td>
                <td className="px-4 py-2.5 text-xs">{s.class_name} · {s.semester}</td>
                <td className="px-4 py-2.5">{s.lab_title}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{s.filename}</td>
                <td className="px-4 py-2.5 font-mono font-bold">{s.mark !== null ? `${s.mark}/100` : "—"}</td>
                <td className="px-4 py-2.5"><span className="text-xs font-bold px-2 py-0.5 rounded-full bg-lilac text-heavy">{s.status}</span></td>
                <td className="px-4 py-2.5">
                  <button onClick={() => openGrade(s)} className="px-3 py-1 rounded-full bg-violet text-white text-xs font-bold">
                    View &amp; Mark
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {/* Inspect Code & Give Marks Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-lg font-extrabold text-heavy">{selected.student_name} ({selected.roll_no})</h3>
                <p className="text-xs text-slate-500">{selected.lab_title} · {selected.filename} · {selected.class_name} {selected.semester}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-xl font-bold text-slate-400 hover:text-heavy">×</button>
            </div>

            <pre className="bg-[#232533] text-freeze p-3 rounded-lg text-xs font-mono overflow-auto max-h-56 mb-3">{selected.code}</pre>
            <div className="bg-freeze p-2.5 rounded-lg text-xs font-mono mb-4">
              <strong>Recorded Output:</strong> {selected.output_text || "(none)"}
            </div>

            <form onSubmit={saveGrade} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-heavy mb-1">Mark (0–100)</label>
                <input required type="number" min="0" max="100" step="0.5" value={mark} onChange={(e) => setMark(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-bold text-heavy mb-1">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  <option value="Graded">Graded</option>
                  <option value="Approved">Approved</option>
                  <option value="Needs Revision">Needs Revision</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-heavy mb-1">Remarks</label>
                <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Good work" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-3 flex justify-end gap-2 mt-1">
                <button type="button" onClick={() => setSelected(null)} className="px-4 py-2 rounded-full border border-slate-300 text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-full bg-violet text-white text-xs font-bold">Save Mark</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
