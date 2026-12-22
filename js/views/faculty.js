/* ============================================================================
   CampusVLab — Staff / Faculty Portal
   Features: Attendance Management, Mark Scoring & Lab Record Approvals
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.FacultyView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);
  const CLASSES = ['All', 'BSc CS I', 'BSc CS II', 'BSc CS III', 'MSc CS I', 'MSc CS II'];
  const LAB_OPTS = [
    { id: 'dsa', label: 'DSA & Algorithms' },
    { id: 'dbms', label: 'DBMS & SQL' },
    { id: 'os', label: 'OS Scheduling' },
    { id: 'networks', label: 'Networks & OSI' },
    { id: 'digital', label: 'Digital Logic' },
    { id: 'coding', label: 'Programming Lab' }
  ];

  let activeTab = 'attendance'; // attendance | marks | reviews
  let selectedClass = 'All';
  let selectedLab = 'dsa';
  let selectedDate = new Date().toISOString().slice(0, 10);
  let searchText = '';

  async function render(container) {
    container.innerHTML = `<div class="card"><p class="text-muted">Loading students...</p></div>`;
    let students = [];
    try {
      const res = await CampusVLab.API.getCohort(selectedDate, selectedLab);
      students = res.students || [];
      selectedDate = res.date || selectedDate;
    } catch (err) {
      container.innerHTML = `<div class="callout" style="border-left-color:var(--danger);background:var(--danger-soft);"><strong>Error:</strong> ${esc(err.message)}</div>`;
      return;
    }

    // Track in-memory edits before Save
    const attEdits = {};
    const markEdits = {};
    students.forEach(s => {
      attEdits[s.userId] = { status: s.dayStatus || 'Present', notes: s.dayNotes || '' };
      markEdits[s.userId] = { score: s.labScore !== null && s.labScore !== undefined ? s.labScore : '', remarks: s.labRemarks || '' };
    });

    function filteredStudents() {
      const q = searchText.trim().toLowerCase();
      return students.filter(s => {
        const clsOk = selectedClass === 'All' || s.department === selectedClass;
        const qOk = !q || s.name.toLowerCase().includes(q) || s.rollNo.toLowerCase().includes(q);
        return clsOk && qOk;
      });
    }

    function draw() {
      const list = filteredStudents();
      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Staff / Faculty Portal</h1>
            <p class="page-subtitle">Manage student attendance, lab marks, and session approvals.</p>
          </div>
          <div class="flex gap-2">
            <button id="fac-export" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('download', 14)} Export CSV</button>
          </div>
        </div>

        <div class="lab-tabs">
          <button class="lab-tab ${activeTab === 'attendance' ? 'active' : ''}" data-ftab="attendance">Attendance</button>
          <button class="lab-tab ${activeTab === 'marks' ? 'active' : ''}" data-ftab="marks">Mark Scoring</button>
          <button class="lab-tab ${activeTab === 'reviews' ? 'active' : ''}" data-ftab="reviews">Lab Submissions</button>
        </div>

        <div class="control-bar">
          <div class="control-group">
            <label>Class</label>
            <select id="fac-class" class="select" style="width:140px;">
              ${CLASSES.map(c => `<option value="${c}" ${selectedClass === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="control-group">
            <label>Lab</label>
            <select id="fac-lab" class="select" style="width:170px;">
              ${LAB_OPTS.map(l => `<option value="${l.id}" ${selectedLab === l.id ? 'selected' : ''}>${l.label}</option>`).join('')}
            </select>
          </div>
          ${activeTab === 'attendance' ? `
            <div class="control-group">
              <label>Date</label>
              <input id="fac-date" type="date" class="input" style="width:155px;" value="${esc(selectedDate)}" />
            </div>
          ` : ''}
          <div class="control-group" style="margin-left:auto;">
            <input id="fac-search" class="input" style="width:190px;" placeholder="Search student or ID..." value="${esc(searchText)}" />
          </div>
        </div>

        <div id="fac-body"></div>
      `;

      const body = container.querySelector('#fac-body');

      if (!list.length) {
        body.innerHTML = `<div class="card"><p class="text-muted" style="margin:0;">No registered students found for this filter. Students appear here automatically once they register.</p></div>`;
      } else if (activeTab === 'attendance') {
        body.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Attendance — ${esc(selectedDate)}</h3>
                <p class="card-subtitle">${list.length} student(s) · Saved directly to SQLite</p>
              </div>
              <div class="flex gap-2">
                <button id="att-all-present" class="btn btn-secondary btn-sm">Mark All Present</button>
                <button id="att-save" class="btn btn-primary btn-sm">Save Attendance</button>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Roll No.</th><th>Student</th><th>Class</th><th>Overall %</th><th>Status (${esc(selectedDate)})</th><th>Note</th></tr></thead>
                <tbody>
                  ${list.map(s => {
                    const cur = attEdits[s.userId] || { status: 'Present', notes: '' };
                    return `
                      <tr>
                        <td class="mono font-bold">${esc(s.rollNo)}</td>
                        <td>${esc(s.name)}</td>
                        <td><span class="badge badge-slate">${esc(s.department)}</span></td>
                        <td class="mono">${s.attendanceTotal ? `${s.attendancePct}%` : '—'}</td>
                        <td>
                          <div class="att-btn-group">
                            ${['Present', 'Absent', 'Late'].map(st => `
                              <button type="button" class="att-btn ${st.toLowerCase()} ${cur.status === st ? 'active' : ''}" data-att-uid="${s.userId}" data-att-val="${st}">${st[0]}</button>
                            `).join('')}
                          </div>
                        </td>
                        <td><input class="input" style="min-width:140px;padding:5px 8px;" data-att-note="${s.userId}" value="${esc(cur.notes)}" placeholder="Optional note" /></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;

        body.querySelectorAll('[data-att-uid]').forEach(btn => {
          btn.onclick = () => {
            const uid = Number(btn.dataset.attUid);
            attEdits[uid].status = btn.dataset.attVal;
            draw();
          };
        });
        body.querySelectorAll('[data-att-note]').forEach(inp => {
          inp.oninput = () => { attEdits[Number(inp.dataset.attNote)].notes = inp.value; };
        });
        body.querySelector('#att-all-present').onclick = () => {
          list.forEach(s => { attEdits[s.userId].status = 'Present'; });
          draw();
        };
        body.querySelector('#att-save').onclick = async () => {
          const records = list.map(s => ({
            userId: s.userId,
            date: selectedDate,
            labId: selectedLab,
            status: attEdits[s.userId].status,
            notes: attEdits[s.userId].notes
          }));
          try {
            const res = await CampusVLab.API.saveAttendance(records);
            CampusVLab.UI.toast(res.message, 'success');
            render(container);
          } catch (err) {
            CampusVLab.UI.toast(err.message, 'error');
          }
        };
      } else if (activeTab === 'marks') {
        const labTitle = (LAB_OPTS.find(l => l.id === selectedLab) || {}).label || selectedLab;
        body.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Mark Scoring — ${esc(labTitle)}</h3>
                <p class="card-subtitle">Enter marks out of 100 and save to database.</p>
              </div>
              <button id="marks-save" class="btn btn-primary btn-sm">Save All Marks</button>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Roll No.</th><th>Student</th><th>Class</th><th>Quiz Avg</th><th>Overall Avg</th><th>Mark (/100)</th><th>Remarks</th></tr></thead>
                <tbody>
                  ${list.map(s => {
                    const m = markEdits[s.userId];
                    return `
                      <tr>
                        <td class="mono font-bold">${esc(s.rollNo)}</td>
                        <td>${esc(s.name)}</td>
                        <td><span class="badge badge-slate">${esc(s.department)}</span></td>
                        <td class="mono">${s.avgQuiz ? s.avgQuiz + '%' : '—'}</td>
                        <td class="mono">${s.avgMark !== null ? s.avgMark + '%' : '—'}</td>
                        <td><input type="number" min="0" max="100" step="0.5" class="input mono" style="width:92px;padding:5px 8px;" data-mark-score="${s.userId}" value="${esc(m.score)}" placeholder="0-100" /></td>
                        <td><input class="input" style="min-width:150px;padding:5px 8px;" data-mark-rem="${s.userId}" value="${esc(m.remarks)}" placeholder="Good work / Revise" /></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        body.querySelectorAll('[data-mark-score]').forEach(inp => {
          inp.oninput = () => { markEdits[Number(inp.dataset.markScore)].score = inp.value; };
        });
        body.querySelectorAll('[data-mark-rem]').forEach(inp => {
          inp.oninput = () => { markEdits[Number(inp.dataset.markRem)].remarks = inp.value; };
        });
        body.querySelector('#marks-save').onclick = async () => {
          const records = list
            .filter(s => markEdits[s.userId].score !== '' && markEdits[s.userId].score !== null)
            .map(s => ({
              userId: s.userId,
              labId: selectedLab,
              score: Number(markEdits[s.userId].score),
              maxScore: 100,
              remarks: markEdits[s.userId].remarks
            }));
          if (!records.length) {
            return CampusVLab.UI.toast('Enter at least one mark before saving.', 'warning');
          }
          try {
            const res = await CampusVLab.API.saveMarks(records);
            CampusVLab.UI.toast(res.message, 'success');
            render(container);
          } catch (err) {
            CampusVLab.UI.toast(err.message, 'error');
          }
        };
      } else {
        body.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Lab Submissions & Approvals</h3>
                <p class="card-subtitle">Review completed student sessions.</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Roll No.</th><th>Student</th><th>Class</th><th>Completed</th><th>Submitted</th><th>Attendance</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${list.map(s => {
                    const bCls = s.status === 'Approved' ? 'badge-green' : s.status === 'Pending Review' ? 'badge-amber' : s.status === 'Revision Needed' ? 'badge-red' : 'badge-blue';
                    return `
                      <tr>
                        <td class="mono font-bold">${esc(s.rollNo)}</td>
                        <td>${esc(s.name)}</td>
                        <td><span class="badge badge-slate">${esc(s.department)}</span></td>
                        <td class="mono">${s.completed} / 6</td>
                        <td class="mono">${s.submitted}</td>
                        <td class="mono">${s.attendanceTotal ? `${s.attendancePct}%` : '—'}</td>
                        <td><span class="badge ${bCls}">${esc(s.status)}</span></td>
                        <td>
                          <div class="flex gap-2">
                            <button class="btn btn-success btn-sm" data-rev-uid="${s.userId}" data-rev-st="Approved">Approve</button>
                            <button class="btn btn-ghost btn-sm" data-rev-uid="${s.userId}" data-rev-st="Revision Needed">Revise</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        body.querySelectorAll('[data-rev-uid]').forEach(btn => {
          btn.onclick = async () => {
            try {
              const res = await CampusVLab.API.reviewStudent(Number(btn.dataset.revUid), btn.dataset.revSt);
              CampusVLab.UI.toast(res.message, 'success');
              render(container);
            } catch (err) {
              CampusVLab.UI.toast(err.message, 'error');
            }
          };
        });
      }

      // Bind common controls
      container.querySelectorAll('[data-ftab]').forEach(btn => {
        btn.onclick = () => { activeTab = btn.dataset.ftab; draw(); };
      });
      container.querySelector('#fac-class').onchange = (e) => { selectedClass = e.target.value; draw(); };
      container.querySelector('#fac-lab').onchange = (e) => { selectedLab = e.target.value; render(container); };
      const dateEl = container.querySelector('#fac-date');
      if (dateEl) dateEl.onchange = (e) => { selectedDate = e.target.value; render(container); };
      container.querySelector('#fac-search').oninput = (e) => { searchText = e.target.value; draw(); };
      container.querySelector('#fac-export').onclick = () => {
        CampusVLab.UI.downloadCSV(
          `staff_${activeTab}_${selectedDate}.csv`,
          ['Roll No', 'Name', 'Class', 'Completed', 'Quiz Avg %', 'Attendance %', 'Lab Mark', 'Status'],
          list.map(s => [s.rollNo, s.name, s.department, `${s.completed}/6`, s.avgQuiz, s.attendancePct, s.labScore ?? '', s.status])
        );
      };
    }

    draw();
  }

  return { render };
})();
