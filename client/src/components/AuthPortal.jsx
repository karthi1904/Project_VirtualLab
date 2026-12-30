// client/src/components/AuthPortal.jsx
// Separate Login & Register pages for Student, Staff, and Admin

import React, { useEffect, useState } from "react";
import { API, setToken } from "../api";

const CLASSES = [
  { name: "BSc CS I", semesters: ["Sem 1", "Sem 2"] },
  { name: "BSc CS II", semesters: ["Sem 3", "Sem 4"] },
  { name: "BSc CS III", semesters: ["Sem 5", "Sem 6"] },
  { name: "MSc CS I", semesters: ["Sem 1", "Sem 2"] },
  { name: "MSc CS II", semesters: ["Sem 3", "Sem 4"] }
];

const PORTAL_INFO = {
  student: {
    label: "Student Portal",
    db: "virtuallab.student_users",
    idLabel: "Roll No.",
    idPlaceholder: "e.g. CS25001",
    grad: "from-heavy via-violet to-ice",
    desc: "Practice 10 programs per lab, create your own files, run code, and submit lab records."
  },
  staff: {
    label: "Staff / Faculty Portal",
    db: "virtuallab.staff_users",
    idLabel: "Staff ID",
    idPlaceholder: "e.g. STAFF001",
    grad: "from-heavy via-[#3b607e] to-ice",
    desc: "View student submitted records by class & semester, inspect code, and give marks."
  },
  admin: {
    label: "Admin Control Portal",
    db: "virtuallab.admin_users",
    idLabel: "Admin ID",
    idPlaceholder: "e.g. ADMIN001",
    grad: "from-[#2d2f3f] via-heavy to-violet",
    desc: "Full access to students, staff, admins, submissions, marks, and system audit logs."
  }
};

