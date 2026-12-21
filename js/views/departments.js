/* ============================================================================
   CampusVLab — Multi-Department Roadmap & Extensible Architecture View
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.DepartmentsView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  function render(container) {
    CampusVLab.UI.setBreadcrumb(['CampusVLab', 'Departments']);
    const depts = CampusVLab.Registry.getDepartments();

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">College Virtual Lab Departments</h1>
          <p class="page-subtitle">Phase 1 launches Computer Science & Engineering. Other departments plug into the same platform after guide approval.</p>
        </div>
        <button id="show-arch-btn" class="btn btn-primary">
          ${CampusVLab.Icons.get('code', 15)} Plugin Architecture Spec
        </button>
      </div>

      <div class="grid grid-3">
        ${depts.map(d => {
          const isActive = d.status === 'active';
          return `
            <article class="card ${isActive ? '' : 'dept-card-locked'}" style="display:flex;flex-direction:column;gap:12px;">
              <div class="lab-card-top">
                <div class="flex gap-3" style="align-items:center;">
                  <div class="lab-icon-box" style="background:${d.color};">${CampusVLab.Icons.get(d.icon, 20)}</div>
                  <div>
                    <h3 class="lab-card-title">${esc(d.name)}</h3>
                    <div class="lab-card-code">${esc(d.code)} · ${d.labCount} Lab Modules</div>
                  </div>
                </div>
                <span class="badge ${isActive ? 'badge-green' : 'badge-amber'}">${isActive ? 'LIVE' : 'PLANNED'}</span>
              </div>
              <p class="lab-card-desc">${esc(d.description)}</p>
              <div>
                <div class="field-label">${isActive ? 'Virtual Labs Available Now' : 'Planned Experiments (Post-Approval)'}</div>
                <ul style="margin:4px 0 0;padding-left:18px;font-size:12.5px;color:var(--text-secondary);">
                  ${d.plannedModules.map(m => `<li style="margin-bottom:3px;">${esc(m)}</li>`).join('')}
                </ul>
              </div>
              <div style="margin-top:auto;padding-top:10px;border-top:1px solid var(--border);">
                ${isActive
                  ? `<button class="btn btn-primary btn-sm" style="width:100%;" onclick="CampusVLab.App.navigate('dashboard')">Explore CS Virtual Labs ${CampusVLab.Icons.get('arrowRight', 14)}</button>`
                  : `<button class="btn btn-secondary btn-sm" style="width:100%;" disabled>${CampusVLab.Icons.get('lock', 14)} Awaiting Guide Approval (${esc(d.phase)})</button>`
                }
              </div>
            </article>
          `;
        }).join('')}
      </div>

      <div class="card mt-4">
        <div class="card-header">
          <div>
            <h3 class="card-title">How Scaling to Other Departments Works</h3>
            <p class="card-subtitle">Zero refactoring required — built using the Registry & Lab-Shell Plugin Pattern</p>
          </div>
        </div>
        <div class="grid grid-3">
          <div class="stat-mini">
            <div class="stat-mini-label">Step 1 · Register Dept</div>
            <div class="text-sm mt-2">Add department metadata via <code>registerDepartment()</code> in <code>js/data/departments.js</code>.</div>
          </div>
          <div class="stat-mini">
            <div class="stat-mini-label">Step 2 · Add Lab Metadata</div>
            <div class="text-sm mt-2">Define Aim, Theory, Guided Tasks, Observation Columns & Viva MCQs via <code>registerLab()</code>.</div>
          </div>
          <div class="stat-mini">
            <div class="stat-mini-label">Step 3 · Mount Simulator</div>
            <div class="text-sm mt-2">Drop a new simulator file implementing <code>{ mount(container) }</code> via <code>registerLabEngine()</code>.</div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#show-arch-btn').onclick = () => {
      CampusVLab.UI.openModal({
        title: 'Multi-Department Plugin Contract (Guide Technical Note)',
        maxWidth: '640px',
        bodyHtml: `
          <p class="text-sm text-muted">To add a new department (e.g., <strong>Electronics & Communication</strong>) after Phase 1 approval, simply register its lab metadata and interactive simulator engine:</p>
          <pre class="code-editor" style="font-size:12px;">// 1. Register a new lab inside js/data/ece-labs.js
CampusVLab.Registry.registerLab({
  id: 'rc-circuit',
  departmentId: 'ece',
  code: 'EC201-LAB',
  title: 'RC Transient Response Lab',
  aim: 'Study capacitor charging/discharging curve...',
  obsColumns: ['R (Ω)', 'C (µF)', 'Time Constant τ', 'Peak V'],
  tasks: [...],
  quiz: [...]
});

// 2. Register simulator engine inside js/labs/lab-rc.js
CampusVLab.Registry.registerLabEngine('rc-circuit', {
  mount(container) { /* render interactive oscilloscope */ },
  unmount() { /* cleanup timers */ }
});</pre>
          <div class="callout callout-green mt-3 text-sm">
            The sidebar, progress tracker, observation table, viva quiz grader, faculty portal, and printable Lab Record PDF all work automatically for the new department!
          </div>
        `,
        footerHtml: `<button class="btn btn-primary" onclick="CampusVLab.UI.closeModal()">Close</button>`
      });
    };
  }

  return { render };
})();
