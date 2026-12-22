// client/src/components/StudentPortal.jsx
import React, { useEffect, useState } from "react";
import { API } from "../api";
import Dashboard from "./Dashboard";
import LabSimulator from "./LabSimulator";

const CLASSES = [
  { name: "All", semesters: ["All"] },
  { name: "BSc CS I", semesters: ["Sem 1", "Sem 2"] },
  { name: "BSc CS II", semesters: ["Sem 3", "Sem 4"] },
  { name: "BSc CS III", semesters: ["Sem 5", "Sem 6"] },
  { name: "MSc CS I", semesters: ["Sem 1", "Sem 2"] },
  { name: "MSc CS II", semesters: ["Sem 3", "Sem 4"] }
];

export default function StudentPortal({ user }) {
  const [labs, setLabs] = useState([]);
  const [selectedLab, setSelectedLab] = useState(null);
  const [tab, setTab] = useState("dashboard"); // dashboard | labs | records | quizzes
  const [filterClass, setFilterClass] = useState("All");
  const [submissions, setSubmissions] = useState([]);
  const [quizzes, setQuizzes] = useState([]);

  useEffect(() => {
    API.getLabs().then(setLabs);
    API.getMySubmissions().then(setSubmissions).catch(() => {});
    API.getMyQuizzes().then(setQuizzes).catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === "dashboard" || tab === "records") API.getMySubmissions().then(setSubmissions).catch(() => {});
    if (tab === "dashboard" || tab === "quizzes") API.getMyQuizzes().then(setQuizzes).catch(() => {});
  }, [tab]);

  const visibleLabs = filterClass === "All" ? labs : labs.filter((l) => l.degree === filterClass);

  if (selectedLab) {
    return <LabSimulator lab={selectedLab} user={user} onBack={() => setSelectedLab(null)} />;
  }

  const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard" },
    { id: "labs", label: `Labs (${labs.length || 12})` },
    { id: "records", label: "My Records" },
    { id: "quizzes", label: "Quiz Scores" }
  ];

  return (
    <div className="flex flex-col md:flex-row min-h-[calc(100vh-56px)]">
      {/* Vertical Left Sidebar Menu */}
      <aside className="w-full md:w-56 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-3 flex flex-col gap-1 md:sticky md:top-14 md:h-[calc(100vh-56px)]">
        <div className="px-3 py-2 mb-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Student Menu</div>
          <div className="text-xs font-extrabold text-violet mt-0.5">{user.className} · {user.semester}</div>
        </div>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
              tab === item.id
                ? "bg-violet text-white shadow-sm"
                : "text-heavy hover:bg-freeze"
            }`}
          >
            {item.label}
          </button>
        ))}
      </aside>

      {/* Main Right Content Area */}
      <div className="flex-1 min-w-0 p-5 max-w-6xl mx-auto w-full">
        {/* Clean Hero Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-heavy via-violet to-[#6c4b9e] text-white p-5 mb-5">
          <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full">
            {user.className} · {user.semester}
          </span>
          <h1 className="text-2xl font-extrabold mt-2">Welcome, {user.name}</h1>
          <p className="text-sm text-ice">Select a lab to practice 10 basic programs, create new files, take quizzes, and submit records.</p>
        </div>

      {tab === "dashboard" ? (
        <Dashboard
          user={user}
          labs={labs}
          submissions={submissions}
          quizzes={quizzes}
          onOpenLab={(lab) => setSelectedLab(lab)}
          onNavigate={(nextTab) => setTab(nextTab)}
        />
      ) : tab === "labs" ? (
        <>
          <div className="flex flex-wrap gap-2 mb-4">
            {CLASSES.map((c) => (
              <button
                key={c.name}
                onClick={() => setFilterClass(c.name)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                  filterClass === c.name ? "bg-violet text-white border-violet" : "bg-white text-heavy border-slate-300 hover:border-violet"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            {visibleLabs.map((lab) => {
              const isMine = lab.degree === user.className && lab.semester === user.semester;
              return (
                <div
                  key={lab.id}
                  className={`w-full bg-white rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm hover:shadow-md transition ${
                    isMine ? "border-violet ring-2 ring-lilac" : "border-slate-200"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-freeze text-heavy">
                        {lab.degree} · {lab.semester}
                      </span>
                      {isMine && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-ice text-heavy">Your Sem</span>}
                      <span className="text-[11px] font-mono text-slate-500">10 programs · {lab.mode.toUpperCase()}</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-heavy">{lab.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{lab.description}</p>
                  </div>
                  <button
                    onClick={() => setSelectedLab(lab)}
                    className="px-5 py-2 rounded-full bg-violet text-white text-xs font-bold hover:opacity-90 shrink-0 self-start sm:self-center"
                  >
                    Open Simulator »
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : tab === "quizzes" ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-freeze border-b border-slate-200 font-bold text-heavy text-sm">
            My Submitted Quiz Scores ({quizzes.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left">Lab</th>
                  <th className="px-4 py-2.5 text-left">Score</th>
                  <th className="px-4 py-2.5 text-left">Percentage</th>
                  <th className="px-4 py-2.5 text-left">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {quizzes.length === 0 ? (
                  <tr><td colSpan={4} className="p-6 text-center text-slate-500 text-xs">No quizzes submitted yet. Open any lab and click "Quiz (20)".</td></tr>
                ) : quizzes.map((q) => (
                  <tr key={q.id} className="border-t border-slate-100">
                    <td className="px-4 py-2.5 font-semibold">{q.lab_title}</td>
                    <td className="px-4 py-2.5 font-mono font-bold">{q.score} / {q.total}</td>
                    <td className="px-4 py-2.5"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${q.percent >= 50 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>{q.percent}%</span></td>
                    <td className="px-4 py-2.5 text-xs font-mono text-slate-500">{q.submitted_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-freeze border-b border-slate-200 font-bold text-heavy text-sm">
            My Submitted Lab Records ({submissions.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left">Lab</th>
                  <th className="px-4 py-2.5 text-left">File</th>
                  <th className="px-4 py-2.5 text-left">Status</th>
                  <th className="px-4 py-2.5 text-left">Mark</th>
                  <th className="px-4 py-2.5 text-left">Remarks</th>
                  <th className="px-4 py-2.5 text-left">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {submissions.length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-500 text-xs">No records submitted yet. Open any lab and click "Submit Record".</td></tr>
                ) : submissions.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-4 py-2.5 font-semibold">{s.lab_title}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{s.filename}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${s.status === "Graded" ? "bg-emerald-100 text-emerald-700" : "bg-lilac text-heavy"}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold">{s.mark !== null ? `${s.mark} / ${s.max_mark}` : "Pending"}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{s.remarks || "—"}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 font-mono">{s.submitted_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
