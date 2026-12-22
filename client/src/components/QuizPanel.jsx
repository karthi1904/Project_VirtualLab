// client/src/components/QuizPanel.jsx
// Interactive 20-Question Lab Quiz with instant grading & SQLite submission

import React, { useEffect, useState } from "react";
import { API } from "../api";

export default function QuizPanel({ lab }) {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [latest, setLatest] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setResult(null);
    setAnswers({});
    API.getQuiz(lab.id).then((d) => {
      setQuestions(d.questions || []);
      setLatest(d.latest || null);
    });
  }, [lab.id]);

  const answeredCount = Object.keys(answers).length;

  async function handleSubmit() {
    if (answeredCount < questions.length) {
      if (!window.confirm(`You answered ${answeredCount} of ${questions.length}. Submit anyway?`)) return;
    }
    setBusy(true);
    try {
      const res = await API.submitQuiz(lab.id, answers);
      setResult(res);
      setLatest({ score: res.score, total: res.total, percent: res.percent, submitted_at: "Just now" });
    } finally {
      setBusy(false);
    }
  }

  function reviewFor(qid) {
    return result?.review?.find((r) => r.id === qid);
  }

  return (
    <div className="max-w-4xl mx-auto p-5 space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-heavy">{lab.title} — Quiz ({questions.length} Questions)</h2>
          <p className="text-xs text-slate-500">
            Answered: <strong>{answeredCount} / {questions.length}</strong>
            {latest && <> · Best/Latest Saved: <strong className="text-violet">{latest.score}/{latest.total} ({latest.percent}%)</strong></>}
          </p>
        </div>
        {result ? (
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded-full text-sm font-extrabold ${result.percent >= 50 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
              Score: {result.score}/{result.total} ({result.percent}%)
            </span>
            <button onClick={() => { setResult(null); setAnswers({}); }} className="px-3.5 py-1.5 rounded-full bg-heavy text-white text-xs font-bold">
              Retake
            </button>
          </div>
        ) : (
          <button onClick={handleSubmit} disabled={busy || !questions.length} className="px-5 py-2 rounded-full bg-violet text-white text-xs font-bold disabled:opacity-50">
            {busy ? "Submitting..." : "Submit Quiz"}
          </button>
        )}
      </div>

      {questions.map((q) => {
        const rev = reviewFor(q.id);
        return (
          <div key={q.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <p className="text-sm font-bold text-heavy mb-3">
              Q{q.qNum}. {q.question}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {q.options.map((opt, oi) => {
                const selected = answers[q.id] === oi;
                let cls = "border-slate-200 bg-freeze/40 hover:border-violet";
                if (rev) {
                  if (oi === rev.answerIndex) cls = "border-emerald-500 bg-emerald-50 font-bold text-emerald-900";
                  else if (selected && !rev.correct) cls = "border-rose-400 bg-rose-50 text-rose-800";
                } else if (selected) {
                  cls = "border-violet bg-lilac/60 font-bold text-heavy";
                }
                return (
                  <button
                    key={oi}
                    disabled={Boolean(rev)}
                    onClick={() => setAnswers((p) => ({ ...p, [q.id]: oi }))}
                    className={`text-left px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${cls}`}
                  >
                    <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200">
                      {String.fromCharCode(65 + oi)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {rev && (
              <div className="mt-2.5 text-xs bg-freeze px-3 py-2 rounded-lg text-heavy">
                <strong>{rev.correct ? "Correct!" : "Incorrect."}</strong> {rev.explanation}
              </div>
            )}
          </div>
        );
      })}

      {!result && questions.length > 0 && (
        <div className="flex justify-end pb-6">
          <button onClick={handleSubmit} disabled={busy} className="px-6 py-2.5 rounded-full bg-violet text-white text-sm font-bold shadow">
            {busy ? "Submitting..." : `Submit All ${questions.length} Answers`}
          </button>
        </div>
      )}
    </div>
  );
}
