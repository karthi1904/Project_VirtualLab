/* ============================================================================
   CampusVLab — Lab 5: Digital Logic Gates & Combinational Circuit Simulator
   Presets: Single Gate Lab, Half Adder, Full Adder, 2:1 Multiplexer
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  const GATES = {
    AND:  { expr: 'A · B',      fn: (a, b) => (a & b) },
    OR:   { expr: 'A + B',      fn: (a, b) => (a | b) },
    NOT:  { expr: "A'",         fn: (a)    => (a ? 0 : 1), unary: true },
    NAND: { expr: "(A · B)'",   fn: (a, b) => (a & b ? 0 : 1) },
    NOR:  { expr: "(A + B)'",   fn: (a, b) => (a | b ? 0 : 1) },
    XOR:  { expr: 'A ⊕ B',      fn: (a, b) => (a ^ b) },
    XNOR: { expr: "(A ⊕ B)'",   fn: (a, b) => (a ^ b ? 0 : 1) }
  };

  function evalCircuit(preset, gateType, inputs) {
    const { A, B, Cin, S } = inputs;
    if (preset === 'gate') {
      const g = GATES[gateType];
      return { Y: g.fn(A, B) };
    }
    if (preset === 'half_adder') {
      return { Sum: A ^ B, Carry: A & B };
    }
    if (preset === 'full_adder') {
      const sum = A ^ B ^ Cin;
      const cout = (A & B) | (Cin & (A ^ B));
      return { Sum: sum, Cout: cout };
    }
    if (preset === 'mux2') {
      // A=D0, B=D1, S=Select
      return { Y: S ? B : A };
    }
    return {};
  }

  CampusVLab.DigitalEngine = { evalCircuit, GATES };

  function mount(container) {
    const state = {
      preset: 'half_adder',
      gateType: 'XOR',
      inputs: { A: 0, B: 0, Cin: 0, S: 0 }
    };

    function getInputDefs() {
      if (state.preset === 'gate') {
        return GATES[state.gateType].unary ? [['A', 'A']] : [['A', 'A'], ['B', 'B']];
      }
      if (state.preset === 'half_adder') return [['A', 'A'], ['B', 'B']];
      if (state.preset === 'full_adder') return [['A', 'A'], ['B', 'B'], ['Cin', 'Cin']];
      return [['A', 'D0'], ['B', 'D1'], ['S', 'Select (S)']];
    }

    function getPresetName() {
      if (state.preset === 'gate') return `Gate: ${state.gateType}`;
      if (state.preset === 'half_adder') return 'Half Adder';
      if (state.preset === 'full_adder') return 'Full Adder';
      return '2:1 Multiplexer';
    }

    function getFormula() {
      if (state.preset === 'gate') return `Y = ${GATES[state.gateType].expr}`;
      if (state.preset === 'half_adder') return 'Sum = A ⊕ B,   Carry = A · B';
      if (state.preset === 'full_adder') return 'Sum = A ⊕ B ⊕ Cin,   Cout = (A · B) + (Cin · (A ⊕ B))';
      return "Y = (S' · D0) + (S · D1)";
    }

    function drawCircuitSVG(outputs) {
      const { A, B, Cin, S } = state.inputs;
      const wire = (val) => val ? '#10b981' : '#64748b';
      const wWidth = (val) => val ? 3.5 : 2.5;

      if (state.preset === 'gate') {
        const y = outputs.Y;
        const unary = GATES[state.gateType].unary;
        return `
          <svg class="svg-stage" viewBox="0 0 600 180" style="height:185px;">
            <line x1="70" y1="${unary ? 90 : 65}" x2="220" y2="${unary ? 90 : 65}" stroke="${wire(A)}" stroke-width="${wWidth(A)}"/>
            <text x="50" y="${unary ? 95 : 70}" fill="var(--text)" font-family="monospace" font-weight="700" font-size="14">A=${A}</text>
            ${!unary ? `
              <line x1="70" y1="115" x2="220" y2="115" stroke="${wire(B)}" stroke-width="${wWidth(B)}"/>
              <text x="50" y="120" fill="var(--text)" font-family="monospace" font-weight="700" font-size="14">B=${B}</text>
            ` : ''}
            <rect x="220" y="45" width="150" height="90" rx="14" fill="#1e293b" stroke="${wire(y)}" stroke-width="3"/>
            <text x="295" y="88" text-anchor="middle" fill="#fff" font-size="20" font-weight="800">${state.gateType}</text>
            <text x="295" y="110" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="12">${GATES[state.gateType].expr}</text>
            <line x1="370" y1="90" x2="500" y2="90" stroke="${wire(y)}" stroke-width="${wWidth(y)}"/>
            <circle cx="515" cy="90" r="14" fill="${y ? '#10b981' : '#334155'}" stroke="#fff" stroke-width="2"/>
            <text x="542" y="95" fill="var(--text)" font-family="monospace" font-weight="700" font-size="14">Y=${y}</text>
          </svg>
        `;
      }

      if (state.preset === 'half_adder') {
        const { Sum, Carry } = outputs;
        return `
          <svg class="svg-stage" viewBox="0 0 600 200" style="height:200px;">
            <text x="40" y="65" fill="var(--text)" font-family="monospace" font-weight="700">A=${A}</text>
            <text x="40" y="135" fill="var(--text)" font-family="monospace" font-weight="700">B=${B}</text>
            <path d="M80 60 H220 M80 130 H140 V78 H220" fill="none" stroke="${wire(A)}" stroke-width="2.5"/>
            <path d="M160 60 V120 H220 M80 130 H140 V142 H220" fill="none" stroke="${wire(B)}" stroke-width="2.5"/>
            <rect x="220" y="42" width="140" height="52" rx="10" fill="#1e293b" stroke="${wire(Sum)}" stroke-width="2.5"/>
            <text x="290" y="73" text-anchor="middle" fill="#fff" font-weight="700">XOR (Sum)</text>
            <rect x="220" y="108" width="140" height="52" rx="10" fill="#1e293b" stroke="${wire(Carry)}" stroke-width="2.5"/>
            <text x="290" y="139" text-anchor="middle" fill="#fff" font-weight="700">AND (Carry)</text>
            <line x1="360" y1="68" x2="470" y2="68" stroke="${wire(Sum)}" stroke-width="${wWidth(Sum)}"/>
            <line x1="360" y1="134" x2="470" y2="134" stroke="${wire(Carry)}" stroke-width="${wWidth(Carry)}"/>
            <circle cx="485" cy="68" r="12" fill="${Sum ? '#10b981' : '#334155'}" stroke="#fff" stroke-width="2"/>
            <circle cx="485" cy="134" r="12" fill="${Carry ? '#10b981' : '#334155'}" stroke="#fff" stroke-width="2"/>
            <text x="510" y="73" fill="var(--text)" font-family="monospace" font-weight="700">Sum=${Sum}</text>
            <text x="510" y="139" fill="var(--text)" font-family="monospace" font-weight="700">C=${Carry}</text>
          </svg>
        `;
      }

      if (state.preset === 'full_adder') {
        const { Sum, Cout } = outputs;
        return `
          <svg class="svg-stage" viewBox="0 0 600 200" style="height:200px;">
            <text x="35" y="55" fill="var(--text)" font-family="monospace" font-weight="700">A=${A}</text>
            <text x="35" y="105" fill="var(--text)" font-family="monospace" font-weight="700">B=${B}</text>
            <text x="25" y="155" fill="var(--text)" font-family="monospace" font-weight="700">Cin=${Cin}</text>
            <line x1="80" y1="50" x2="220" y2="60" stroke="${wire(A)}" stroke-width="${wWidth(A)}"/>
            <line x1="80" y1="100" x2="220" y2="100" stroke="${wire(B)}" stroke-width="${wWidth(B)}"/>
            <line x1="80" y1="150" x2="220" y2="140" stroke="${wire(Cin)}" stroke-width="${wWidth(Cin)}"/>
            <rect x="220" y="38" width="160" height="124" rx="14" fill="#1e293b" stroke="#2563eb" stroke-width="3"/>
            <text x="300" y="96" text-anchor="middle" fill="#fff" font-size="16" font-weight="800">FULL ADDER</text>
            <text x="300" y="118" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="monospace">1-bit ALU block</text>
            <line x1="380" y1="74" x2="475" y2="74" stroke="${wire(Sum)}" stroke-width="${wWidth(Sum)}"/>
            <line x1="380" y1="128" x2="475" y2="128" stroke="${wire(Cout)}" stroke-width="${wWidth(Cout)}"/>
            <circle cx="490" cy="74" r="12" fill="${Sum ? '#10b981' : '#334155'}" stroke="#fff" stroke-width="2"/>
            <circle cx="490" cy="128" r="12" fill="${Cout ? '#10b981' : '#334155'}" stroke="#fff" stroke-width="2"/>
            <text x="515" y="79" fill="var(--text)" font-family="monospace" font-weight="700">Sum=${Sum}</text>
            <text x="515" y="133" fill="var(--text)" font-family="monospace" font-weight="700">Cout=${Cout}</text>
          </svg>
        `;
      }

      // 2:1 MUX
      const Y = outputs.Y;
      return `
        <svg class="svg-stage" viewBox="0 0 600 200" style="height:200px;">
          <text x="35" y="72" fill="var(--text)" font-family="monospace" font-weight="700">D0=${A}</text>
          <text x="35" y="128" fill="var(--text)" font-family="monospace" font-weight="700">D1=${B}</text>
          <line x1="85" y1="68" x2="230" y2="68" stroke="${wire(A)}" stroke-width="${wWidth(A)}"/>
          <line x1="85" y1="124" x2="230" y2="124" stroke="${wire(B)}" stroke-width="${wWidth(B)}"/>
          <polygon points="230,36 355,58 355,142 230,164" fill="#1e293b" stroke="${wire(Y)}" stroke-width="3"/>
          <text x="292" y="102" text-anchor="middle" fill="#fff" font-size="16" font-weight="800">2:1 MUX</text>
          <line x1="292" y1="185" x2="292" y2="152" stroke="${wire(S)}" stroke-width="${wWidth(S)}"/>
          <text x="305" y="182" fill="var(--text)" font-family="monospace" font-weight="700">Select S=${S}</text>
          <line x1="355" y1="100" x2="480" y2="100" stroke="${wire(Y)}" stroke-width="${wWidth(Y)}"/>
          <circle cx="495" cy="100" r="13" fill="${Y ? '#10b981' : '#334155'}" stroke="#fff" stroke-width="2"/>
          <text x="520" y="105" fill="var(--text)" font-family="monospace" font-weight="700">Y=${Y}</text>
        </svg>
      `;
    }

    function buildTruthTable() {
      const defs = getInputDefs();
      const count = Math.pow(2, defs.length);
      const rows = [];
      for (let i = 0; i < count; i++) {
        const inp = { A: 0, B: 0, Cin: 0, S: 0 };
        defs.forEach(([key], idx) => {
          inp[key] = (i >> (defs.length - 1 - idx)) & 1;
        });
        const out = evalCircuit(state.preset, state.gateType, inp);
        const isCurrent = defs.every(([key]) => state.inputs[key] === inp[key]);
        rows.push({ inp, out, isCurrent });
      }
      return { defs, rows };
    }

    function render() {
      const outputs = evalCircuit(state.preset, state.gateType, state.inputs);
      const inputDefs = getInputDefs();
      const tt = buildTruthTable();
      const outKeys = Object.keys(outputs);

      container.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Circuit Preset</label>
            <select id="dig-preset" class="select" style="width:180px;">
              <option value="gate" ${state.preset === 'gate' ? 'selected' : ''}>Single Gate Lab</option>
              <option value="half_adder" ${state.preset === 'half_adder' ? 'selected' : ''}>Half Adder</option>
              <option value="full_adder" ${state.preset === 'full_adder' ? 'selected' : ''}>Full Adder</option>
              <option value="mux2" ${state.preset === 'mux2' ? 'selected' : ''}>2:1 Multiplexer</option>
            </select>
          </div>
          ${state.preset === 'gate' ? `
            <div class="control-group">
              <label>Gate Type</label>
              <select id="dig-gate" class="select" style="width:110px;">
                ${Object.keys(GATES).map(g => `<option value="${g}" ${state.gateType === g ? 'selected' : ''}>${g}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <button id="dig-log" class="btn btn-primary btn-sm" style="margin-left:auto;">Log Observation</button>
        </div>

        <div class="grid grid-2" style="grid-template-columns: 1.45fr 1fr;">
          <div class="card card-compact">
            <div class="flex-between mb-2">
              <strong class="text-sm">Live Logic Schematic — ${getPresetName()}</strong>
              <code class="text-sm" style="color:var(--primary);">${getFormula()}</code>
            </div>
            ${drawCircuitSVG(outputs)}

            <div class="flex-between mt-3" style="flex-wrap:wrap;gap:12px;">
              <div>
                <div class="field-label">Toggle Input Switches (Click)</div>
                <div class="switch-row">
                  ${inputDefs.map(([key, label]) => `
                    <button class="logic-switch ${state.inputs[key] ? 'on' : ''}" data-toggle="${key}">
                      <span>${label}</span>
                      <span class="badge ${state.inputs[key] ? 'badge-green' : 'badge-slate'}">${state.inputs[key]}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              <div>
                <div class="field-label">Output LEDs</div>
                <div class="switch-row">
                  ${outKeys.map(k => `
                    <div class="led-pill">
                      <span class="led-dot ${outputs[k] ? 'on' : ''}"></span>
                      <span>${k} = ${outputs[k]}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="card card-compact">
            <div class="flex-between mb-2">
              <strong class="text-sm">Auto-Generated Truth Table</strong>
              <span class="badge badge-green">Active row highlighted</span>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    ${tt.defs.map(([, label]) => `<th>${label}</th>`).join('')}
                    ${outKeys.map(k => `<th style="color:var(--primary);">${k}</th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${tt.rows.map(r => `
                    <tr class="${r.isCurrent ? 'truth-row-active' : ''}">
                      ${tt.defs.map(([key]) => `<td class="mono">${r.inp[key]}</td>`).join('')}
                      ${outKeys.map(k => `<td class="mono"><strong>${r.out[k]}</strong></td>`).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      container.querySelector('#dig-preset').onchange = (e) => {
        state.preset = e.target.value;
        CampusVLab.Store.markSimulatorUsed('digital');
        render();
      };
      const gateSel = container.querySelector('#dig-gate');
      if (gateSel) {
        gateSel.onchange = (e) => {
          state.gateType = e.target.value;
          if (state.gateType === 'XOR') CampusVLab.Store.toggleTask('digital', 'dig-4', true);
          render();
        };
      }
      container.querySelectorAll('[data-toggle]').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.toggle;
          state.inputs[k] = state.inputs[k] ? 0 : 1;
          CampusVLab.Store.markSimulatorUsed('digital');
          render();
        };
      });
      container.querySelector('#dig-log').onclick = () => {
        const inpStr = inputDefs.map(([k, l]) => `${l}=${state.inputs[k]}`).join(', ');
        const outStr = outKeys.map(k => `${k}=${outputs[k]}`).join(', ');
        CampusVLab.Store.addObservation('digital', {
          cols: [getPresetName(), inpStr, outStr, 'Verified']
        });
        if (state.preset === 'half_adder' && state.inputs.A === 1 && state.inputs.B === 1) CampusVLab.Store.toggleTask('digital', 'dig-1', true);
        if (state.preset === 'full_adder' && state.inputs.A === 1 && state.inputs.B === 1 && state.inputs.Cin === 1) CampusVLab.Store.toggleTask('digital', 'dig-2', true);
        if (state.preset === 'mux2') CampusVLab.Store.toggleTask('digital', 'dig-3', true);
        if (state.preset === 'gate' && state.gateType === 'XOR') CampusVLab.Store.toggleTask('digital', 'dig-4', true);
        if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
        CampusVLab.UI.toast(`Logged ${getPresetName()}: ${outStr}`, 'success');
      };
    }

    render();
  }

  CampusVLab.Registry.registerLabEngine('digital', { mount });
})();
