/* ============================================================================
   CampusVLab — Student Dashboard View
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.DashboardView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  function render(container) {
    CampusVLab.UI.setBreadcrumb(['CampusVLab', 'Dashboard']);
    const state = CampusVLab.Store.get();
    const labs = CampusVLab.Registry.getLabsByDepartment('cs');
    const stats = CampusVLab.Store.getOverallStats();
    const firstName = (state.profile.name || 'Student').split(' ')[0];

    container.innerHTML = `
      <section class="hero-banner">
        <div>
          <div class="hero-eyebrow">${CampusVLab.Icons.get('flask', 13)} Computer Science & Engineering · Phase 1 Prototype</div>
          <h1 class="hero-title">Welcome back, ${esc(firstName)}</h1>
          <p class="hero-desc">
            Explore 6 interactive Computer Science virtual labs running completely offline in your browser.
            Perform experiments, log real observations, pass viva quizzes, and print college-ready lab records.
          </p>
          <div class="hero-actions">
            <button class="btn hero-btn-light btn-lg" onclick="CampusVLab.App.navigate('lab:dsa')">
              ${CampusVLab.Icons.get('play', 16)} Launch DSA Lab
            </button>
            <button class="btn hero-btn-outline btn-lg" onclick="CampusVLab.App.navigate('departments')">
              ${CampusVLab.Icons.get('layers', 16)} View Dept Roadmap
            </button>
          </div>
        </div>
        <div class="hero-ring-card">
          <div style="font-size:11.5px;text-transform:uppercase;letter-spacing:0.06em;opacity:0.8;">Overall CS Progress</div>
          <div class="hero-ring-value">${stats.overallPct}%</div>
          <div class="hero-ring-label">${stats.completedLabs} of ${stats.totalLabs} labs completed</div>
          <div class="progress-track mt-3" style="background:rgba(255,255,255,0.2);">
            <div class="progress-fill" style="width:${stats.overallPct}%;background:#10b981;"></div>
          </div>
        </div>
      </section>

      <div class="grid grid-4">
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--primary-soft);color:var(--primary);">${CampusVLab.Icons.get('flask', 22)}</div>
          <div>
            <div class="kpi-value">${stats.totalLabs}</div>
            <div class="kpi-label">Active CS Virtual Labs</div>
          </div>
        </div>
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--success-soft);color:var(--success);">${CampusVLab.Icons.get('award', 22)}</div>
          <div>
            <div class="kpi-value">${stats.quizzesTaken ? stats.quizAvg + '%' : '—'}</div>
            <div class="kpi-label">Average Viva Quiz Score</div>
          </div>
        </div>
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--accent-soft);color:var(--accent);">${CampusVLab.Icons.get('table', 22)}</div>
          <div>
            <div class="kpi-value">${stats.totalObs}</div>
            <div class="kpi-label">Logged Observations</div>
          </div>
        </div>
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--purple-soft);color:var(--purple);">${CampusVLab.Icons.get('file', 22)}</div>
          <div>
            <div class="kpi-value">${stats.submittedCount} / ${stats.totalLabs}</div>
            <div class="kpi-label">Lab Records Submitted</div>
          </div>
        </div>
      </div>

      <div class="section-header">
        <div>
          <h2 class="section-title">Computer Science Virtual Labs</h2>
          <p class="section-desc">Each lab includes Theory, Interactive Simulator, Guided Tasks, Observation Log, Viva Quiz, and Printable Lab Record.</p>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-secondary btn-sm" onclick="CampusVLab.App.navigate('faculty')">
            ${CampusVLab.Icons.get('users', 14)} Open Faculty View
          </button>
        </div>
      </div>

      <div class="grid grid-3" id="dashboard-lab-grid">
        ${labs.map(lab => {
          const pct = CampusVLab.Store.getLabCompletionPercent(lab.id);
          const p = CampusVLab.Store.ensureLab(lab.id);
          const statusBadge = p.submittedAt
            ? `<span class="badge badge-green">Submitted</span>`
            : pct > 0
              ? `<span class="badge badge-blue">In Progress</span>`
              : `<span class="badge badge-slate">Ready</span>`;
          return `
            <article class="card lab-card" onclick="CampusVLab.App.navigate('lab:${lab.id}')">
              <div class="lab-card-top">
                <div class="flex gap-3" style="align-items:center;">
                  <div class="lab-icon-box" style="background:${lab.color};">${CampusVLab.Icons.get(lab.icon, 20)}</div>
                  <div>
                    <h3 class="lab-card-title">${esc(lab.shortTitle)}</h3>
                    <div class="lab-card-code">${esc(lab.code)} · ${esc(lab.semester)}</div>
                  </div>
                </div>
                ${statusBadge}
              </div>
              <p class="lab-card-desc">${esc(lab.description)}</p>
              <div class="lab-card-meta">
                <span class="badge badge-slate">${CampusVLab.Icons.get('clock', 12)} ${esc(lab.duration)}</span>
                <span class="badge badge-slate">${esc(lab.difficulty)}</span>
              </div>
              <div>
                <div class="flex-between text-sm text-muted mb-2">
                  <span>Completion</span>
                  <strong style="color:var(--text);">${pct}%</strong>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              </div>
              <div class="lab-card-foot">
                <span>${p.tasksCompleted.length}/${lab.tasks.length} tasks · ${p.observations.length} obs</span>
                <span class="font-bold" style="color:var(--primary);display:inline-flex;align-items:center;gap:4px;">Open Lab ${CampusVLab.Icons.get('arrowRight', 14)}</span>
              </div>
            </article>
          `;
        }).join('')}
      </div>

      <div class="grid grid-2 mt-4">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent Lab Activity</h3>
              <p class="card-subtitle">Saved automatically in browser localStorage</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${state.activity.slice(0, 6).map(a => `
              <div class="flex-between" style="padding:8px 10px;background:var(--surface-alt);border-radius:var(--radius-sm);font-size:13px;">
                <span>${esc(a.text)}</span>
                <span class="text-muted mono" style="font-size:11px;white-space:nowrap;">${esc(a.time)}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Multi-Department Expansion Plan</h3>
              <p class="card-subtitle">Modular architecture ready for Phase 2 after guide approval</p>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="CampusVLab.App.navigate('departments')">See all</button>
          </div>
          <div class="callout callout-teal mb-3 text-sm">
            <strong>Phase 1 (Current):</strong> Computer Science & Engineering is fully virtualized with 6 interactive labs.
          </div>
          <div class="flex" style="flex-wrap:wrap;gap:8px;">
            <span class="badge badge-green">CSE · 6 Labs Live</span>
            <span class="badge badge-slate">ECE · Planned</span>
            <span class="badge badge-slate">Physics · Planned</span>
            <span class="badge badge-slate">Chemistry · Planned</span>
            <span class="badge badge-slate">Mechanical · Planned</span>
            <span class="badge badge-slate">Civil · Planned</span>
          </div>
          <p class="text-sm text-muted mt-3">
            New departments register into <code>CampusVLab.Registry</code> without touching core layout, quiz, observation, or lab-record modules.
          </p>
        </div>
      </div>
    `;
  }

  return { render };
})();
