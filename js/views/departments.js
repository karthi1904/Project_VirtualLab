/* ============================================================================
   CampusVLab — CS Classes View (BSc CS I, II, III & MSc CS I, II)
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.DepartmentsView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  function render(container) {
    const depts = CampusVLab.Registry.getDepartments();
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Computer Science Classes</h1>
          <p class="page-subtitle">BSc CS (I, II, III) and MSc CS (I, II)</p>
        </div>
      </div>

      <div class="grid grid-3">
        ${depts.map(d => `
          <article class="card" style="display:flex;flex-direction:column;gap:10px;border-top:4px solid ${esc(d.color)};">
            <div class="flex-between">
              <h3 class="card-title">${esc(d.name)}</h3>
              <span class="badge badge-green">Active</span>
            </div>
            <div class="text-sm font-bold">${esc(d.fullName || d.name)}</div>
            <p class="text-sm text-muted" style="margin:0;flex:1;">${esc(d.description)}</p>
            <button class="btn btn-primary btn-sm" onclick="CampusVLab.App.navigate('dashboard')">Open Labs</button>
          </article>
        `).join('')}
      </div>
    `;
  }

  return { render };
})();