export default function AuthPortal({ initialPortal = "student", onPortalChange, onAuth }) {
  const [portal, setPortal] = useState(initialPortal); // student | staff | admin
  const [mode, setMode] = useState("login");       // login | register

  useEffect(() => {
    setPortal(initialPortal);
    setMode("login");
    setError("");
    setForm((f) => ({ ...f, identifier: "", password: "" }));
  }, [initialPortal]);
  const [form, setForm] = useState({
    name: "",
    identifier: "",
    email: "",
    className: "BSc CS I",
    semester: "Sem 1",
    password: "",
    confirmPassword: "",
    extra: ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const info = PORTAL_INFO[portal];
  const activeClass = CLASSES.find((c) => c.name === form.className) || CLASSES[0];

  function switchPortal(p) {
    setPortal(p);
    setMode("login");
    setError("");
    setForm((f) => ({ ...f, identifier: "", password: "" }));
    if (onPortalChange) onPortalChange(p);
  }

  function handleClassChange(cls) {
    const found = CLASSES.find((c) => c.name === cls) || CLASSES[0];
    setForm((f) => ({ ...f, className: cls, semester: found.semesters[0] }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (mode === "register" && form.password !== form.confirmPassword) {
      return setError("Passwords do not match.");
    }
    setBusy(true);
    try {
      const res =
        mode === "register"
          ? await API.register(portal, form)
          : await API.login(portal, { identifier: form.identifier, password: form.password });
      setToken(res.token);
      onAuth(res.user);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-56px)] bg-gradient-to-br from-ice via-freeze to-lilac flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 grid grid-cols-1 md:grid-cols-12">
        {/* Left Portal Panel */}
        <div className={`md:col-span-5 bg-gradient-to-br ${info.grad} text-white p-8 flex flex-col justify-center items-center text-center`}>
          <div className="flex flex-col items-center">
            <div className="flex flex-col items-center gap-3 mb-5">
              <img src="/saasc-logo.jpg" alt="SAASC Logo" className="w-16 h-16 rounded-2xl object-contain bg-white p-1.5 shadow-md shrink-0" />
              <div>
                <div className="text-xl font-extrabold tracking-tight leading-tight">SAASC Virtual Lab</div>
                <div className="text-[11px] text-white/85 leading-snug">Srimad Andavan Arts &amp; Science College, Srirangam</div>
              </div>
            </div>
            <span className="inline-block text-[11px] uppercase tracking-wider font-bold bg-white/20 px-3 py-1 rounded-full mb-3">
              {info.label}
            </span>
            <h1 className="text-3xl font-extrabold leading-tight mb-3">Virtual CS Lab Simulator</h1>
<<<<<<< HEAD
            <p className="text-sm text-white/90 leading-relaxed max-w-xs">{info.desc}</p>
=======
            <p className="text-sm text-white/90 leading-relaxed">{info.desc}</p>
          </div>

          <div className="text-xs bg-black/25 rounded-lg px-3 py-2 border border-white/20">
            MySQL Table: <code className="font-mono font-bold">{info.db}</code>
>>>>>>> 76f3abdce0d5c29c77a0afdf1f214e2a82f0ce6e
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 md:p-8 flex flex-col justify-center">
          {/* Login / Register Toggle */}
          <div className="grid grid-cols-2 bg-freeze p-1 rounded-full mb-5">
            <button
              type="button"
              onClick={() => { setMode("login"); setError(""); }}
              className={`py-1.5 rounded-full text-sm font-bold ${mode === "login" ? "bg-violet text-white" : "text-heavy"}`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => { setMode("register"); setError(""); }}
              className={`py-1.5 rounded-full text-sm font-bold ${mode === "register" ? "bg-violet text-white" : "text-heavy"}`}
            >
              Register
            </button>
          </div>

          <h2 className="text-xl font-extrabold text-heavy mb-4">
            {info.label} — {mode === "login" ? "Sign In" : "Create Account"}
          </h2>

          {error && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "register" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-heavy mb-1">Full Name</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Full Name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-heavy mb-1">{info.idLabel}</label>
                    <input
                      required
                      value={form.identifier}
                      onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                      placeholder={info.idPlaceholder}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-heavy mb-1">Email</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={`${portal}@college.edu`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet"
                  />
                </div>

                {portal !== "admin" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-heavy mb-1">Class</label>
                      <select
                        value={form.className}
                        onChange={(e) => handleClassChange(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet"
                      >
                        {CLASSES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-heavy mb-1">Semester</label>
                      <select
                        value={form.semester}
                        onChange={(e) => setForm({ ...form, semester: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet"
                      >
                        {activeClass.semesters.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            {mode === "login" && (
              <div>
                <label className="block text-xs font-bold text-heavy mb-1">Email or {info.idLabel}</label>
                <input
                  required
                  value={form.identifier}
                  onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                  placeholder={info.idPlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet"
                />
              </div>
            )}

            <div className={mode === "register" ? "grid grid-cols-2 gap-3" : ""}>
              <div>
                <label className="block text-xs font-bold text-heavy mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 6 characters"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet"
                />
              </div>
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-bold text-heavy mb-1">Confirm Password</label>
                  <input
                    required
                    type="password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-violet text-white font-bold text-sm hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Please wait..." : mode === "login" ? `Login as ${portal.toUpperCase()}` : `Register as ${portal.toUpperCase()}`}
            </button>
          </form>

          {mode === "login" && portal === "student" && (
            <p className="mt-3 text-[11px] text-slate-500 text-center">
              Default Student: <code>STUDENT001</code> / <code>student123</code>
            </p>
          )}
          {mode === "login" && portal === "staff" && (
            <p className="mt-3 text-[11px] text-slate-500 text-center">
              Default Staff: <code>STAFF001</code> / <code>staff123</code>
            </p>
          )}
          {mode === "login" && portal === "admin" && (
            <p className="mt-3 text-[11px] text-slate-500 text-center">
              Default Admin: <code>ADMIN001</code> / <code>admin123</code>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
