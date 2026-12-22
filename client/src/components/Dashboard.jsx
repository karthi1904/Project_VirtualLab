// client/src/components/Dashboard.jsx
// Clean, real-data Dashboard showing KPIs, semester labs, progress chart & recent activity

import React from "react";

export default function Dashboard({ user, labs = [], submissions = [], quizzes = [], onOpenLab, onNavigate }) {
  const myLabs = labs.filter((l) => l.degree === user.className && l.semester === user.semester);
  const gradedSubs = submissions.filter((s) => s.mark !== null && s.mark !== undefined);
  const avgMark = gradedSubs.length
    ? Math.round(gradedSubs.reduce((sum, s) => sum + (s.mark / (s.max_mark || 100)) * 100, 0) / gradedSubs.length)
    : null;
  const avgQuiz = quizzes.length
    ? Math.round(quizzes.reduce((sum, q) => sum + (q.percent || 0), 0) / quizzes.length)
    : null;

  const uniqueQuizLabs = new Set(quizzes.map((q) => q.lab_id)).size;
  const uniqueSubLabs = new Set(submissions.map((s) => s.lab_id)).size;
  const totalLabs = labs.length || 12;
  const overallPct = Math.round(((uniqueQuizLabs + uniqueSubLabs) / (totalLabs * 2)) * 100);

  // Latest quiz score per lab for the bar chart
  const latestByLab = {};
  for (const q of quizzes) {
    if (!latestByLab[q.lab_id]) latestByLab[q.lab_id] = q;
  }
  const chartItems = Object.values(latestByLab).slice(0, 6);

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm border-t-4 border-t-violet">
          <div className="text-xs font-bold uppercase text-slate-500">Available Labs</div>
          <div className="text-3xl font-extrabold text-heavy mt-1">{totalLabs}</div>
          <div className="text-xs text-slate-500 mt-1">{totalLabs * 10} basic programs</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm border-t-4 border-t-ice">
          <div className="text-xs font-bold uppercase text-slate-500">Records Submitted</div>
          <div className="text-3xl font-extrabold text-heavy mt-1">{submissions.length}</div>
          <div className="text-xs text-slate-500 mt-1">{gradedSubs.length} graded by staff</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm border-t-4 border-t-lilac">
          <div className="text-xs font-bold uppercase text-slate-500">Quizzes Taken</div>
          <div className="text-3xl font-extrabold text-heavy mt-1">{uniqueQuizLabs} / {totalLabs}</div>
          <div className="text-xs text-slate-500 mt-1">{quizzes.length} total attempt(s)</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm border-t-4 border-t-heavy">
          <div className="text-xs font-bold uppercase text-slate-500">Average Score</div>
          <div className="text-3xl font-extrabold text-violet mt-1">
            {avgQuiz !== null ? `${avgQuiz}%` : avgMark !== null ? `${avgMark}%` : "—"}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Quiz: {avgQuiz !== null ? `${avgQuiz}%` : "—"} · Marks: {avgMark !== null ? `${avgMark}%` : "—"}
          </div>
        </div>
      </div>

      {/* Overall Progress */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-base font-extrabold text-heavy">Overall Lab Progress</h2>
            <p className="text-xs text-slate-500">Based on labs where you submitted a record or completed the 20-question quiz.</p>
          </div>
          <span className="font-mono text-lg font-extrabold text-violet">{overallPct}%</span>
        </div>
        <div className="w-full h-3 rounded-full bg-freeze overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-ice via-lilac to-violet transition-all duration-300"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {/* Your Semester Labs + Quiz Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-extrabold text-heavy">
              Your Semester ({user.className} · {user.semester})
            </h2>
            <button onClick={() => onNavigate("labs")} className="text-xs font-bold text-violet hover:underline">
              View all {totalLabs} labs →
            </button>
          </div>
          <div className="space-y-2.5">
            {(myLabs.length ? myLabs : labs.slice(0, 2)).map((lab) => (
              <div
                key={lab.id}
                className="p-3.5 rounded-xl bg-freeze border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-heavy truncate">{lab.title}</div>
                  <div className="text-xs text-slate-600">10 programs · 20-question quiz</div>
                </div>
                <button
                  onClick={() => onOpenLab(lab)}
                  className="px-4 py-1.5 rounded-full bg-violet text-white text-xs font-bold shrink-0 hover:opacity-90"
                >
                  Open »
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-extrabold text-heavy">Quiz Performance</h2>
            <button onClick={() => onNavigate("quizzes")} className="text-xs font-bold text-violet hover:underline">
              All scores →
            </button>
          </div>
          {chartItems.length === 0 ? (
            <div className="h-32 rounded-lg bg-freeze/60 grid place-items-center text-xs text-slate-500 p-4 text-center">
              No quizzes attempted yet. Open any lab and take its 20-question quiz!
            </div>
          ) : (
            <div className="space-y-2.5">
              {chartItems.map((q) => (
                <div key={q.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-4 font-semibold text-heavy truncate">{q.lab_title}</span>
                  <div className="col-span-6 h-3 rounded-full bg-freeze overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, q.percent)}%`,
                        background: q.percent >= 70 ? "#8458B3" : q.percent >= 50 ? "#A0D2EB" : "#ef4444"
                      }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-mono font-bold text-heavy">{q.percent}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity: Submissions & Quizzes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-freeze border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-heavy">Recent Lab Submissions</h3>
            <button onClick={() => onNavigate("records")} className="text-xs font-bold text-violet hover:underline">See all</button>
          </div>
          <div className="divide-y divide-slate-100">
            {submissions.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">No submissions yet.</p>
            ) : submissions.slice(0, 5).map((s) => (
              <div key={s.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-heavy truncate">{s.lab_title}</div>
                  <div className="text-slate-500 font-mono">{s.filename}</div>
                </div>
                <span className="font-mono font-bold px-2 py-0.5 rounded-full bg-lilac text-heavy shrink-0">
                  {s.mark !== null ? `${s.mark}/100` : s.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-freeze border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-heavy">Recent Quiz Attempts</h3>
            <button onClick={() => onNavigate("quizzes")} className="text-xs font-bold text-violet hover:underline">See all</button>
          </div>
          <div className="divide-y divide-slate-100">
            {quizzes.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">No quiz attempts yet.</p>
            ) : quizzes.slice(0, 5).map((q) => (
              <div key={q.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-heavy truncate">{q.lab_title}</div>
                  <div className="text-slate-500 font-mono">{q.submitted_at}</div>
                </div>
                <span className="font-mono font-bold px-2 py-0.5 rounded-full bg-ice text-heavy shrink-0">
                  {q.score}/{q.total} ({q.percent}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
