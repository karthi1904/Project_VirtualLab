/* ============================================================================
   CampusVLab — Standardized 6-Tab Lab Shell
   Tabs: Simulator | Aim & Theory | Tasks | Observations | Viva Quiz | Lab Record
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.LabShell = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);
  let activeLabId = null;
  let activeTab = 'simulator';

  function refreshBadges() {
    if (!activeLabId) return;
    const pctEl = document.getElementById('lab-shell-pct');
    const barEl = document.getElementById('lab-shell-bar');
    if (pctEl && barEl) {
      const pct = CampusVLab.Store.getLabCompletionPercent(activeLabId);
      pctEl.textContent = `${pct}%`;
      barEl.style.width = `${pct}%`;
    }
    if (CampusVLab.App && CampusVLab.App.renderSidebarLabs) {
      CampusVLab.App.renderSidebarLabs();
    }
  }

  function render(container, labId, initialTab) {
    // Cleanup previous simulator timers if any
    if (activeLabId) {
      const prevEngine = CampusVLab.Registry.getLabEngine(activeLabId);
      if (prevEngine && prevEngine.unmount) prevEngine.unmount();
    }

    const lab = CampusVLab.Registry.getLab(labId);
    if (!lab) {
      container.innerHTML = `<div class="card"><h3>Lab not found</h3><button class="btn btn-primary mt-2" onclick="CampusVLab.App.navigate('dashboard')">Back to Dashboard</button></div>`;
      return;
    }

    activeLabId = labId;
    activeTab = initialTab || 'simulator';
    CampusVLab.Store.markVisited(labId);
    CampusVLab.UI.setBreadcrumb(['CampusVLab', 'CS Labs', lab.shortTitle]);

    const pct = CampusVLab.Store.getLabCompletionPercent(labId);
    const prog = CampusVLab.Store.ensureLab(labId);

    const tabs = [
      { id: 'simulator', label: 'Try It', icon: 'play' },
      { id: 'theory', label: 'Theory', icon: 'book' },
      { id: 'tasks', label: `Tasks (${prog.tasksCompleted.length}/${lab.tasks.length})`, icon: 'checklist' },
      { id: 'observations', label: `Observations (${prog.observations.length})`, icon: 'table' },
      { id: 'quiz', label: 'Quiz', icon: 'quiz' },
      { id: 'report', label: 'Lab Record', icon: 'file' }
    ];

    const role = CampusVLab.App && CampusVLab.App.getRole ? CampusVLab.App.getRole() : 'student';
    container.innerHTML = `
      ${role === 'student' ? `
        <div class="student-session-bar">
          <div><strong>Lab Session Active:</strong> ${esc(lab.shortTitle)} ${prog.submittedAt ? `<span class="badge badge-green" style="margin-left:6px;">Submitted</span>` : ''}</div>
          <div class="flex gap-2">
            <button id="student-submit-exit" class="btn btn-primary btn-sm">${CampusVLab.Icons.get('check', 14)} Submit &amp; Exit Lab</button>
          </div>
        </div>
      ` : ''}

      <div class="lab-top-clean">
        <div>
          <h1 class="lab-title-clean">${esc(lab.shortTitle)}</h1>
        </div>
        <div style="min-width:150px;">
          <div class="flex-between text-sm mb-2">
            <span class="text-muted">Progress</span>
            <strong id="lab-shell-pct">${pct}%</strong>
          </div>
          <div class="progress-track"><div id="lab-shell-bar" class="progress-fill" style="width:${pct}%"></div></div>
        </div>
      </div>

      <div class="lab-tabs" role="tablist">
        ${tabs.map(t => `
          <button class="lab-tab ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}" role="tab">
            ${CampusVLab.Icons.get(t.icon, 15)}
            <span>${esc(t.label)}</span>
          </button>
        `).join('')}
      </div>

      <div id="lab-tab-content"></div>
    `;

    const submitExitBtn = container.querySelector('#student-submit-exit');
    if (submitExitBtn) {
      submitExitBtn.onclick = async () => {
        submitExitBtn.disabled = true;
        CampusVLab.Store.submitLabRecord(labId);
        try {
          await CampusVLab.API.submitSession(labId);
          CampusVLab.UI.toast(`${lab.shortTitle} submitted & attendance recorded!`, 'success');
        } catch (err) {
          CampusVLab.UI.toast(err.message || 'Submitted locally', 'warning');
        }
        CampusVLab.App.navigate('dashboard');
      };
    }

    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => {
        // Unmount simulator timers when leaving simulator tab
        if (activeTab === 'simulator' && btn.dataset.tab !== 'simulator') {
          const eng = CampusVLab.Registry.getLabEngine(labId);
          if (eng && eng.unmount) eng.unmount();
        }
        render(container, labId, btn.dataset.tab);
      };
    });

    const content = container.querySelector('#lab-tab-content');
    if (activeTab === 'simulator') {
      CampusVLab.Store.markSimulatorUsed(labId);
      const engine = CampusVLab.Registry.getLabEngine(labId);
      if (engine) engine.mount(content);
      refreshBadges();
    } else if (activeTab === 'theory') {
      renderTheory(content, lab);
    } else if (activeTab === 'tasks') {
      renderTasks(content, lab, () => render(container, labId, 'tasks'));
    } else if (activeTab === 'observations') {
      renderObservations(content, lab, () => render(container, labId, 'observations'));
    } else if (activeTab === 'quiz') {
      renderQuiz(content, lab, () => render(container, labId, 'quiz'));
    } else if (activeTab === 'report') {
      renderReport(content, lab, () => render(container, labId, 'report'));
    }
  }

  function renderTheory(el, lab) {
    const exps = lab.basicExperiments || [];
    el.innerHTML = `
      <div class="card">
        <div class="callout mb-3">
          <strong>Aim:</strong> ${esc(lab.aim)}
        </div>
        ${exps.length ? `
          <div class="theory-block">
            <h3>Basic Experiments</h3>
            ${exps.map((ex, i) => `
              <div class="exp-card">
                <h4>Experiment ${i + 1}: ${esc(ex.title)}</h4>
                <p><strong>Procedure:</strong> ${esc(ex.steps)}</p>
                ${ex.expected ? `<p class="mt-2"><strong>Expected Output:</strong> <code>${esc(ex.expected)}</code></p>` : ''}
              </div>
            `).join('')}
          </div>
        ` : ''}
        <div class="theory-block">
          <h3>Learning Objectives</h3>
          <ol>${lab.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ol>
        </div>
        ${lab.theory.map(sec => `
          <div class="theory-block">
            <h3>${esc(sec.heading)}</h3>
            ${sec.body ? `<p>${esc(sec.body)}</p>` : ''}
            ${sec.formula ? `<div class="formula-box">${esc(sec.formula)}</div>` : ''}
            ${sec.list ? `<ul>${sec.list.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
            ${sec.table ? `
              <div class="table-wrap mt-2">
                <table class="data-table">
                  <thead><tr>${sec.table.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
                  <tbody>${sec.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
                </table>
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderTasks(el, lab, refresh) {
    const p = CampusVLab.Store.ensureLab(lab.id);
    el.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Guided Practical Tasks</h3>
            <p class="card-subtitle">Most tasks auto-complete as you perform actions in the Simulator! You may also check them manually.</p>
          </div>
          <span class="badge badge-blue">${p.tasksCompleted.length} / ${lab.tasks.length} Done</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${lab.tasks.map((t, i) => {
            const done = p.tasksCompleted.includes(t.id);
            return `
              <label style="display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid ${done ? 'rgba(5,150,105,0.4)' : 'var(--border)'};background:${done ? 'var(--success-soft)' : 'var(--surface-alt)'};border-radius:var(--radius-md);cursor:pointer;">
                <input type="checkbox" data-task="${t.id}" ${done ? 'checked' : ''} style="margin-top:3px;width:17px;height:17px;accent-color:var(--success);" />
                <div style="flex:1;">
                  <div style="font-weight:600;color:var(--text);">Task ${i + 1}: ${esc(t.title)}</div>
                  <div class="text-sm text-muted mt-2"><strong>Hint:</strong> ${esc(t.hint)}</div>
                </div>
                <span class="badge ${done ? 'badge-green' : 'badge-slate'}">${done ? 'Completed' : 'Pending'}</span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;

    el.querySelectorAll('[data-task]').forEach(cb => {
      cb.onchange = () => {
        CampusVLab.Store.toggleTask(lab.id, cb.dataset.task, cb.checked);
        refreshBadges();
        refresh();
      };
    });
  }

  function renderObservations(el, lab, refresh) {
    const p = CampusVLab.Store.ensureLab(lab.id);
    el.innerHTML = `
      <div class="card mb-3">
        <div class="card-header">
          <div>
            <h3 class="card-title">Observation Log Table</h3>
            <p class="card-subtitle">Automatically recorded when you run experiments inside the Simulator Workbench.</p>
          </div>
          <div class="flex gap-2">
            <button id="obs-csv" class="btn btn-secondary btn-sm" ${!p.observations.length ? 'disabled' : ''}>${CampusVLab.Icons.get('download', 14)} Export CSV</button>
            <button id="obs-clear" class="btn btn-ghost btn-sm" ${!p.observations.length ? 'disabled' : ''}>Clear Log</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th><th>Time</th>${lab.obsColumns.map(c => `<th>${esc(c)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${p.observations.length
                ? p.observations.map((o, i) => `
                  <tr>
                    <td class="mono">${i + 1}</td>
                    <td class="mono text-muted text-sm">${esc(o.timestamp)}</td>
                    ${(o.cols || []).map(v => `<td class="mono text-sm">${esc(v)}</td>`).join('')}
                  </tr>
                `).join('')
                : `<tr><td colspan="${lab.obsColumns.length + 2}" class="text-muted" style="text-align:center;padding:20px;">No observations logged yet. Run an experiment in the Simulator tab!</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title mb-2">Student Analysis & Conclusion Notes</h3>
        <p class="text-sm text-muted mb-2">These notes appear directly in your printable College Lab Record.</p>
        <textarea id="obs-notes" class="textarea" rows="4" placeholder="Summarize what you observed, compare algorithms/circuits, and write your conclusion...">${esc(p.notes)}</textarea>
        <div class="mt-2" style="text-align:right;">
          <button id="obs-save-notes" class="btn btn-primary btn-sm">Save Notes</button>
        </div>
      </div>
    `;

    el.querySelector('#obs-save-notes').onclick = () => {
      CampusVLab.Store.saveNotes(lab.id, el.querySelector('#obs-notes').value);
      CampusVLab.UI.toast('Observation notes saved to Lab Record', 'success');
    };
    el.querySelector('#obs-clear').onclick = () => {
      CampusVLab.Store.clearObservations(lab.id);
      refreshBadges();
      refresh();
    };
    el.querySelector('#obs-csv').onclick = () => {
      CampusVLab.UI.downloadCSV(
        `${lab.id}_observations.csv`,
        ['Time', ...lab.obsColumns],
        p.observations.map(o => [o.timestamp, ...(o.cols || [])])
      );
    };
  }

  function renderQuiz(el, lab, refresh) {
    const p = CampusVLab.Store.ensureLab(lab.id);
    const saved = p.quiz;
    const selections = saved ? saved.answers.slice() : new Array(lab.quiz.length).fill(-1);
    let submitted = Boolean(saved);

    function draw() {
      el.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Viva / Self-Assessment Quiz</h3>
              <p class="card-subtitle">${lab.quiz.length} multiple-choice questions to check conceptual mastery before submission.</p>
            </div>
            ${submitted ? `<span class="badge ${saved && saved.score >= lab.quiz.length - 1 ? 'badge-green' : 'badge-amber'}">Score: ${saved.score} / ${saved.total} (${Math.round((saved.score / saved.total) * 100)}%)</span>` : ''}
          </div>

          ${lab.quiz.map((item, qi) => `
            <div class="quiz-question">
              <p class="quiz-q-text">Q${qi + 1}. ${esc(item.q)}</p>
              <div class="quiz-options">
                ${item.options.map((opt, oi) => {
                  let cls = 'quiz-option';
                  if (submitted) {
                    if (oi === item.answer) cls += ' correct';
                    else if (selections[qi] === oi && oi !== item.answer) cls += ' wrong';
                  } else if (selections[qi] === oi) {
                    cls += ' selected';
                  }
                  return `<button class="${cls}" data-q="${qi}" data-o="${oi}" ${submitted ? 'disabled' : ''}>
                    <span class="badge badge-slate mono">${String.fromCharCode(65 + oi)}</span>
                    <span>${esc(opt)}</span>
                  </button>`;
                }).join('')}
              </div>
              ${submitted ? `<div class="quiz-exp"><strong>Explanation:</strong> ${esc(item.exp)}</div>` : ''}
            </div>
          `).join('')}

          <div class="flex-between mt-3">
            ${submitted
              ? `<button id="quiz-retry" class="btn btn-secondary">Retake Quiz</button><span class="text-sm text-muted">Submitted: ${esc(saved.submittedAt)}</span>`
              : `<span class="text-sm text-muted">Select an option for every question to submit.</span><button id="quiz-submit" class="btn btn-primary">Submit Quiz</button>`
            }
          </div>
        </div>
      `;

      if (!submitted) {
        el.querySelectorAll('[data-q]').forEach(btn => {
          btn.onclick = () => {
            selections[Number(btn.dataset.q)] = Number(btn.dataset.o);
            draw();
          };
        });
        el.querySelector('#quiz-submit').onclick = () => {
          if (selections.some(s => s === -1)) {
            CampusVLab.UI.toast('Please answer all questions before submitting', 'warning');
            return;
          }
          let score = 0;
          lab.quiz.forEach((item, i) => { if (selections[i] === item.answer) score++; });
          CampusVLab.Store.saveQuiz(lab.id, selections, score, lab.quiz.length);
          CampusVLab.UI.toast(`Quiz submitted! Score: ${score}/${lab.quiz.length}`, 'success');
          refreshBadges();
          refresh();
        };
      } else {
        el.querySelector('#quiz-retry').onclick = () => {
          submitted = false;
          for (let i = 0; i < selections.length; i++) selections[i] = -1;
          draw();
        };
      }
    }
    draw();
  }

  function buildReportHTML(lab) {
    const state = CampusVLab.Store.get();
    const prof = state.profile;
    const p = CampusVLab.Store.ensureLab(lab.id);
    const today = new Date().toLocaleDateString();

    return `
      <div class="report-preview">
        <div class="report-header">
          <h2>${esc(prof.institution)}</h2>
          <p>Department of ${esc(prof.department)} — Virtual Laboratory Record</p>
        </div>

        <div class="report-meta">
          <div><strong>Student Name:</strong> ${esc(prof.name)}</div>
          <div><strong>Register / Roll No.:</strong> ${esc(prof.rollNo)}</div>
          <div><strong>Semester:</strong> ${esc(prof.semester)}</div>
          <div><strong>Date:</strong> ${esc(today)}</div>
          <div><strong>Lab Code & Title:</strong> ${esc(lab.code)} — ${esc(lab.title)}</div>
          <div><strong>Faculty Guide:</strong> ${esc(prof.guideName)}</div>
        </div>

        <div class="report-section">
          <h4>1. Aim</h4>
          <p>${esc(lab.aim)}</p>
        </div>

        <div class="report-section">
          <h4>2. Completed Tasks (${p.tasksCompleted.length} / ${lab.tasks.length})</h4>
          <ul style="margin:4px 0;padding-left:20px;">
            ${lab.tasks.map(t => `<li>${p.tasksCompleted.includes(t.id) ? '☑' : '☐'} ${esc(t.title)}</li>`).join('')}
          </ul>
        </div>

        <div class="report-section">
          <h4>3. Observation Table (${p.observations.length} entries)</h4>
          ${p.observations.length ? `
            <table style="width:100%;border-collapse:collapse;font-size:12px;">
              <thead>
                <tr>
                  <th style="border:1px solid #94a3b8;padding:6px;text-align:left;background:#f1f5f9;">#</th>
                  ${lab.obsColumns.map(c => `<th style="border:1px solid #94a3b8;padding:6px;text-align:left;background:#f1f5f9;">${esc(c)}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${p.observations.slice(0, 12).map((o, i) => `
                  <tr>
                    <td style="border:1px solid #94a3b8;padding:6px;">${i + 1}</td>
                    ${(o.cols || []).map(v => `<td style="border:1px solid #94a3b8;padding:6px;">${esc(v)}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : `<p style="font-style:italic;color:#64748b;">No simulator observations recorded yet.</p>`}
        </div>

        <div class="report-section">
          <h4>4. Viva / Self-Assessment Score</h4>
          <p>${p.quiz ? `Score Achieved: <strong>${p.quiz.score} / ${p.quiz.total} (${Math.round((p.quiz.score / p.quiz.total) * 100)}%)</strong> — Completed on ${esc(p.quiz.submittedAt)}` : 'Not attempted yet.'}</p>
        </div>

        <div class="report-section">
          <h4>5. Student Conclusion & Notes</h4>
          <p>${p.notes ? esc(p.notes) : 'The experiment was executed and verified successfully using CampusVLab Virtual CS Laboratory.'}</p>
        </div>

        <div class="report-signatures">
          <div class="sig-line">Student Signature (${esc(prof.name)})</div>
          <div class="sig-line">Faculty / Guide Signature (${esc(prof.guideName)})</div>
        </div>
      </div>
    `;
  }

  function renderReport(el, lab, refresh) {
    const p = CampusVLab.Store.ensureLab(lab.id);
    const reportHtml = buildReportHTML(lab);

    el.innerHTML = `
      <div class="flex-between mb-3" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h3 class="card-title">Printable College Lab Record</h3>
          <p class="card-subtitle">Formatted cleanly for A4 PDF export or physical record submission.</p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button id="rep-edit-prof" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('edit', 14)} Edit Details</button>
          <button id="rep-print" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('printer', 14)} Print / Save PDF</button>
          <button id="rep-submit" class="btn btn-success btn-sm">${CampusVLab.Icons.get('check', 14)} ${p.submittedAt ? 'Re-Submit Record' : 'Submit to Faculty'}</button>
        </div>
      </div>
      ${p.submittedAt ? `<div class="callout callout-green mb-3 text-sm"><strong>Submitted!</strong> This lab record was submitted locally on ${esc(p.submittedAt)} and is visible in the Faculty Portal.</div>` : ''}
      ${reportHtml}
    `;

    el.querySelector('#rep-edit-prof').onclick = () => CampusVLab.UI.openProfileModal(() => {
      CampusVLab.App.syncProfile();
      refresh();
    });
    el.querySelector('#rep-print').onclick = () => CampusVLab.UI.printHtml(reportHtml);
    el.querySelector('#rep-submit').onclick = () => {
      CampusVLab.Store.submitLabRecord(lab.id);
      CampusVLab.UI.toast(`${lab.shortTitle} lab record submitted!`, 'success');
      refreshBadges();
      refresh();
    };
  }

  return { render, refreshBadges };
})();
