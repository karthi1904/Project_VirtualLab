/* ============================================================================
   CampusVLab — Lab 4: Computer Networks (CIDR Subnetting + OSI Packet Sim)
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  function parseIP(str) {
    const parts = str.trim().split('.');
    if (parts.length !== 4) return null;
    const nums = parts.map(p => (/^\d+$/.test(p) ? Number(p) : -1));
    if (nums.some(n => n < 0 || n > 255)) return null;
    return (((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3]) >>> 0;
  }

  function intToIP(intVal) {
    return [
      (intVal >>> 24) & 255,
      (intVal >>> 16) & 255,
      (intVal >>> 8) & 255,
      intVal & 255
    ].join('.');
  }

  function intToOctetsBin(intVal) {
    return [
      ((intVal >>> 24) & 255).toString(2).padStart(8, '0'),
      ((intVal >>> 16) & 255).toString(2).padStart(8, '0'),
      ((intVal >>> 8) & 255).toString(2).padStart(8, '0'),
      (intVal & 255).toString(2).padStart(8, '0')
    ];
  }

  function calcSubnet(ipStr, prefix) {
    const ipInt = parseIP(ipStr);
    if (ipInt === null) return null;
    const p = Math.min(30, Math.max(8, Number(prefix)));
    const maskInt = (0xFFFFFFFF << (32 - p)) >>> 0;
    const wildcardInt = (~maskInt) >>> 0;
    const networkInt = (ipInt & maskInt) >>> 0;
    const broadcastInt = (networkInt | wildcardInt) >>> 0;
    const total = Math.pow(2, 32 - p);
    const usable = Math.max(0, total - 2);
    const firstOctet = (ipInt >>> 24) & 255;
    const ipClass = firstOctet < 128 ? 'A' : firstOctet < 192 ? 'B' : firstOctet < 224 ? 'C' : firstOctet < 240 ? 'D (Multicast)' : 'E (Reserved)';
    return {
      ip: intToIP(ipInt),
      prefix: p,
      ipInt,
      mask: intToIP(maskInt),
      wildcard: intToIP(wildcardInt),
      network: intToIP(networkInt),
      broadcast: intToIP(broadcastInt),
      firstHost: intToIP((networkInt + 1) >>> 0),
      lastHost: intToIP((broadcastInt - 1) >>> 0),
      total,
      usable,
      hostBits: 32 - p,
      ipClass,
      octetsBin: intToOctetsBin(ipInt)
    };
  }

  CampusVLab.NetEngine = { calcSubnet };

  const OSI_LAYERS = [
    { num: 7, name: 'Application', pdu: 'Data' },
    { num: 6, name: 'Presentation', pdu: 'Data' },
    { num: 5, name: 'Session', pdu: 'Data' },
    { num: 4, name: 'Transport', pdu: 'Segment' },
    { num: 3, name: 'Network', pdu: 'Packet' },
    { num: 2, name: 'Data Link', pdu: 'Frame' },
    { num: 1, name: 'Physical', pdu: 'Bits' }
  ];

  const PROTOCOLS = {
    https: {
      name: 'HTTPS Request (GET /api/lab)',
      details: {
        7: 'HTTP/2 GET /api/lab Host: campusvlab.edu',
        6: 'TLS 1.3 Encryption (AES-256-GCM ciphertext)',
        5: 'Session ID #94F2 active, keep-alive',
        4: 'TCP SrcPort: 51432 → DstPort: 443 [PSH, ACK]',
        3: 'IPv4 Src: 192.168.10.45 → Dst: 10.20.5.80 TTL:64',
        2: 'Ethernet Src: AA:BB:CC:11:22:33 → GW MAC, CRC32',
        1: 'Optical/Electrical binary stream: 10110100 011011...'
      }
    },
    dns: {
      name: 'DNS Lookup (campusvlab.edu)',
      details: {
        7: 'DNS Query A campusvlab.edu (TxID: 0x3A1F)',
        6: 'Wire format ASCII label encoding',
        5: 'Stateless request-response session',
        4: 'UDP SrcPort: 58211 → DstPort: 53 (Len: 42)',
        3: 'IPv4 Src: 192.168.10.45 → DNS: 8.8.8.8 TTL:64',
        2: 'Ethernet Frame → Default Gateway Router MAC',
        1: 'Bit signal transmitted over IEEE 802.3 link'
      }
    },
    icmp: {
      name: 'ICMP Ping (Echo Request)',
      details: {
        7: 'CLI utility invokes Echo payload (32 bytes)',
        6: 'Raw ASCII payload padding (abcdef...)',
        5: 'Identifier=0x0001, Seq=1',
        4: 'Direct L3 encapsulation (no TCP/UDP port)',
        3: 'ICMP Type 8 Code 0 inside IPv4 (TTL:64)',
        2: 'Ethernet Frame + FCS checksum appended',
        1: 'Physical waveform sent to LAN switch port'
      }
    },
    tcp: {
      name: 'TCP 3-Way Handshake (SYN)',
      details: {
        7: 'Socket connect() initiated by client browser',
        6: 'Connection metadata prepared',
        5: 'Establishing full-duplex session state',
        4: 'TCP [SYN] Seq=1000, Window=65535, MSS=1460',
        3: 'IPv4 Src: 192.168.10.45 → Dst: 10.20.5.80',
        2: 'Ethernet II Frame (EtherType 0x0800)',
        1: 'Differential voltage pulses across Cat6 cable'
      }
    }
  };

  let simTimer = null;
  function stopTimer() { if (simTimer) { clearInterval(simTimer); simTimer = null; } }

  function mount(container) {
    stopTimer();
    const state = {
      subtab: 'subnet',
      ip: '192.168.10.45',
      prefix: 26,
      protocol: 'https',
      activeLayer: null,
      hopIdx: -1, // 0=Client,1=Switch,2=Router,3=Firewall,4=Server
      direction: 'Encapsulation (Client → Server)'
    };

    function render() {
      container.innerHTML = `
        <div class="flex-between mb-3" style="flex-wrap:wrap;">
          <div class="seg-tabs">
            <button class="seg-tab ${state.subtab === 'subnet' ? 'active' : ''}" data-sub="subnet">CIDR Subnet Calculator</button>
            <button class="seg-tab ${state.subtab === 'osi' ? 'active' : ''}" data-sub="osi">OSI Packet Journey</button>
          </div>
          <span class="badge badge-blue">Interactive Network Analyzer</span>
        </div>
        <div id="net-panel"></div>
      `;

      container.querySelectorAll('[data-sub]').forEach(btn => {
        btn.onclick = () => { stopTimer(); state.subtab = btn.dataset.sub; render(); };
      });

      const panel = container.querySelector('#net-panel');
      if (state.subtab === 'subnet') renderSubnet(panel);
      else renderOSI(panel);
    }

    function renderSubnet(panel) {
      const res = calcSubnet(state.ip, state.prefix);

      panel.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>IPv4 Address</label>
            <input id="net-ip" class="input mono" style="width:155px;" value="${esc(state.ip)}" />
          </div>
          <div class="control-group">
            <label>CIDR Prefix: <strong id="net-pfx-lbl">/${state.prefix}</strong></label>
            <input id="net-pfx" type="range" min="8" max="30" value="${state.prefix}" style="width:160px;" />
          </div>
          <button id="net-log" class="btn btn-primary btn-sm" style="margin-left:auto;">Calculate & Log</button>
        </div>

        ${!res ? `<div class="callout" style="border-left-color:var(--danger);background:var(--danger-soft);">Enter a valid IPv4 address (e.g. <code>192.168.10.45</code>).</div>` : `
          <div class="grid grid-4 mb-3">
            <div class="stat-mini"><div class="stat-mini-label">Network Address</div><div class="stat-mini-value" style="font-size:15px;">${res.network}/${res.prefix}</div></div>
            <div class="stat-mini"><div class="stat-mini-label">Broadcast Address</div><div class="stat-mini-value" style="font-size:15px;">${res.broadcast}</div></div>
            <div class="stat-mini"><div class="stat-mini-label">Usable Hosts</div><div class="stat-mini-value">${res.usable.toLocaleString()}</div></div>
            <div class="stat-mini"><div class="stat-mini-label">Address Class</div><div class="stat-mini-value" style="font-size:15px;">Class ${res.ipClass}</div></div>
          </div>

          <div class="card card-compact mb-3">
            <div class="flex-between mb-2" style="flex-wrap:wrap;">
              <strong class="text-sm">32-Bit Binary Network / Host Split</strong>
              <div class="flex gap-2">
                <span class="badge badge-blue">Network Bits: ${res.prefix}</span>
                <span class="badge badge-teal">Host Bits: ${res.hostBits}</span>
              </div>
            </div>
            <div class="bit-grid">
              ${res.octetsBin.map((oct, oIdx) => `
                <div class="octet-box">
                  <div class="octet-bits">
                    ${oct.split('').map((bit, bIdx) => {
                      const pos = oIdx * 8 + bIdx;
                      return `<span class="bit-cell ${pos < res.prefix ? 'bit-net' : 'bit-host'}">${bit}</span>`;
                    }).join('')}
                  </div>
                  <div class="octet-dec">Octet ${oIdx + 1}: <strong>${parseInt(oct, 2)}</strong></div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card card-compact">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Subnet Parameter</th><th>Value</th></tr></thead>
                <tbody>
                  <tr><td>Subnet Mask</td><td class="mono"><strong>${res.mask}</strong></td></tr>
                  <tr><td>Wildcard Mask</td><td class="mono">${res.wildcard}</td></tr>
                  <tr><td>First Usable Host IP</td><td class="mono">${res.firstHost}</td></tr>
                  <tr><td>Last Usable Host IP</td><td class="mono">${res.lastHost}</td></tr>
                  <tr><td>Total IP Addresses (2<sup>${res.hostBits}</sup>)</td><td class="mono">${res.total.toLocaleString()}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        `}
      `;

      const update = (logIt) => {
        state.ip = panel.querySelector('#net-ip').value.trim();
        state.prefix = Number(panel.querySelector('#net-pfx').value);
        const r = calcSubnet(state.ip, state.prefix);
        if (logIt && r) {
          CampusVLab.Store.addObservation('networks', {
            cols: ['CIDR Subnet', `${r.ip}`, `/${r.prefix}`, `Net ${r.network}, ${r.usable} hosts`]
          });
          if (r.ip === '192.168.10.45' && r.prefix === 26) CampusVLab.Store.toggleTask('networks', 'net-1', true);
          if (r.prefix === 25) CampusVLab.Store.toggleTask('networks', 'net-2', true);
          if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
          CampusVLab.UI.toast(`Logged ${r.network}/${r.prefix} (${r.usable} usable hosts)`, 'success');
        }
        renderSubnet(panel);
      };

      panel.querySelector('#net-pfx').oninput = (e) => {
        panel.querySelector('#net-pfx-lbl').textContent = `/${e.target.value}`;
      };
      panel.querySelector('#net-pfx').onchange = () => update(false);
      panel.querySelector('#net-ip').onchange = () => update(false);
      panel.querySelector('#net-log').onclick = () => update(true);
    }

    function renderOSI(panel) {
      const proto = PROTOCOLS[state.protocol];
      const hops = ['Client PC', 'L2 Switch', 'L3 Router', 'Firewall', 'Web Server'];
      const hopX = [70, 200, 330, 460, 590];

      panel.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Protocol</label>
            <select id="net-proto" class="select" style="width:240px;">
              ${Object.keys(PROTOCOLS).map(k => `<option value="${k}" ${state.protocol === k ? 'selected' : ''}>${PROTOCOLS[k].name}</option>`).join('')}
            </select>
          </div>
          <button id="net-send" class="btn btn-primary btn-sm" style="margin-left:auto;">${CampusVLab.Icons.get('play', 14)} Send Packet</button>
        </div>

        <div class="card card-compact mb-3">
          <div class="flex-between mb-2">
            <strong class="text-sm">Network Topology Simulation</strong>
            <span class="badge badge-teal">${esc(state.direction)}</span>
          </div>
          <svg class="svg-stage" viewBox="0 0 660 115" style="height:115px;">
            <line x1="70" y1="52" x2="590" y2="52" stroke="#94a3b8" stroke-width="3" stroke-dasharray="6 4"/>
            ${hops.map((h, i) => {
              const active = state.hopIdx === i;
              return `
                <g>
                  <rect x="${hopX[i] - 34}" y="26" width="68" height="44" rx="8" fill="${active ? '#2563eb' : '#1e293b'}" stroke="#fff" stroke-width="2"/>
                  <text x="${hopX[i]}" y="52" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="700">${h.split(' ')[0]}</text>
                  <text x="${hopX[i]}" y="92" text-anchor="middle" fill="var(--text-secondary)" font-size="11" font-weight="600">${h}</text>
                </g>
              `;
            }).join('')}
            ${state.hopIdx >= 0 ? `<circle cx="${hopX[state.hopIdx]}" cy="16" r="8" fill="#10b981"><animate attributeName="r" values="6;9;6" dur="0.6s" repeatCount="indefinite"/></circle>` : ''}
          </svg>
        </div>

        <div class="card card-compact">
          <strong class="text-sm">OSI 7-Layer Header / PDU Inspector</strong>
          <div class="osi-stack mt-2">
            ${OSI_LAYERS.map(l => `
              <div class="osi-layer ${state.activeLayer === l.num ? 'active' : ''}">
                <div class="osi-num">L${l.num}</div>
                <div class="font-bold">${l.name}</div>
                <div class="osi-pdu">${l.pdu}</div>
                <div class="mono text-sm" style="color:var(--text-secondary);">${esc(proto.details[l.num])}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      panel.querySelector('#net-proto').onchange = (e) => {
        stopTimer();
        state.protocol = e.target.value;
        state.activeLayer = null;
        state.hopIdx = -1;
        renderOSI(panel);
      };

      panel.querySelector('#net-send').onclick = () => {
        stopTimer();
        const sequence = [
          { layer: 7, hop: 0, dir: 'Encapsulation at Client (L7 → L1)' },
          { layer: 6, hop: 0, dir: 'TLS / Encoding at Client' },
          { layer: 5, hop: 0, dir: 'Session Management at Client' },
          { layer: 4, hop: 0, dir: 'TCP/UDP Segment Created' },
          { layer: 3, hop: 0, dir: 'IPv4 Packet Header Added' },
          { layer: 2, hop: 1, dir: 'L2 Switch Forwards Ethernet Frame' },
          { layer: 3, hop: 2, dir: 'L3 Router Inspects IP Destination' },
          { layer: 4, hop: 3, dir: 'Firewall Filters Port / Policy' },
          { layer: 1, hop: 4, dir: 'Bits Arrive at Web Server' },
          { layer: 7, hop: 4, dir: 'Decapsulation Complete at Server (L1 → L7)' }
        ];
        let step = 0;
        simTimer = setInterval(() => {
          if (step < sequence.length) {
            state.activeLayer = sequence[step].layer;
            state.hopIdx = sequence[step].hop;
            state.direction = sequence[step].dir;
            step++;
            renderOSI(panel);
          } else {
            stopTimer();
            CampusVLab.Store.addObservation('networks', {
              cols: ['OSI Packet', PROTOCOLS[state.protocol].name, '5 hops / 7 layers', 'Delivered']
            });
            if (state.protocol === 'https') CampusVLab.Store.toggleTask('networks', 'net-3', true);
            if (state.protocol === 'dns' || state.protocol === 'icmp') CampusVLab.Store.toggleTask('networks', 'net-4', true);
            if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
            CampusVLab.UI.toast(`Packet delivered via ${PROTOCOLS[state.protocol].name}!`, 'success');
          }
        }, 520);
      };
    }

    render();
  }

  CampusVLab.Registry.registerLabEngine('networks', { mount, unmount: stopTimer });
})();
