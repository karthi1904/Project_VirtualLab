// client/src/components/AdminPortal.jsx
import React, { useEffect, useState } from "react";
import { API } from "../api";

const IST_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true
});

function formatChennaiTime(value) {
  if (!value) return "—";
  const raw = String(value).trim();
  // SQLite datetime('now') stores UTC as "YYYY-MM-DD HH:MM:SS" without "Z"
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(raw)
    ? `${raw.replace(" ", "T")}Z`
    : raw;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw;
  return `${IST_FORMATTER.format(d)} IST`;
}

export default function AdminPortal({ user }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("students"); // students | staff | admins | submissions | logs

  async function load() {
    setData(await API.getAdminOverview());
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(role, id, name) {
    if (!window.confirm(`Delete ${role} account "${name}"?`)) return;
    await API.deleteUser(role, id);
    load();
  }

  function exportCSV() {
    if (!data) return;
    let headers = [], rows = [];
    if (["students", "staff", "admins"].includes(tab)) {
      headers = ["ID", "Name", "Email", "Class", "Semester", "DB File", "Last Login (IST)"];
      rows = data[tab].map((u) => [u.identifier, u.name, u.email, u.className, u.semester, u.dbFile, u.lastLoginAt ? formatChennaiTime(u.lastLoginAt) : ""]);
    } else if (tab === "submissions") {
      headers = ["Roll No", "Student", "Class", "Sem", "Lab", "File", "Mark", "Status", "Submitted (IST)"];
      rows = data.submissions.map((s) => [s.roll_no, s.student_name, s.class_name, s.semester, s.lab_title, s.filename, s.mark ?? "", s.status, formatChennaiTime(s.submitted_at)]);
    } else if (tab === "quizzes") {
      headers = ["Roll No", "Student", "Class", "Sem", "Lab", "Score", "Percent", "Submitted (IST)"];
      rows = (data.quizzes || []).map((q) => [q.roll_no, q.student_name, q.class_name, q.semester, q.lab_title, `${q.score}/${q.total}`, `${q.percent}%`, formatChennaiTime(q.submitted_at)]);
    } else {
      headers = ["Time (IST)", "Role", "Actor", "ID", "Action", "Details"];
      rows = data.logs.map((l) => [formatChennaiTime(l.created_at), l.role, l.actor_name, l.actor_id, l.action, l.details]);
    }
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `admin_${tab}.csv`;
    a.click();
  }

  if (!data) return <div className="p-8 text-center text-slate-500">Loading database overview...</div>;

  return (
    <div className="max-w-6xl mx-auto p-5">
      <div className="rounded-2xl bg-gradient-to-r from-[#2d2f3f] via-heavy to-violet text-white p-6 mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full">Admin Portal · Full Database Access</span>
          <h1 className="text-2xl font-extrabold mt-2">{user.name}</h1>
          <p className="text-sm text-ice">Manage MySQL <code className="font-mono">virtuallab</code> tables (student_users, staff_users, admin_users), submissions, marks &amp; audit logs.</p>
        </div>
        <button onClick={exportCSV} className="px-4 py-2 rounded-full bg-white text-heavy text-sm font-bold">
          Export {tab} CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        {Object.entries(data.stats).map(([k, v]) => (
          <div key={k} className="bg-white rounded-xl border border-slate-200 p-3 text-center shadow-sm">
            <div className="text-2xl font-extrabold text-violet">{v}</div>
            <div className="text-[11px] font-bold uppercase text-slate-500">{k}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          { id: "students", label: `Students (${data.students.length})` },
          { id: "staff", label: `Staff (${data.staff.length})` },
          { id: "admins", label: `Admins (${data.admins.length})` },
          { id: "submissions", label: `Submissions (${data.submissions.length})` },
          { id: "quizzes", label: `Quizzes (${(data.quizzes || []).length})` },
          { id: "logs", label: `Audit Logs (${data.logs.length})` }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold border ${
              tab === t.id ? "bg-heavy text-white border-heavy" : "bg-white text-heavy border-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tables */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        {["students", "staff", "admins"].includes(tab) && (
          <table className="w-full text-sm">
            <thead className="bg-freeze text-xs uppercase text-heavy">
              <tr>
                <th className="px-4 py-2.5 text-left">ID</th>
                <th className="px-4 py-2.5 text-left">Name</th>
                <th className="px-4 py-2.5 text-left">Email</th>
                <th className="px-4 py-2.5 text-left">Class / Sem</th>
                <th className="px-4 py-2.5 text-left">MySQL Table</th>
                <th className="px-4 py-2.5 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {data[tab].map((u) => (
                <tr key={`${u.role}-${u.id}`} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-mono font-bold">{u.identifier}</td>
                  <td className="px-4 py-2">{u.name}</td>
                  <td className="px-4 py-2 text-xs">{u.email}</td>
                  <td className="px-4 py-2 text-xs">{u.className} · {u.semester}</td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-500">{u.dbFile}</td>
                  <td className="px-4 py-2">
                    {!(u.role === "admin" && u.id === user.id) && (
                      <button
                        onClick={() => handleDelete(u.role, u.id, u.name)}
                        className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-bold"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "submissions" && (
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
              </tr>
            </thead>
            <tbody>
              {data.submissions.length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-xs text-slate-500">No submissions recorded yet.</td></tr>
              ) : data.submissions.map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-mono font-bold">{s.roll_no}</td>
                  <td className="px-4 py-2">{s.student_name}</td>
                  <td className="px-4 py-2 text-xs">{s.class_name} · {s.semester}</td>
                  <td className="px-4 py-2">{s.lab_title}</td>
                  <td className="px-4 py-2 font-mono text-xs">{s.filename}</td>
                  <td className="px-4 py-2 font-mono font-bold">{s.mark !== null ? `${s.mark}/100` : "—"}</td>
                  <td className="px-4 py-2 text-xs font-bold">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "quizzes" && (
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
              {(data.quizzes || []).length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-xs text-slate-500">No quiz submissions yet.</td></tr>
              ) : (data.quizzes || []).map((q) => (
                <tr key={q.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-mono font-bold">{q.roll_no}</td>
                  <td className="px-4 py-2">{q.student_name}</td>
                  <td className="px-4 py-2 text-xs">{q.class_name} · {q.semester}</td>
                  <td className="px-4 py-2">{q.lab_title}</td>
                  <td className="px-4 py-2 font-mono font-bold">{q.score}/{q.total}</td>
                  <td className="px-4 py-2 font-bold">{q.percent}%</td>
                  <td className="px-4 py-2 text-xs font-mono text-slate-500 whitespace-nowrap">{formatChennaiTime(q.submitted_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "logs" && (
          <table className="w-full text-xs">
            <thead className="bg-freeze uppercase text-heavy">
              <tr>
                <th className="px-4 py-2.5 text-left">Timestamp (IST · Chennai)</th>
                <th className="px-4 py-2.5 text-left">Role</th>
                <th className="px-4 py-2.5 text-left">Actor</th>
                <th className="px-4 py-2.5 text-left">Action</th>
                <th className="px-4 py-2.5 text-left">Details</th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((l) => (
                <tr key={l.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-mono text-slate-500 whitespace-nowrap">{formatChennaiTime(l.created_at)}</td>
                  <td className="px-4 py-2 font-bold uppercase">{l.role}</td>
                  <td className="px-4 py-2">{l.actor_name} ({l.actor_id})</td>
                  <td className="px-4 py-2 font-mono font-bold text-violet">{l.action}</td>
                  <td className="px-4 py-2 text-slate-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
