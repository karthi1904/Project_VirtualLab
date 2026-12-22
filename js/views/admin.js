/* ============================================================================
   CampusVLab — Super Admin Portal
   Full visibility & control over users, classes, attendance, marks & sessions
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.AdminView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);
  const CLASSES = ['BSc CS I', 'BSc CS II', 'BSc CS III', 'MSc CS I', 'MSc CS II'];
  let activeTab = 'users'; // users | attendance | marks | sessions

  async function render(container) {
    container.innerHTML = `<div class="card"><p class="text-muted">Loading database overview...</p></div>`;
    let data;
    try {
      data = await CampusVLab.API.getAdminOverview();
    } catch (err) {
      container.innerHTML = `<div class="callout" style="border-left-color:var(--danger);background:var(--danger-soft);"><strong>Access Denied:</strong> ${esc(err.message)}</div>`;
      return;
    }

    const { stats, users, attendance, marks, sessions } = data;
    const myId = CampusVLab.Store.get().profile.id;

    function draw() {
      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Super Admin Portal</h1>
            <p class="page-subtitle">Full database access across BSc CS (I–III) and MSc CS (I–II).</p>
          </div>
          <div class="flex gap-2">
            <button id="adm-create-btn" class="btn btn-primary btn-sm">+ Create User</button>
            <button id="adm-export-btn" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('download', 14)} Export CSV</button>
          </div>
        </div>

        <div class="grid grid-4 mb-3">
          <div class="card card-compact">
            <div class="text-sm text-muted">Total Users</div>
            <div class="stat-mini-value">${stats.totalUsers}</div>
            <div class="text-sm text-muted">${stats.students} students · ${stats.faculty} staff · ${stats.admins} admin</div>
          </div>
          <div class="card card-compact">
            <div class="text-sm text-muted">Attendance Logs</div>
            <div class="stat-mini-value">${stats.attendanceRecords}</div>
          </div>
          <div class="card card-compact">
            <div class="text-sm text-muted">Marks Records</div>
            <div class="stat-mini-value">${stats.markRecords}</div>
          </div>
          <div class="card card-compact">
            <div class="text-sm text-muted">Submitted Sessions</div>
            <div class="stat-mini-value">${stats.submittedSessions}</div>
          </div>
        </div>

        <div class="admin-tabs">
          <button class="lab-tab ${activeTab === 'users' ? 'active' : ''}" data-atab="users">Users (${users.length})</button>
          <button class="lab-tab ${activeTab === 'attendance' ? 'active' : ''}" data-atab="attendance">Attendance (${attendance.length})</button>
          <button class="lab-tab ${activeTab === 'marks' ? 'active' : ''}" data-atab="marks">Marks (${marks.length})</button>
          <button class="lab-tab ${activeTab === 'sessions' ? 'active' : ''}" data-atab="sessions">Lab Sessions (${sessions.length})</button>
        </div>

        <div id="adm-body"></div>
      `;

      const body = container.querySelector('#adm-body');

      if (activeTab === 'users') {
        body.innerHTML = `
          <div class="card">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Class</th><th>Role</th><th>Last Login</th><th>Action</th></tr></thead>
                <tbody>
                  ${users.map(u => `
                    <tr>
                      <td class="mono font-bold">${esc(u.rollNo)}</td>
                      <td>${esc(u.name)}</td>
                      <td class="text-sm">${esc(u.email)}</td>
                      <td>
                        <select class="select" style="width:120px;padding:4px 6px;" data-u-dept="${u.id}">
                          ${CLASSES.map(c => `<option value="${c}" ${u.department === c ? 'selected' : ''}>${c}</option>`).join('')}
                        </select>
                      </td>
                      <td>
                        <select class="select" style="width:115px;padding:4px 6px;" data-u-role="${u.id}" ${u.id === myId ? 'disabled' : ''}>
                          <option value="student" ${u.role === 'student' ? 'selected' : ''}>Student</option>
                          <option value="faculty" ${u.role === 'faculty' ? 'selected' : ''}>Staff</option>
                          <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Super Admin</option>
                        </select>
                      </td>
                      <td class="text-sm text-muted mono">${esc(u.lastLoginAt || '—')}</td>
                      <td>
                        <div class="flex gap-2">
                          <button class="btn btn-secondary btn-sm" data-u-save="${u.id}">Save</button>
                          ${u.id !== myId ? `<button class="btn btn-danger btn-sm" data-u-del="${u.id}" data-u-name="${esc(u.name)}">Delete</button>` : ''}
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;

        body.querySelectorAll('[data-u-save]').forEach(btn => {
          btn.onclick = async () => {
            const uid = Number(btn.dataset.uSave);
            const role = body.querySelector(`[data-u-role="${uid}"]`).value;
            const dept = body.querySelector(`[data-u-dept="${uid}"]`).value;
            try {
              await CampusVLab.API.updateUserRole(uid, role, dept);
              CampusVLab.UI.toast('User updated', 'success');
              render(container);
            } catch (err) {
              CampusVLab.UI.toast(err.message, 'error');
            }
          };
        });
        body.querySelectorAll('[data-u-del]').forEach(btn => {
          btn.onclick = async () => {
            if (!confirm(`Delete account "${btn.dataset.uName}" and all their records?`)) return;
            try {
              await CampusVLab.API.deleteUser(Number(btn.dataset.uDel));
              CampusVLab.UI.toast('User deleted', 'success');
              render(container);
            } catch (err) {
              CampusVLab.UI.toast(err.message, 'error');
            }
          };
        });
      } else if (activeTab === 'attendance') {
        body.innerHTML = `
          <div class="card">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Date</th><th>Roll No.</th><th>Student</th><th>Class</th><th>Lab</th><th>Status</th><th>Notes</th></tr></thead>
                <tbody>
                  ${attendance.length ? attendance.map(a => `
                    <tr>
                      <td class="mono">${esc(a.session_date)}</td>
                      <td class="mono font-bold">${esc(a.roll_no)}</td>
                      <td>${esc(a.student_name)}</td>
                      <td>${esc(a.department)}</td>
                      <td class="mono">${esc(a.lab_id.toUpperCase())}</td>
                      <td><span class="badge ${a.status === 'Present' ? 'badge-green' : a.status === 'Late' ? 'badge-amber' : 'badge-red'}">${esc(a.status)}</span></td>
                      <td class="text-sm text-muted">${esc(a.notes || '')}</td>
                    </tr>
                  `).join('') : `<tr><td colspan="7" class="text-muted" style="text-align:center;">No attendance records yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else if (activeTab === 'marks') {
        body.innerHTML = `
          <div class="card">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Roll No.</th><th>Student</th><th>Class</th><th>Lab</th><th>Score</th><th>Remarks</th><th>Updated</th></tr></thead>
                <tbody>
                  ${marks.length ? marks.map(m => `
                    <tr>
                      <td class="mono font-bold">${esc(m.roll_no)}</td>
                      <td>${esc(m.student_name)}</td>
                      <td>${esc(m.department)}</td>
                      <td class="mono">${esc(m.lab_id.toUpperCase())}</td>
                      <td class="mono"><strong>${m.score} / ${m.max_score}</strong></td>
                      <td class="text-sm">${esc(m.remarks || '—')}</td>
                      <td class="text-sm text-muted mono">${esc(m.updated_at)}</td>
                    </tr>
                  `).join('') : `<tr><td colspan="7" class="text-muted" style="text-align:center;">No marks recorded yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else {
        body.innerHTML = `
          <div class="card">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Roll No.</th><th>Student</th><th>Class</th><th>Lab</th><th>Status</th><th>Submitted At</th></tr></thead>
                <tbody>
                  ${sessions.length ? sessions.map(s => `
                    <tr>
                      <td class="mono font-bold">${esc(s.roll_no)}</td>
                      <td>${esc(s.student_name)}</td>
                      <td>${esc(s.department)}</td>
                      <td class="mono">${esc(s.lab_id.toUpperCase())}</td>
                      <td><span class="badge badge-green">${esc(s.status)}</span></td>
                      <td class="mono text-sm">${esc(s.submitted_at)}</td>
                    </tr>
                  `).join('') : `<tr><td colspan="6" class="text-muted" style="text-align:center;">No submitted lab sessions yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }

      container.querySelectorAll('[data-atab]').forEach(btn => {
        btn.onclick = () => { activeTab = btn.dataset.atab; draw(); };
      });

      container.querySelector('#adm-export-btn').onclick = () => {
        if (activeTab === 'users') {
          CampusVLab.UI.downloadCSV('all_users.csv', ['ID', 'Name', 'Email', 'Class', 'Role', 'Last Login'], users.map(u => [u.rollNo, u.name, u.email, u.department, u.role, u.lastLoginAt || '']));
        } else if (activeTab === 'attendance') {
          CampusVLab.UI.downloadCSV('all_attendance.csv', ['Date', 'ID', 'Name', 'Class', 'Lab', 'Status', 'Notes'], attendance.map(a => [a.session_date, a.roll_no, a.student_name, a.department, a.lab_id, a.status, a.notes || '']));
        } else if (activeTab === 'marks') {
          CampusVLab.UI.downloadCSV('all_marks.csv', ['ID', 'Name', 'Class', 'Lab', 'Score', 'Max', 'Remarks'], marks.map(m => [m.roll_no, m.student_name, m.department, m.lab_id, m.score, m.max_score, m.remarks || '']));
        } else {
          CampusVLab.UI.downloadCSV('all_sessions.csv', ['ID', 'Name', 'Class', 'Lab', 'Status', 'Submitted At'], sessions.map(s => [s.roll_no, s.student_name, s.department, s.lab_id, s.status, s.submitted_at]));
        }
      };

      container.querySelector('#adm-create-btn').onclick = () => {
        CampusVLab.UI.openModal({
          title: 'Create User Account',
          bodyHtml: `
            <div class="grid grid-2">
              <div><label class="field-label">Full Name</label><input id="cu-name" class="input" placeholder="e.g. Priya Devi" /></div>
              <div><label class="field-label">Roll / Staff ID</label><input id="cu-roll" class="input mono" placeholder="e.g. STAFF02" /></div>
              <div><label class="field-label">Email</label><input id="cu-email" type="email" class="input" placeholder="user@college.edu" /></div>
              <div><label class="field-label">Password</label><input id="cu-pw" type="password" class="input" placeholder="Min 6 chars" /></div>
              <div><label class="field-label">Class</label><select id="cu-dept" class="select">${CLASSES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
              <div><label class="field-label">Role</label><select id="cu-role" class="select"><option value="student">Student</option><option value="faculty">Staff / Faculty</option><option value="admin">Super Admin</option></select></div>
            </div>
          `,
          footerHtml: `<button class="btn btn-secondary" onclick="CampusVLab.UI.closeModal()">Cancel</button><button class="btn btn-primary" id="cu-submit">Create</button>`
        });
        document.getElementById('cu-submit').onclick = async () => {
          try {
            const res = await CampusVLab.API.createAdminUser({
              name: document.getElementById('cu-name').value.trim(),
              rollNo: document.getElementById('cu-roll').value.trim(),
              email: document.getElementById('cu-email').value.trim(),
              password: document.getElementById('cu-pw').value,
              department: document.getElementById('cu-dept').value,
              role: document.getElementById('cu-role').value
            });
            CampusVLab.UI.closeModal();
            CampusVLab.UI.toast(res.message, 'success');
            render(container);
          } catch (err) {
            CampusVLab.UI.toast(err.message, 'error');
          }
        };
      };
    }

    draw();
  }

  return { render };
})();
