/* ============================================================================
   CampusVLab — Lab 3: Operating Systems CPU Scheduling Simulator
   Algorithms: FCFS, SJF, SRTF, Round Robin, Priority (NP & P) + Comparison
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);
  const PALETTE = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#dc2626', '#0284c7', '#059669', '#db2777'];

  function cloneProcs(procs) {
    return procs.map((p, i) => ({
      id: p.id,
      at: Number(p.at),
      bt: Number(p.bt),
      pr: Number(p.pr || 1),
      rem: Number(p.bt),
      color: PALETTE[i % PALETTE.length],
      start: null,
      ct: 0
    }));
  }

  function mergeGantt(blocks) {
    const out = [];
    blocks.forEach(b => {
      if (out.length && out[out.length - 1].id === b.id) {
        out[out.length - 1].end = b.end;
      } else {
        out.push(Object.assign({}, b));
      }
    });
    return out;
  }

  function simulate(algo, inputProcs, quantum) {
    const procs = cloneProcs(inputProcs);
    const q = Math.max(1, Number(quantum) || 2);
    const n = procs.length;
    const rawGantt = [];
    let t = 0;
    let done = 0;

    if (algo === 'fcfs') {
      const sorted = procs.slice().sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
      sorted.forEach(p => {
        if (t < p.at) {
          rawGantt.push({ id: 'IDLE', start: t, end: p.at, color: '#64748b' });
          t = p.at;
        }
        p.start = t;
        rawGantt.push({ id: p.id, start: t, end: t + p.bt, color: p.color });
        t += p.bt;
        p.ct = t;
      });
    } else if (algo === 'sjf' || algo === 'priority_np') {
      while (done < n) {
        const ready = procs.filter(p => p.at <= t && p.rem > 0);
        if (!ready.length) {
          const nextAt = Math.min(...procs.filter(p => p.rem > 0).map(p => p.at));
          rawGantt.push({ id: 'IDLE', start: t, end: nextAt, color: '#64748b' });
          t = nextAt;
          continue;
        }
        ready.sort((a, b) => algo === 'sjf'
          ? (a.bt - b.bt || a.at - b.at)
          : (a.pr - b.pr || a.at - b.at));
        const p = ready[0];
        p.start = t;
        rawGantt.push({ id: p.id, start: t, end: t + p.bt, color: p.color });
        t += p.bt;
        p.ct = t;
        p.rem = 0;
        done++;
      }
    } else if (algo === 'srtf' || algo === 'priority_p') {
      while (done < n) {
        const ready = procs.filter(p => p.at <= t && p.rem > 0);
        if (!ready.length) {
          rawGantt.push({ id: 'IDLE', start: t, end: t + 1, color: '#64748b' });
          t++;
          continue;
        }
        ready.sort((a, b) => algo === 'srtf'
          ? (a.rem - b.rem || a.at - b.at)
          : (a.pr - b.pr || a.at - b.at));
        const p = ready[0];
        if (p.start === null) p.start = t;
        rawGantt.push({ id: p.id, start: t, end: t + 1, color: p.color });
        p.rem--;
        t++;
        if (p.rem === 0) {
          p.ct = t;
          done++;
        }
      }
    } else if (algo === 'rr') {
      const queue = [];
      const inQueue = new Set();
      const sorted = procs.slice().sort((a, b) => a.at - b.at);
      let idx = 0;
      while (done < n) {
        while (idx < n && sorted[idx].at <= t) {
          queue.push(sorted[idx]);
          inQueue.add(sorted[idx].id);
          idx++;
        }
        if (!queue.length) {
          const nextAt = sorted[idx].at;
          rawGantt.push({ id: 'IDLE', start: t, end: nextAt, color: '#64748b' });
          t = nextAt;
          continue;
        }
        const p = queue.shift();
        if (p.start === null) p.start = t;
        const slice = Math.min(q, p.rem);
        rawGantt.push({ id: p.id, start: t, end: t + slice, color: p.color });
        t += slice;
        p.rem -= slice;
        while (idx < n && sorted[idx].at <= t) {
          queue.push(sorted[idx]);
          inQueue.add(sorted[idx].id);
          idx++;
        }
        if (p.rem > 0) queue.push(p);
        else { p.ct = t; done++; }
      }
    }

    const gantt = mergeGantt(rawGantt);
    const totalSpan = gantt.length ? gantt[gantt.length - 1].end - gantt[0].start : 0;
    const busy = gantt.filter(b => b.id !== 'IDLE').reduce((s, b) => s + (b.end - b.start), 0);

    const rows = procs.map(p => {
      const tat = p.ct - p.at;
      const wt = tat - p.bt;
      const rt = (p.start !== null ? p.start : p.at) - p.at;
      return { id: p.id, at: p.at, bt: p.bt, pr: p.pr, ct: p.ct, tat, wt, rt, color: p.color };
    });

    const avgTAT = rows.reduce((s, r) => s + r.tat, 0) / n;
    const avgWT = rows.reduce((s, r) => s + r.wt, 0) / n;
    const avgRT = rows.reduce((s, r) => s + r.rt, 0) / n;
    const cpuUtil = totalSpan ? (busy / totalSpan) * 100 : 0;
    const throughput = totalSpan ? n / totalSpan : 0;

    return { algo, gantt, rows, avgTAT, avgWT, avgRT, cpuUtil, throughput, totalSpan };
  }

  CampusVLab.OSEngine = { simulate };

  const ALGOS = {
    fcfs: 'FCFS (First Come First Served)',
    sjf: 'SJF (Non-Preemptive)',
    srtf: 'SRTF (Preemptive SJF)',
    rr: 'Round Robin (Preemptive)',
    priority_np: 'Priority (Non-Preemptive)',
    priority_p: 'Priority (Preemptive)'
  };

  function mount(container) {
    let procs = [
      { id: 'P1', at: 0, bt: 8, pr: 2 },
      { id: 'P2', at: 1, bt: 4, pr: 1 },
      { id: 'P3', at: 2, bt: 9, pr: 3 },
      { id: 'P4', at: 3, bt: 5, pr: 2 }
    ];
    let algo = 'fcfs';
    let quantum = 2;
    let result = simulate(algo, procs, quantum);
    let comparison = null;

    function render() {
      const spanStart = result.gantt.length ? result.gantt[0].start : 0;
      const totalDuration = result.gantt.reduce((s, b) => s + (b.end - b.start), 0) || 1;

      container.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Scheduling Policy</label>
            <select id="os-algo" class="select" style="width:230px;">
              ${Object.keys(ALGOS).map(k => `<option value="${k}" ${algo === k ? 'selected' : ''}>${ALGOS[k]}</option>`).join('')}
            </select>
          </div>
          <div class="control-group" style="${algo === 'rr' ? '' : 'opacity:0.45;'}">
            <label>Time Quantum (q)</label>
            <input id="os-quantum" type="number" min="1" max="10" class="input mono" style="width:68px;" value="${quantum}" />
          </div>
          <div class="flex gap-2" style="margin-left:auto;flex-wrap:wrap;">
            <button id="os-compare" class="btn btn-secondary btn-sm">Compare All Algorithms</button>
            <button id="os-run" class="btn btn-primary btn-sm">${CampusVLab.Icons.get('play', 14)} Run Simulation</button>
          </div>
        </div>

        <div class="grid grid-2 mb-3" style="grid-template-columns: 1fr 1.15fr;">
          <div class="card card-compact">
            <div class="flex-between mb-2">
              <strong class="text-sm">Process Queue (Lower Priority # = Higher)</strong>
              <button id="os-add" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('plus', 14)} Add</button>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>PID</th><th>AT</th><th>BT</th><th>Priority</th><th></th></tr></thead>
                <tbody>
                  ${procs.map((p, i) => `
                    <tr>
                      <td><span class="badge" style="background:${PALETTE[i % PALETTE.length]};color:#fff;">${esc(p.id)}</span></td>
                      <td><input type="number" min="0" max="50" class="input mono" style="width:62px;padding:4px 6px;" data-field="at" data-idx="${i}" value="${p.at}" /></td>
                      <td><input type="number" min="1" max="50" class="input mono" style="width:62px;padding:4px 6px;" data-field="bt" data-idx="${i}" value="${p.bt}" /></td>
                      <td><input type="number" min="1" max="10" class="input mono" style="width:62px;padding:4px 6px;" data-field="pr" data-idx="${i}" value="${p.pr}" /></td>
                      <td><button class="icon-btn" data-del="${i}" title="Remove process">${CampusVLab.Icons.get('trash', 15)}</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card card-compact">
            <strong class="text-sm">Performance Summary (${ALGOS[algo]})</strong>
            <div class="stat-strip mt-2">
              <div class="stat-mini"><div class="stat-mini-label">Avg Turnaround</div><div class="stat-mini-value">${result.avgTAT.toFixed(2)}</div></div>
              <div class="stat-mini"><div class="stat-mini-label">Avg Waiting</div><div class="stat-mini-value">${result.avgWT.toFixed(2)}</div></div>
              <div class="stat-mini"><div class="stat-mini-label">Avg Response</div><div class="stat-mini-value">${result.avgRT.toFixed(2)}</div></div>
              <div class="stat-mini"><div class="stat-mini-label">CPU Utilization</div><div class="stat-mini-value">${result.cpuUtil.toFixed(1)}%</div></div>
            </div>
            <div class="callout callout-teal text-sm mt-2">
              <strong>Throughput:</strong> ${result.throughput.toFixed(3)} processes/unit time &nbsp;·&nbsp; <strong>Total Span:</strong> ${result.totalSpan} units
            </div>
          </div>
        </div>

        <div class="card card-compact mb-3">
          <div class="card-title mb-2" style="font-size:14px;">Animated Gantt Chart</div>
          <div class="gantt-wrap">
            <div class="gantt-track">
              ${result.gantt.map(b => {
                const dur = b.end - b.start;
                const pct = (dur / totalDuration) * 100;
                return `<div class="gantt-block ${b.id === 'IDLE' ? 'idle' : ''}" style="width:${pct}%;background:${b.color};" title="${b.id}: ${b.start} → ${b.end}">
                  <span>${esc(b.id)}</span>
                  <small>${dur}u</small>
                </div>`;
              }).join('')}
            </div>
            <div class="gantt-timeline">
              ${result.gantt.map((b, i) => {
                const pct = ((b.end - b.start) / totalDuration) * 100;
                return `<div class="gantt-tick" style="width:${pct}%;"><span>${i === 0 ? spanStart : ''}</span><span>${b.end}</span></div>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="card card-compact mb-3">
          <div class="card-title mb-2" style="font-size:14px;">Process Metrics Table</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>PID</th><th>Arrival (AT)</th><th>Burst (BT)</th><th>Completion (CT)</th><th>Turnaround (TAT)</th><th>Waiting (WT)</th><th>Response (RT)</th></tr></thead>
              <tbody>
                ${result.rows.map(r => `
                  <tr>
                    <td><strong class="mono">${esc(r.id)}</strong></td>
                    <td class="mono">${r.at}</td>
                    <td class="mono">${r.bt}</td>
                    <td class="mono">${r.ct}</td>
                    <td class="mono"><strong>${r.tat}</strong></td>
                    <td class="mono"><strong>${r.wt}</strong></td>
                    <td class="mono">${r.rt}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        ${comparison ? `
          <div class="card card-compact">
            <div class="flex-between mb-2">
              <strong class="text-sm">Multi-Algorithm Comparison (Avg Waiting Time — Lower is Better)</strong>
              <span class="badge badge-green">Best: ${comparison.best.label}</span>
            </div>
            <div class="bar-chart">
              ${comparison.items.map(it => {
                const maxW = Math.max(...comparison.items.map(x => x.avgWT), 1);
                const pct = Math.max(4, Math.round((it.avgWT / maxW) * 100));
                const isBest = it.key === comparison.best.key;
                return `
                  <div class="bar-chart-row">
                    <span style="font-weight:${isBest ? 700 : 500};">${esc(it.label)}</span>
                    <div class="bar-chart-track">
                      <div class="bar-chart-fill" style="width:${pct}%;background:${isBest ? '#059669' : '#2563eb'};"></div>
                    </div>
                    <strong class="mono" style="text-align:right;">${it.avgWT.toFixed(2)}</strong>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}
      `;

      function runSim(logIt) {
        algo = container.querySelector('#os-algo').value;
        quantum = Math.max(1, Number(container.querySelector('#os-quantum').value) || 2);
        result = simulate(algo, procs, quantum);
        if (logIt) {
          CampusVLab.Store.addObservation('os', {
            cols: [ALGOS[algo] + (algo === 'rr' ? ` (q=${quantum})` : ''), `${procs.length} procs`, result.avgTAT.toFixed(2), result.avgWT.toFixed(2)]
          });
          if (algo === 'fcfs') CampusVLab.Store.toggleTask('os', 'os-1', true);
          if (algo === 'rr' && quantum === 2) CampusVLab.Store.toggleTask('os', 'os-2', true);
          if (algo === 'srtf') CampusVLab.Store.toggleTask('os', 'os-3', true);
          if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
          CampusVLab.UI.toast(`Simulated ${ALGOS[algo]} — logged to Observations`, 'success');
        }
        render();
      }

      container.querySelector('#os-algo').onchange = () => runSim(false);
      container.querySelector('#os-run').onclick = () => runSim(true);
      container.querySelector('#os-add').onclick = () => {
        if (procs.length >= 8) { CampusVLab.UI.toast('Maximum 8 processes for clear Gantt display', 'warning'); return; }
        const usedNums = procs.map(p => Number(String(p.id).replace(/\D/g, '')) || 0);
        const nextNum = (usedNums.length ? Math.max(...usedNums) : 0) + 1;
        procs.push({ id: `P${nextNum}`, at: procs.length, bt: Math.floor(Math.random() * 6) + 2, pr: Math.floor(Math.random() * 4) + 1 });
        result = simulate(algo, procs, quantum);
        render();
      };
      container.querySelectorAll('[data-field]').forEach(inp => {
        inp.onchange = () => {
          const i = Number(inp.dataset.idx);
          const f = inp.dataset.field;
          procs[i][f] = Math.max(f === 'bt' ? 1 : 0, Number(inp.value) || 0);
          result = simulate(algo, procs, quantum);
          render();
        };
      });
      container.querySelectorAll('[data-del]').forEach(btn => {
        btn.onclick = () => {
          if (procs.length <= 2) { CampusVLab.UI.toast('Keep at least 2 processes', 'warning'); return; }
          procs.splice(Number(btn.dataset.del), 1);
          result = simulate(algo, procs, quantum);
          render();
        };
      });
      container.querySelector('#os-compare').onclick = () => {
        const items = Object.keys(ALGOS).map(k => {
          const sim = simulate(k, procs, quantum);
          return { key: k, label: k === 'rr' ? `Round Robin (q=${quantum})` : ALGOS[k].split(' (')[0], avgWT: sim.avgWT, avgTAT: sim.avgTAT };
        });
        items.sort((a, b) => a.avgWT - b.avgWT);
        comparison = { items, best: items[0] };
        CampusVLab.Store.toggleTask('os', 'os-4', true);
        CampusVLab.Store.markSimulatorUsed('os');
        if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
        CampusVLab.UI.toast(`Best Avg WT: ${items[0].label} (${items[0].avgWT.toFixed(2)})`, 'success');
        render();
      };
    }

    render();
  }

  CampusVLab.Registry.registerLabEngine('os', { mount });
})();
