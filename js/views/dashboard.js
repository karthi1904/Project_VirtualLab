/* ============================================================================
   CampusVLab — Clean W3Schools-Style Home Page (Minimal Purple / Ice Palette)
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.DashboardView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  const BANDS = {
    dsa: {
      title: 'DSA & Algorithms',
      tagline: 'Visualize sorting, trees, and graph traversals step by step.',
      bg: 'var(--band-amber)',
      accent: '#8458B3',
      exampleTitle: 'Quick Sort Example',
      code: `function quickSort(arr, low, high) {\n  if (low < high) {\n    const p = partition(arr, low, high);\n    quickSort(arr, low, p - 1);\n    quickSort(arr, p + 1, high);\n  }\n}`
    },
    dbms: {
      title: 'DBMS & SQL',
      tagline: 'Write and run real SQL queries on a live college database.',
      bg: 'var(--band-coral)',
      accent: '#494D5F',
      exampleTitle: 'SQL Query Example',
      code: `SELECT name, dept, cgpa\nFROM students\nWHERE dept = 'CSE' AND cgpa > 8.5\nORDER BY cgpa DESC;`
    },
    os: {
      title: 'OS Scheduling',
      tagline: 'Simulate FCFS, SJF, SRTF, Round Robin & Priority with Gantt charts.',
      bg: 'var(--band-rose)',
      accent: '#8458B3',
      exampleTitle: 'Scheduling Formulas',
      code: `TAT = Completion Time - Arrival Time\nWT  = Turnaround Time - Burst Time\nRT  = First Start Time - Arrival Time\nCPU = (Busy Time / Total Span) * 100`
    },
    networks: {
      title: 'Computer Networks',
      tagline: 'Calculate CIDR subnets and trace packets across 7 OSI layers.',
      bg: 'var(--band-magenta)',
      accent: '#494D5F',
      exampleTitle: 'CIDR /26 Example',
      code: `IP Address : 192.168.10.45 /26\nNetwork ID : 192.168.10.0\nBroadcast  : 192.168.10.63\nUsable IPs : 62 hosts`
    },
    digital: {
      title: 'Digital Logic',
      tagline: 'Flip switches on gates, adders & MUX circuits with live truth tables.',
      bg: 'var(--band-orchid)',
      accent: '#8458B3',
      exampleTitle: 'Half Adder Logic',
      code: `Sum   = A XOR B   (1 ^ 1 = 0)\nCarry = A AND B   (1 & 1 = 1)\n\nInputs: A = 1, B = 1  ->  Sum=0, C=1`
    },
    coding: {
      title: 'Programming Lab',
      tagline: 'Multi-language editor for Python, Java, C, C++, JS, HTML & SQL.',
      bg: 'var(--surface)',
      accent: '#494D5F',
      exampleTitle: 'Multi-Language Example',
      code: `# main.py / Main.java / main.c / index.html\nnum = int(input() or 5)\nprint(f"{num}! =", 120)`
    }
  };

  function render(container) {
    const state = CampusVLab.Store.get();
    const labs = CampusVLab.Registry.getLabsByDepartment('cs');
    const stats = CampusVLab.Store.getOverallStats();
    const firstName = (state.profile.name || 'Student').split(/\s+/)[0];
    const role = CampusVLab.App.getRole();

    container.innerHTML = `
      <section class="w3-hero">
        <h1>Learn by Doing</h1>
        <p>${esc(state.profile.department || 'Computer Science')} · Interactive Virtual CS Labs</p>
        <form id="hero-search-form" class="w3-hero-search">
          <input id="hero-search-input" type="search" placeholder="Search labs, e.g. Python, SQL, Sorting..." autocomplete="off" />
          <button type="submit">Search</button>
        </form>
        <a href="#lab:coding" class="w3-hero-link" id="hero-start-link">Open Multi-Language Programming Lab →</a>
      </section>

      <section class="w3-status-strip">
        <div class="w3-status-inner">
          <span>Welcome, <strong>${esc(firstName)}</strong> &nbsp;·&nbsp; ${stats.completedLabs}/${stats.totalLabs} labs done</span>
          <div class="flex gap-2" style="align-items:center;flex-wrap:wrap;">
            ${role === 'student' ? `<span id="student-mini-summary" class="text-sm text-muted"></span>` : ''}
            <div class="w3-status-bar">
              <div class="progress-track" style="flex:1;"><div class="progress-fill" style="width:${stats.overallPct}%"></div></div>
              <strong class="mono">${stats.overallPct}%</strong>
            </div>
          </div>
        </div>
      </section>

      <div id="home-lab-bands">
        ${labs.map(lab => {
          const b = BANDS[lab.id] || {
            title: lab.shortTitle,
            tagline: lab.description,
            bg: 'var(--surface)',
            accent: '#8458B3',
            exampleTitle: 'Lab Preview',
            code: lab.code
          };
          const pct = CampusVLab.Store.getLabCompletionPercent(lab.id);
          return `
            <section class="w3-band" style="background:${b.bg};--band-accent:${b.accent};">
              <div class="w3-band-inner">
                <div class="w3-band-info">
                  <h2>${esc(b.title)}</h2>
                  <p>${esc(b.tagline)}</p>
                  <div class="w3-band-actions">
                    <button class="w3-pill-btn w3-pill-primary" style="background:${b.accent};" data-open="${lab.id}" data-tab="simulator">Attend Lab</button>
                    <button class="w3-pill-btn w3-pill-dark" data-open="${lab.id}" data-tab="theory">Basic Experiments</button>
                  </div>
                  <div class="w3-band-progress">${pct}% complete</div>
                </div>
                <div class="w3-example-card">
                  <div class="w3-example-title">${esc(b.exampleTitle)}</div>
                  <pre class="w3-example-code">${esc(b.code)}</pre>
                  <button class="w3-try-btn" data-open="${lab.id}" data-tab="simulator">Try it Yourself »</button>
                </div>
              </div>
            </section>
          `;
        }).join('')}
      </div>
    `;

    // Show student's own attendance & mark summary if student role
    if (role === 'student') {
      CampusVLab.API.getStudentRecords().then(rec => {
        const el = container.querySelector('#student-mini-summary');
        if (!el) return;
        const attTotal = (rec.attendance || []).length;
        const attOk = (rec.attendance || []).filter(a => a.status !== 'Absent').length;
        const marks = rec.marks || [];
        const avgM = marks.length
          ? Math.round(marks.reduce((s, m) => s + (m.score / (m.max_score || 100)) * 100, 0) / marks.length)
          : null;
        el.innerHTML = `Attendance: <strong>${attTotal ? `${Math.round((attOk / attTotal) * 100)}%` : '—'}</strong> · Avg Mark: <strong>${avgM !== null ? `${avgM}%` : '—'}</strong> &nbsp;|&nbsp;`;
      }).catch(() => {});
    }

    container.querySelector('#hero-start-link').onclick = (e) => {
      e.preventDefault();
      CampusVLab.App.navigate('lab:coding');
    };

    container.querySelector('#hero-search-form').onsubmit = (e) => {
      e.preventDefault();
      const q = container.querySelector('#hero-search-input').value.trim().toLowerCase();
      if (!q) return CampusVLab.App.navigate('lab:dsa');
      const match = labs.find(l =>
        l.title.toLowerCase().includes(q) ||
        l.shortTitle.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
      );
      if (match) CampusVLab.App.navigate(`lab:${match.id}`);
      else CampusVLab.UI.toast(`No lab found for "${q}"`, 'warning');
    };

    container.querySelectorAll('[data-open]').forEach(btn => {
      btn.onclick = () => {
        const labId = btn.dataset.open;
        const tab = btn.dataset.tab;
        CampusVLab.App.navigate(`lab:${labId}`);
        if (tab && tab !== 'simulator') {
          CampusVLab.LabShell.render(document.getElementById('main-content'), labId, tab);
        }
      };
    });
  }

  return { render };
})();
