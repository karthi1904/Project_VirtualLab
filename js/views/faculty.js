/* ============================================================================
   CampusVLab — Faculty / Guide Review Portal
   Simulated student cohort progress + current student live record review
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.FacultyView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  async function render(container) {
    CampusVLab.UI.setBreadcrumb(['CampusVLab', 'Faculty Portal']);
    const state = CampusVLab.Store.get();
    const myStats = CampusVLab.Store.getOverallStats();

    // Load real registered students from SQLite database
    let dbStudents = [];
    let dbLoaded = false;
    if (window.CampusVLab.API) {
      try {
        const res = await CampusVLab.API.getCohort();
        dbStudents = res.students || [];
        dbLoaded = true;
      } catch (e) {
        dbLoaded = false;
      }
    }

    const mappedDbStudents = dbStudents.map(s => ({
      userId: s.userId,
      rollNo: s.rollNo,
      name: s.isSelf ? `${s.name} (You · DB)` : `${s.name} (Registered)`,
      sem: s.sem,
      completed: s.isSelf ? myStats.completedLabs : s.completed,
      avgQuiz: s.isSelf ? (myStats.quizzesTaken ? myStats.quizAvg : 0) : s.avgQuiz,
      status: s.status,
      lastActive: s.isSelf ? 'Active now' : s.lastActive,
      isLive: s.isSelf,
      isDb: true
    }));

    const hasSelfInDb = mappedDbStudents.some(s => s.isLive);
    const liveSelfRow = !hasSelfInDb ? [{
      rollNo: state.profile.rollNo,
      name: `${state.profile.name} (You · Live)`,
      sem: state.profile.semester.replace('Semester ', 'Sem '),
      completed: myStats.completedLabs,
      avgQuiz: myStats.quizzesTaken ? myStats.quizAvg : 0,
      status: myStats.submittedCount >= myStats.totalLabs ? 'Pending Review' : (myStats.overallPct > 0 ? 'In Progress' : 'Not Started'),
      lastActive: 'Active now',
      isLive: true,
      isDb: false
    }] : [];

    // Combine real registered SQLite students with optional demo cohort rows
    const combined = [
      ...liveSelfRow,
      ...mappedDbStudents,
      ...state.cohort.filter(c => !mappedDbStudents.some(d => d.rollNo.toLowerCase() === c.rollNo.toLowerCase()))
    ];

    const avgCohortPct = Math.round(combined.reduce((s, x) => s + (x.completed / 6) * 100, 0) / combined.length);
    const quizVals = combined.filter(x => x.avgQuiz > 0).map(x => x.avgQuiz);
    const avgCohortQuiz = quizVals.length ? Math.round(quizVals.reduce((a, b) => a + b, 0) / quizVals.length) : 0;
    const pendingCount = combined.filter(x => x.status === 'Pending Review').length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Faculty & Guide Evaluation Portal</h1>
          <p class="page-subtitle">Cohort dashboard for <strong>${esc(state.profile.guideName)}</strong> · Review registered SQLite students, viva scores, and approve records.</p>
        </div>
        <button id="fac-export" class="btn btn-primary">
          ${CampusVLab.Icons.get('download', 15)} Export Class CSV
        </button>
      </div>

      <div class="callout ${dbLoaded ? 'callout-teal' : 'callout-amber'} mb-3 text-sm">
        ${dbLoaded
          ? `<strong>Database Connected:</strong> Showing <strong>${dbStudents.length}</strong> real registered student account(s) from SQLite (<code>data/campusvlab.db</code>) plus seeded demo records. Approve/Revise actions on registered students persist in the database!`
          : `<strong>Demo Mode Notice:</strong> Could not load live database cohort right now. Showing local demo records.`}
      </div>

      <div class="grid grid-4 mb-3">
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--primary-soft);color:var(--primary);">${CampusVLab.Icons.get('users', 22)}</div>
          <div><div class="kpi-value">${combined.length}</div><div class="kpi-label">Enrolled Students</div></div>
        </div>
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--accent-soft);color:var(--accent);">${CampusVLab.Icons.get('bars', 22)}</div>
          <div><div class="kpi-value">${avgCohortPct}%</div><div class="kpi-label">Avg Lab Completion</div></div>
        </div>
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--success-soft);color:var(--success);">${CampusVLab.Icons.get('award', 22)}</div>
          <div><div class="kpi-value">${avgCohortQuiz}%</div><div class="kpi-label">Avg Viva Quiz Score</div></div>
        </div>
        <div class="card card-compact kpi-card">
          <div class="kpi-icon" style="background:var(--warning-soft);color:var(--warning);">${CampusVLab.Icons.get('clock', 22)}</div>
          <div><div class="kpi-value">${pendingCount}</div><div class="kpi-label">Pending Reviews</div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Student Lab Submissions & Approval Queue</h3>
            <p class="card-subtitle">Filter by status or approve completed lab records</p>
          </div>
          <div class="flex gap-2" style="flex-wrap:wrap;">
            <input id="fac-search" class="input" style="width:210px;" placeholder="Search name or roll no..." />
            <select id="fac-filter" class="select" style="width:165px;">
              <option value="all">All Statuses</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Approved">Approved</option>
              <option value="In Progress">In Progress</option>
              <option value="Revision Needed">Revision Needed</option>
            </select>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Roll No.</th>
                <th>Student Name</th>
                <th>Labs Done</th>
                <th>Avg Viva Score</th>
                <th>Last Active</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="fac-tbody"></tbody>
          </table>
        </div>
      </div>
    `;

    function badgeFor(status) {
      if (status === 'Approved') return 'badge-green';
      if (status === 'Pending Review') return 'badge-amber';
      if (status === 'Revision Needed') return 'badge-red';
      return 'badge-blue';
    }

    function renderRows() {
      const q = container.querySelector('#fac-search').value.toLowerCase();
      const filter = container.querySelector('#fac-filter').value;
      const filtered = combined.filter(s => {
        const matchQ = s.name.toLowerCase().includes(q) || s.rollNo.toLowerCase().includes(q);
        const matchF = filter === 'all' || s.status === filter;
        return matchQ && matchF;
      });

      const tbody = container.querySelector('#fac-tbody');
      tbody.innerHTML = filtered.map(s => `
        <tr>
          <td class="mono font-bold">${esc(s.rollNo)}</td>
          <td>${esc(s.name)}</td>
          <td class="mono">${s.completed} / 6</td>
          <td class="mono"><strong>${s.avgQuiz ? s.avgQuiz + '%' : '—'}</strong></td>
          <td class="text-muted text-sm">${esc(s.lastActive)}</td>
          <td><span class="badge ${badgeFor(s.status)}">${esc(s.status)}</span></td>
          <td>
            ${s.isLive
              ? `<button class="btn btn-secondary btn-sm" onclick="CampusVLab.App.navigate('dashboard')">View Live</button>`
              : `
                <div class="flex gap-2">
                  <button class="btn btn-success btn-sm" data-approve="${esc(s.rollNo)}" data-uid="${s.userId || ''}">Approve</button>
                  <button class="btn btn-ghost btn-sm" data-revise="${esc(s.rollNo)}" data-uid="${s.userId || ''}">Revise</button>
                </div>
              `
            }
          </td>
        </tr>
      `).join('');

      async function handleReview(rollNo, userId, status, toastType) {
        if (userId && window.CampusVLab.API) {
          try {
            await CampusVLab.API.reviewStudent(Number(userId), status);
          } catch (err) {
            CampusVLab.UI.toast(err.message || 'Could not save review', 'error');
            return;
          }
        } else {
          CampusVLab.Store.updateCohortStatus(rollNo, status);
        }
        CampusVLab.UI.toast(`${status === 'Approved' ? 'Approved' : 'Marked revision requested for'} ${rollNo}`, toastType);
        render(container);
      }

      tbody.querySelectorAll('[data-approve]').forEach(btn => {
        btn.onclick = () => handleReview(btn.dataset.approve, btn.dataset.uid, 'Approved', 'success');
      });
      tbody.querySelectorAll('[data-revise]').forEach(btn => {
        btn.onclick = () => handleReview(btn.dataset.revise, btn.dataset.uid, 'Revision Needed', 'warning');
      });
    }

    container.querySelector('#fac-search').oninput = renderRows;
    container.querySelector('#fac-filter').onchange = renderRows;
    container.querySelector('#fac-export').onclick = () => {
      CampusVLab.UI.downloadCSV(
        'cs_virtual_lab_cohort_report.csv',
        ['Roll No', 'Student Name', 'Semester', 'Labs Completed', 'Avg Quiz Score (%)', 'Status'],
        combined.map(s => [s.rollNo, s.name, s.sem, `${s.completed}/6`, s.avgQuiz, s.status])
      );
    };

    renderRows();
  }

  return { render };
})();
