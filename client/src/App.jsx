// client/src/App.jsx
import React, { useEffect, useState } from "react";
import { API, getToken, setToken } from "./api";
import AuthPortal from "./components/AuthPortal";
import StudentPortal from "./components/StudentPortal";
import StaffPortal from "./components/StaffPortal";
import AdminPortal from "./components/AdminPortal";

const PORTALS = [
  { id: "student", label: "Student Login", desc: "Labs, Editor & Quiz" },
  { id: "staff", label: "Staff / Faculty Login", desc: "Records & Marks" },
  { id: "admin", label: "Admin Login", desc: "Full Database & Logs" }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authPortal, setAuthPortal] = useState("student");

  useEffect(() => {
    if (!getToken()) {
      setChecking(false);
      return;
    }
    API.me()
      .then((res) => setUser(res.user))
      .catch(() => { setToken(null); setUser(null); })
      .finally(() => setChecking(false));
  }, []);

  async function handleLogout(nextPortal) {
    try { await API.logout(); } catch {}
    setToken(null);
    setUser(null);
    setMenuOpen(false);
    if (nextPortal) setAuthPortal(nextPortal);
  }

  async function handlePortalSwitch(portalId) {
    setMenuOpen(false);
    if (user && user.role === portalId) return; // already in this portal
    if (user) {
      try { await API.logout(); } catch {}
      setToken(null);
      setUser(null);
    }
    setAuthPortal(portalId);
  }

  // Reusable Left Toggle Sidebar Menu
  const leftDrawer = (
    <>
      {menuOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-64 bg-heavy text-white z-50 shadow-2xl transform transition-transform duration-200 flex flex-col ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-14 px-4 border-b border-white/15 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-ice via-lilac to-violet flex items-center justify-center font-black text-xs text-white">
              CS
            </div>
            <span className="font-extrabold text-base">CampusVLab</span>
          </div>
          <button
            onClick={() => setMenuOpen(false)}
            className="w-8 h-8 rounded-lg hover:bg-white/10 text-xl leading-none"
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        <div className="p-3 flex-1 space-y-1.5">
          <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-ice">
            Portals &amp; Login
          </div>
          {PORTALS.map((p) => {
            const active = (!user && authPortal === p.id) || (user && user.role === p.id);
            return (
              <button
                key={p.id}
                onClick={() => handlePortalSwitch(p.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition ${
                  active ? "bg-violet text-white font-bold" : "text-freeze hover:bg-white/10"
                }`}
              >
                <div className="text-sm font-bold">{p.label}</div>
                <div className={`text-[11px] ${active ? "text-ice" : "text-white/60"}`}>{p.desc}</div>
              </button>
            );
          })}
        </div>

        {user && (
          <div className="p-3 border-t border-white/15">
            <div className="text-xs text-white/75 mb-2 px-1 truncate">
              Signed in as <strong className="text-white">{user.name}</strong>
            </div>
            <button
              onClick={() => handleLogout(user.role)}
              className="w-full py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold"
            >
              Logout
            </button>
          </div>
        )}
      </aside>
    </>
  );

  const toggleButton = (
    <button
      onClick={() => setMenuOpen((v) => !v)}
      className="w-9 h-9 rounded-lg border border-slate-300 bg-white hover:bg-freeze flex flex-col items-center justify-center gap-1 shrink-0"
      aria-label="Toggle menu"
      title="Menu"
    >
      <span className="w-4 h-0.5 bg-heavy rounded" />
      <span className="w-4 h-0.5 bg-heavy rounded" />
      <span className="w-4 h-0.5 bg-heavy rounded" />
    </button>
  );

  if (checking) {
    return <div className="min-h-screen grid place-items-center bg-freeze text-heavy font-bold">Loading CampusVLab...</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-freeze text-heavy">
      {leftDrawer}

      {/* Clean Top Bar with Left Toggle Menu */}
      <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          {toggleButton}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-ice via-lilac to-violet flex items-center justify-center text-white font-black text-sm">
              CS
            </div>
            <span className="font-extrabold text-lg tracking-tight text-heavy">CampusVLab</span>
            <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-lilac text-heavy">
              {user ? user.role : authPortal}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden sm:inline text-xs font-semibold text-slate-600">
                {user.name} · {user.identifier} ({user.className} {user.semester})
              </span>
              <button
                onClick={() => handleLogout(user.role)}
                className="px-3.5 py-1.5 rounded-full border border-slate-300 text-xs font-bold text-heavy hover:border-violet hover:text-violet"
              >
                Logout
              </button>
            </>
          ) : (
            <span className="hidden sm:inline text-xs font-semibold text-slate-500">
              Click ☰ menu to switch Student / Staff / Admin
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!user ? (
          <AuthPortal initialPortal={authPortal} onPortalChange={setAuthPortal} onAuth={(u) => setUser(u)} />
        ) : (
          <>
            {user.role === "admin" && <AdminPortal user={user} />}
            {user.role === "staff" && <StaffPortal user={user} />}
            {user.role === "student" && <StudentPortal user={user} />}
          </>
        )}
      </main>
    </div>
  );
}
