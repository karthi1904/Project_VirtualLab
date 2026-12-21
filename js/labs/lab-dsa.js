/* ============================================================================
   CampusVLab — Lab 1: Data Structures & Algorithms Simulator
   Modules: 1) Sorting Visualizer  2) Binary Search Tree  3) Graph BFS / DFS
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  const PSEUDO = {
    bubble: [
      'for i = 0 to n - 2:',
      '  for j = 0 to n - i - 2:',
      '    if A[j] > A[j + 1]:',
      '      swap(A[j], A[j + 1])',
      'mark A[n - i - 1] sorted'
    ],
    selection: [
      'for i = 0 to n - 2:',
      '  minIdx = i',
      '  for j = i + 1 to n - 1:',
      '    if A[j] < A[minIdx]: minIdx = j',
      '  swap(A[i], A[minIdx])'
    ],
    insertion: [
      'for i = 1 to n - 1:',
      '  key = A[i]; j = i - 1',
      '  while j >= 0 and A[j] > key:',
      '    A[j + 1] = A[j]; j--',
      '  A[j + 1] = key'
    ],
    merge: [
      'function mergeSort(l, r):',
      '  if l >= r: return',
      '  mid = floor((l + r) / 2)',
      '  mergeSort(l, mid); mergeSort(mid+1, r)',
      '  merge(l, mid, r) comparing halves'
    ],
    quick: [
      'function quickSort(low, high):',
      '  if low < high:',
      '    p = partition(low, high) // pivot=A[high]',
      '    quickSort(low, p - 1)',
      '    quickSort(p + 1, high)'
    ]
  };

  const ALGO_INFO = {
    bubble: { name: 'Bubble Sort', complexity: 'O(n²)' },
    selection: { name: 'Selection Sort', complexity: 'O(n²)' },
    insertion: { name: 'Insertion Sort', complexity: 'O(n²)' },
    merge: { name: 'Merge Sort', complexity: 'O(n log n)' },
    quick: { name: 'Quick Sort', complexity: 'O(n log n) avg' }
  };

  function generateSteps(algo, input) {
    const a = input.slice();
    const n = a.length;
    const steps = [];
    const sorted = new Set();
    let cmp = 0;
    let swp = 0;

    const snap = (line, comparing, swapping, pivot) => {
      steps.push({
        arr: a.slice(),
        line,
        comparing: comparing || [],
        swapping: swapping || [],
        pivot: pivot !== undefined ? pivot : -1,
        sorted: Array.from(sorted),
        cmp,
        swp
      });
    };

    snap(0);

    if (algo === 'bubble') {
      for (let i = 0; i < n - 1; i++) {
        snap(0);
        for (let j = 0; j < n - i - 1; j++) {
          cmp++;
          snap(2, [j, j + 1]);
          if (a[j] > a[j + 1]) {
            const t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
            swp++;
            snap(3, [], [j, j + 1]);
          }
        }
        sorted.add(n - i - 1);
        snap(4);
      }
      sorted.add(0);
    } else if (algo === 'selection') {
      for (let i = 0; i < n - 1; i++) {
        let minIdx = i;
        snap(1, [], [], minIdx);
        for (let j = i + 1; j < n; j++) {
          cmp++;
          snap(3, [j, minIdx], [], minIdx);
          if (a[j] < a[minIdx]) {
            minIdx = j;
            snap(3, [j], [], minIdx);
          }
        }
        if (minIdx !== i) {
          const t = a[i]; a[i] = a[minIdx]; a[minIdx] = t;
          swp++;
          snap(4, [], [i, minIdx]);
        }
        sorted.add(i);
      }
      sorted.add(n - 1);
    } else if (algo === 'insertion') {
      sorted.add(0);
      for (let i = 1; i < n; i++) {
        const key = a[i];
        let j = i - 1;
        snap(1, [i], [], i);
        while (j >= 0) {
          cmp++;
          snap(2, [j, j + 1], [], i);
          if (a[j] > key) {
            a[j + 1] = a[j];
            swp++;
            snap(3, [], [j, j + 1]);
            j--;
          } else {
            break;
          }
        }
        a[j + 1] = key;
        sorted.add(i);
        snap(4, [], [j + 1]);
      }
    } else if (algo === 'merge') {
      function merge(l, m, r) {
        const left = a.slice(l, m + 1);
        const right = a.slice(m + 1, r + 1);
        let i = 0, j = 0, k = l;
        while (i < left.length && j < right.length) {
          cmp++;
          snap(4, [l + i, m + 1 + j]);
          if (left[i] <= right[j]) {
            a[k] = left[i++];
          } else {
            a[k] = right[j++];
          }
          swp++;
          snap(4, [], [k]);
          k++;
        }
        while (i < left.length) {
          a[k] = left[i++]; swp++; snap(4, [], [k]); k++;
        }
        while (j < right.length) {
          a[k] = right[j++]; swp++; snap(4, [], [k]); k++;
        }
      }
      function msort(l, r) {
        snap(0);
        if (l >= r) return;
        const m = Math.floor((l + r) / 2);
        snap(2, [m]);
        msort(l, m);
        msort(m + 1, r);
        merge(l, m, r);
      }
      msort(0, n - 1);
      for (let i = 0; i < n; i++) sorted.add(i);
    } else if (algo === 'quick') {
      function partition(low, high) {
        const pivot = a[high];
        let i = low - 1;
        snap(2, [], [], high);
        for (let j = low; j < high; j++) {
          cmp++;
          snap(2, [j], [], high);
          if (a[j] < pivot) {
            i++;
            const t = a[i]; a[i] = a[j]; a[j] = t;
            swp++;
            snap(2, [], [i, j], high);
          }
        }
        const t = a[i + 1]; a[i + 1] = a[high]; a[high] = t;
        swp++;
        sorted.add(i + 1);
        snap(2, [], [i + 1, high], i + 1);
        return i + 1;
      }
      function qsort(low, high) {
        if (low < high) {
          const p = partition(low, high);
          qsort(low, p - 1);
          qsort(p + 1, high);
        } else if (low === high && low >= 0 && low < n) {
          sorted.add(low);
        }
      }
      qsort(0, n - 1);
      for (let i = 0; i < n; i++) sorted.add(i);
    }

    snap(0);
    return steps;
  }

  /* ---------- BST Helper ---------- */
  function bstInsert(root, val) {
    if (!root) return { val, left: null, right: null };
    if (val < root.val) root.left = bstInsert(root.left, val);
    else if (val > root.val) root.right = bstInsert(root.right, val);
    return root;
  }

  function bstSearchPath(root, val) {
    const path = [];
    let cur = root;
    while (cur) {
      path.push(cur.val);
      if (val === cur.val) return { found: true, path };
      cur = val < cur.val ? cur.left : cur.right;
    }
    return { found: false, path };
  }

  function bstDelete(root, val) {
    if (!root) return null;
    if (val < root.val) root.left = bstDelete(root.left, val);
    else if (val > root.val) root.right = bstDelete(root.right, val);
    else {
      if (!root.left) return root.right;
      if (!root.right) return root.left;
      let succ = root.right;
      while (succ.left) succ = succ.left;
      root.val = succ.val;
      root.right = bstDelete(root.right, succ.val);
    }
    return root;
  }

  function bstTraverse(root, type) {
    const out = [];
    function go(node) {
      if (!node) return;
      if (type === 'preorder') out.push(node.val);
      go(node.left);
      if (type === 'inorder') out.push(node.val);
      go(node.right);
      if (type === 'postorder') out.push(node.val);
    }
    go(root);
    return out;
  }

  /* ---------- Graph Sample ---------- */
  const GRAPH = {
    nodes: [
      { id: 'A', x: 90, y: 120 },
      { id: 'B', x: 220, y: 50 },
      { id: 'C', x: 220, y: 190 },
      { id: 'D', x: 370, y: 50 },
      { id: 'E', x: 370, y: 140 },
      { id: 'F', x: 370, y: 220 },
      { id: 'G', x: 520, y: 120 }
    ],
    edges: [
      ['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'],
      ['C', 'E'], ['C', 'F'], ['D', 'G'], ['E', 'G'], ['F', 'G']
    ]
  };

  function getAdjList() {
    const adj = {};
    GRAPH.nodes.forEach(n => { adj[n.id] = []; });
    GRAPH.edges.forEach(([u, v]) => {
      adj[u].push(v);
      adj[v].push(u);
    });
    Object.keys(adj).forEach(k => adj[k].sort());
    return adj;
  }

  function runGraphTraversal(mode, start) {
    const adj = getAdjList();
    const visited = [];
    const seen = new Set();
    if (mode === 'bfs') {
      const q = [start];
      seen.add(start);
      while (q.length) {
        const u = q.shift();
        visited.push(u);
        adj[u].forEach(v => {
          if (!seen.has(v)) { seen.add(v); q.push(v); }
        });
      }
    } else {
      function dfs(u) {
        seen.add(u);
        visited.push(u);
        adj[u].forEach(v => { if (!seen.has(v)) dfs(v); });
      }
      dfs(start);
    }
    return visited;
  }

  /* ---------- Engine Render ---------- */
  let timer = null;
  let graphTimer = null;

  function stopTimers() {
    if (timer) { clearInterval(timer); timer = null; }
    if (graphTimer) { clearInterval(graphTimer); graphTimer = null; }
  }

  function mount(container) {
    stopTimers();

    const state = {
      subtab: 'sorting',
      algo: 'bubble',
      size: 16,
      speed: 65,
      baseArr: [],
      steps: [],
      stepIdx: 0,
      playing: false,
      bstRoot: null,
      bstHighlight: [],
      bstMessage: 'Pre-loaded BST: 50, 30, 70, 20, 40, 60, 80',
      graphVisited: [],
      graphOrder: [],
      graphStart: 'A',
      graphMode: 'bfs'
    };

    [50, 30, 70, 20, 40, 60, 80].forEach(v => { state.bstRoot = bstInsert(state.bstRoot, v); });

    function randomArr(size) {
      return Array.from({ length: size }, () => Math.floor(Math.random() * 88) + 12);
    }

    function resetSortSteps(keepBase) {
      stopTimers();
      state.playing = false;
      if (!keepBase) state.baseArr = randomArr(state.size);
      state.steps = generateSteps(state.algo, state.baseArr);
      state.stepIdx = 0;
    }

    resetSortSteps(false);

    function render() {
      container.innerHTML = `
        <div class="flex-between mb-3" style="flex-wrap:wrap;">
          <div class="seg-tabs">
            <button class="seg-tab ${state.subtab === 'sorting' ? 'active' : ''}" data-sub="sorting">Sorting Visualizer</button>
            <button class="seg-tab ${state.subtab === 'bst' ? 'active' : ''}" data-sub="bst">Binary Search Tree</button>
            <button class="seg-tab ${state.subtab === 'graph' ? 'active' : ''}" data-sub="graph">Graph BFS / DFS</button>
          </div>
          <span class="badge badge-blue">Interactive Step-by-Step Engine</span>
        </div>
        <div id="dsa-panel"></div>
      `;

      container.querySelectorAll('[data-sub]').forEach(btn => {
        btn.onclick = () => {
          stopTimers();
          state.playing = false;
          state.subtab = btn.dataset.sub;
          render();
        };
      });

      const panel = container.querySelector('#dsa-panel');
      if (state.subtab === 'sorting') renderSorting(panel);
      else if (state.subtab === 'bst') renderBST(panel);
      else renderGraph(panel);
    }

    function renderSorting(panel) {
      const cur = state.steps[state.stepIdx] || { arr: state.baseArr, line: 0, comparing: [], swapping: [], pivot: -1, sorted: [], cmp: 0, swp: 0 };
      const maxVal = Math.max(...cur.arr, 1);

      panel.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Algorithm</label>
            <select id="dsa-algo" class="select" style="width:155px;">
              ${Object.keys(ALGO_INFO).map(k => `<option value="${k}" ${state.algo === k ? 'selected' : ''}>${ALGO_INFO[k].name}</option>`).join('')}
            </select>
          </div>
          <div class="control-group">
            <label>Size: <strong id="dsa-size-lbl">${state.size}</strong></label>
            <input id="dsa-size" type="range" min="6" max="32" value="${state.size}" />
          </div>
          <div class="control-group">
            <label>Speed</label>
            <input id="dsa-speed" type="range" min="10" max="95" value="${state.speed}" />
          </div>
          <div class="flex gap-2" style="margin-left:auto;flex-wrap:wrap;">
            <button id="dsa-gen" class="btn btn-secondary btn-sm">New Array</button>
            <button id="dsa-step" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('step', 14)} Step</button>
            <button id="dsa-play" class="btn btn-primary btn-sm">${CampusVLab.Icons.get(state.playing ? 'pause' : 'play', 14)} ${state.playing ? 'Pause' : 'Start'}</button>
            <button id="dsa-reset" class="btn btn-ghost btn-sm">Reset</button>
          </div>
        </div>

        <div class="grid grid-2" style="grid-template-columns: 1.75fr 1fr;">
          <div class="card card-compact">
            <div class="sort-stage" id="dsa-stage"></div>
            <div class="legend-row">
              <span class="legend-item"><span class="legend-dot" style="background:#2563eb;"></span>Unsorted</span>
              <span class="legend-item"><span class="legend-dot" style="background:#d97706;"></span>Comparing</span>
              <span class="legend-item"><span class="legend-dot" style="background:#dc2626;"></span>Swapping / Write</span>
              <span class="legend-item"><span class="legend-dot" style="background:#7c3aed;"></span>Pivot / Min</span>
              <span class="legend-item"><span class="legend-dot" style="background:#059669;"></span>Sorted</span>
            </div>
            <div class="stat-strip">
              <div class="stat-mini"><div class="stat-mini-label">Comparisons</div><div class="stat-mini-value" id="dsa-cmp">0</div></div>
              <div class="stat-mini"><div class="stat-mini-label">Swaps / Writes</div><div class="stat-mini-value" id="dsa-swp">0</div></div>
              <div class="stat-mini"><div class="stat-mini-label">Step</div><div class="stat-mini-value" id="dsa-step-num">0 / 0</div></div>
              <div class="stat-mini"><div class="stat-mini-label">Complexity</div><div class="stat-mini-value" style="font-size:14px;">${ALGO_INFO[state.algo].complexity}</div></div>
            </div>
          </div>

          <div class="card card-compact" style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <div class="card-title mb-2">Live Pseudocode Trace</div>
              <div class="pseudo-panel" id="dsa-pseudo"></div>
            </div>
            <div>
              <label class="field-label">Custom Array (comma-separated integers)</label>
              <div class="flex gap-2">
                <input id="dsa-custom" class="input mono" placeholder="e.g. 42, 17, 8, 91, 25, 63" />
                <button id="dsa-custom-btn" class="btn btn-secondary btn-sm">Load</button>
              </div>
            </div>
            <div class="callout callout-teal text-sm">
              <strong>Tip:</strong> Compare <code>Bubble Sort</code> vs <code>Quick Sort</code> on the same array size to log real empirical metrics!
            </div>
          </div>
        </div>
      `;

      function paintFrame() {
        const frame = state.steps[state.stepIdx] || cur;
        const maxV = Math.max(...frame.arr, 1);
        const showNums = frame.arr.length <= 22;
        const stage = panel.querySelector('#dsa-stage');
        if (!stage) return;
        stage.innerHTML = frame.arr.map((val, idx) => {
          let cls = 'sort-bar';
          if (frame.swapping.includes(idx)) cls += ' swapping';
          else if (frame.comparing.includes(idx)) cls += ' comparing';
          else if (frame.pivot === idx) cls += ' pivot';
          else if (frame.sorted.includes(idx)) cls += ' sorted';
          const h = Math.max(10, Math.round((val / maxV) * 92));
          return `<div class="${cls}" style="height:${h}%">${showNums ? `<span>${val}</span>` : ''}</div>`;
        }).join('');

        panel.querySelector('#dsa-cmp').textContent = frame.cmp;
        panel.querySelector('#dsa-swp').textContent = frame.swp;
        panel.querySelector('#dsa-step-num').textContent = `${state.stepIdx} / ${Math.max(0, state.steps.length - 1)}`;

        panel.querySelector('#dsa-pseudo').innerHTML = PSEUDO[state.algo].map((line, i) =>
          `<div class="pseudo-line ${frame.line === i ? 'active' : ''}">${esc(line)}</div>`
        ).join('');
      }

      function onSortComplete() {
        stopTimers();
        state.playing = false;
        const playBtn = panel.querySelector('#dsa-play');
        if (playBtn) playBtn.innerHTML = `${CampusVLab.Icons.get('play', 14)} Start`;
        const last = state.steps[state.steps.length - 1];
        CampusVLab.Store.addObservation('dsa', {
          cols: ['Sorting', ALGO_INFO[state.algo].name, `n = ${state.baseArr.length}`, `${last.cmp} cmp, ${last.swp} swp`]
        });
        if (state.algo === 'bubble' && state.baseArr.length >= 16) {
          CampusVLab.Store.toggleTask('dsa', 'dsa-1', true);
        }
        if ((state.algo === 'quick' || state.algo === 'merge')) {
          CampusVLab.Store.toggleTask('dsa', 'dsa-2', true);
        }
        CampusVLab.UI.toast(`${ALGO_INFO[state.algo].name} complete — logged to Observations`, 'success');
        if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
      }

      function startLoop() {
        stopTimers();
        const delay = Math.max(18, 280 - state.speed * 2.6);
        state.playing = true;
        const playBtn = panel.querySelector('#dsa-play');
        if (playBtn) playBtn.innerHTML = `${CampusVLab.Icons.get('pause', 14)} Pause`;
        timer = setInterval(() => {
          if (state.stepIdx < state.steps.length - 1) {
            state.stepIdx++;
            paintFrame();
          } else {
            onSortComplete();
          }
        }, delay);
      }

      paintFrame();

      panel.querySelector('#dsa-algo').onchange = (e) => {
        state.algo = e.target.value;
        resetSortSteps(true);
        renderSorting(panel);
      };
      panel.querySelector('#dsa-size').oninput = (e) => {
        state.size = Number(e.target.value);
        panel.querySelector('#dsa-size-lbl').textContent = state.size;
      };
      panel.querySelector('#dsa-size').onchange = () => {
        resetSortSteps(false);
        renderSorting(panel);
      };
      panel.querySelector('#dsa-speed').oninput = (e) => {
        state.speed = Number(e.target.value);
        if (state.playing) startLoop();
      };
      panel.querySelector('#dsa-gen').onclick = () => {
        resetSortSteps(false);
        renderSorting(panel);
      };
      panel.querySelector('#dsa-reset').onclick = () => {
        resetSortSteps(true);
        renderSorting(panel);
      };
      panel.querySelector('#dsa-step').onclick = () => {
        stopTimers();
        state.playing = false;
        const playBtn = panel.querySelector('#dsa-play');
        if (playBtn) playBtn.innerHTML = `${CampusVLab.Icons.get('play', 14)} Start`;
        if (state.stepIdx < state.steps.length - 1) {
          state.stepIdx++;
          paintFrame();
          if (state.stepIdx === state.steps.length - 1) onSortComplete();
        }
      };
      panel.querySelector('#dsa-play').onclick = () => {
        if (state.playing) {
          stopTimers();
          state.playing = false;
          panel.querySelector('#dsa-play').innerHTML = `${CampusVLab.Icons.get('play', 14)} Start`;
        } else {
          if (state.stepIdx >= state.steps.length - 1) state.stepIdx = 0;
          CampusVLab.Store.markSimulatorUsed('dsa');
          startLoop();
        }
      };
      panel.querySelector('#dsa-custom-btn').onclick = () => {
        const raw = panel.querySelector('#dsa-custom').value;
        const nums = raw.split(/[,\s]+/).map(Number).filter(n => !isNaN(n) && n > 0 && n <= 999);
        if (nums.length < 3 || nums.length > 36) {
          CampusVLab.UI.toast('Enter 3 to 36 positive integers separated by commas', 'warning');
          return;
        }
        state.baseArr = nums;
        state.size = nums.length;
        resetSortSteps(true);
        renderSorting(panel);
      };
    }

    function renderBST(panel) {
      const nodes = [];
      const edges = [];

      function layout(node, x, y, spread) {
        if (!node) return;
        nodes.push({ val: node.val, x, y });
        if (node.left) {
          edges.push({ x1: x, y1: y, x2: x - spread, y2: y + 60 });
          layout(node.left, x - spread, y + 60, Math.max(30, spread * 0.54));
        }
        if (node.right) {
          edges.push({ x1: x, y1: y, x2: x + spread, y2: y + 60 });
          layout(node.right, x + spread, y + 60, Math.max(30, spread * 0.54));
        }
      }
      layout(state.bstRoot, 340, 40, 145);

      const inorder = bstTraverse(state.bstRoot, 'inorder');
      const preorder = bstTraverse(state.bstRoot, 'preorder');
      const postorder = bstTraverse(state.bstRoot, 'postorder');

      panel.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Key Value</label>
            <input id="bst-val" type="number" class="input mono" style="width:100px;" placeholder="e.g. 42" />
          </div>
          <button id="bst-ins" class="btn btn-primary btn-sm">Insert</button>
          <button id="bst-srch" class="btn btn-secondary btn-sm">Search</button>
          <button id="bst-del" class="btn btn-danger btn-sm">Delete</button>
          <button id="bst-reset" class="btn btn-ghost btn-sm" style="margin-left:auto;">Reset Sample Tree</button>
        </div>

        <div class="card card-compact mb-3">
          <svg class="svg-stage" viewBox="0 0 680 300" style="height:290px;">
            ${edges.map(e => `<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="#94a3b8" stroke-width="2" />`).join('')}
            ${nodes.map(n => {
              const hi = state.bstHighlight.includes(n.val);
              return `
                <g>
                  <circle cx="${n.x}" cy="${n.y}" r="20" fill="${hi ? '#059669' : '#2563eb'}" stroke="#fff" stroke-width="2.5"></circle>
                  <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="#fff" font-weight="700" font-size="13" font-family="monospace">${n.val}</text>
                </g>
              `;
            }).join('')}
          </svg>
          <div class="callout mt-3 text-sm">${esc(state.bstMessage)}</div>
        </div>

        <div class="grid grid-3">
          <div class="stat-mini"><div class="stat-mini-label">Inorder (Sorted)</div><div class="mono text-sm mt-2">${inorder.join(' → ') || 'Empty'}</div></div>
          <div class="stat-mini"><div class="stat-mini-label">Preorder (Root First)</div><div class="mono text-sm mt-2">${preorder.join(' → ') || 'Empty'}</div></div>
          <div class="stat-mini"><div class="stat-mini-label">Postorder (Root Last)</div><div class="mono text-sm mt-2">${postorder.join(' → ') || 'Empty'}</div></div>
        </div>
      `;

      const getVal = () => {
        const v = Number(panel.querySelector('#bst-val').value);
        if (isNaN(v) || panel.querySelector('#bst-val').value.trim() === '') {
          CampusVLab.UI.toast('Enter a valid integer key', 'warning');
          return null;
        }
        return v;
      };

      panel.querySelector('#bst-ins').onclick = () => {
        const v = getVal(); if (v === null) return;
        state.bstRoot = bstInsert(state.bstRoot, v);
        state.bstHighlight = [v];
        state.bstMessage = `Inserted key ${v} into BST. Verify Inorder traversal remains strictly sorted.`;
        CampusVLab.Store.addObservation('dsa', { cols: ['BST', 'Insert Key', `key = ${v}`, `Total nodes: ${bstTraverse(state.bstRoot, 'inorder').length}`] });
        CampusVLab.Store.toggleTask('dsa', 'dsa-3', true);
        if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
        renderBST(panel);
      };
      panel.querySelector('#bst-srch').onclick = () => {
        const v = getVal(); if (v === null) return;
        const res = bstSearchPath(state.bstRoot, v);
        state.bstHighlight = res.path;
        state.bstMessage = res.found
          ? `Found ${v}! Search path: ${res.path.join(' → ')} (${res.path.length} comparisons).`
          : `Key ${v} not found. Path checked: ${res.path.join(' → ')}.`;
        renderBST(panel);
      };
      panel.querySelector('#bst-del').onclick = () => {
        const v = getVal(); if (v === null) return;
        state.bstRoot = bstDelete(state.bstRoot, v);
        state.bstHighlight = [];
        state.bstMessage = `Deleted key ${v} (if present) while preserving BST invariant.`;
        renderBST(panel);
      };
      panel.querySelector('#bst-reset').onclick = () => {
        state.bstRoot = null;
        [50, 30, 70, 20, 40, 60, 80].forEach(v => { state.bstRoot = bstInsert(state.bstRoot, v); });
        state.bstHighlight = [];
        state.bstMessage = 'Reset BST to default balanced keys: 50, 30, 70, 20, 40, 60, 80.';
        renderBST(panel);
      };
    }

    function renderGraph(panel) {
      const nodeMap = {};
      GRAPH.nodes.forEach(n => { nodeMap[n.id] = n; });

      panel.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Start Vertex</label>
            <select id="gr-start" class="select" style="width:90px;">
              ${GRAPH.nodes.map(n => `<option value="${n.id}" ${state.graphStart === n.id ? 'selected' : ''}>${n.id}</option>`).join('')}
            </select>
          </div>
          <button id="gr-bfs" class="btn btn-primary btn-sm">Run BFS (Queue)</button>
          <button id="gr-dfs" class="btn btn-secondary btn-sm">Run DFS (Stack)</button>
          <button id="gr-clear" class="btn btn-ghost btn-sm" style="margin-left:auto;">Clear</button>
        </div>

        <div class="card card-compact">
          <svg class="svg-stage" viewBox="0 0 610 265" style="height:265px;">
            ${GRAPH.edges.map(([u, v]) => {
              const a = nodeMap[u], b = nodeMap[v];
              const active = state.graphVisited.includes(u) && state.graphVisited.includes(v);
              return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${active ? '#0d9488' : '#94a3b8'}" stroke-width="${active ? 3 : 2}" />`;
            }).join('')}
            ${GRAPH.nodes.map(n => {
              const idx = state.graphVisited.indexOf(n.id);
              const visited = idx !== -1;
              return `
                <g>
                  <circle cx="${n.x}" cy="${n.y}" r="24" fill="${visited ? '#0d9488' : '#1e293b'}" stroke="#fff" stroke-width="2.5"></circle>
                  <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="#fff" font-weight="800" font-size="14">${n.id}</text>
                  ${visited ? `<text x="${n.x}" y="${n.y - 30}" text-anchor="middle" fill="#0d9488" font-size="11" font-weight="700">#${idx + 1}</text>` : ''}
                </g>
              `;
            }).join('')}
          </svg>
          <div class="stat-mini mt-3">
            <div class="stat-mini-label">${state.graphMode.toUpperCase()} Traversal Order</div>
            <div class="stat-mini-value" style="font-size:16px;">${state.graphVisited.length ? state.graphVisited.join('  →  ') : 'Click Run BFS or Run DFS'}</div>
          </div>
        </div>
      `;

      function animate(mode) {
        stopTimers();
        state.graphMode = mode;
        state.graphStart = panel.querySelector('#gr-start').value;
        state.graphOrder = runGraphTraversal(mode, state.graphStart);
        state.graphVisited = [];
        let i = 0;
        graphTimer = setInterval(() => {
          if (i < state.graphOrder.length) {
            state.graphVisited.push(state.graphOrder[i++]);
            renderGraph(panel);
          } else {
            clearInterval(graphTimer);
            graphTimer = null;
            CampusVLab.Store.addObservation('dsa', {
              cols: ['Graph', mode.toUpperCase(), `Start = ${state.graphStart}`, state.graphOrder.join(' → ')]
            });
            CampusVLab.Store.toggleTask('dsa', 'dsa-4', true);
            if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
            CampusVLab.UI.toast(`${mode.toUpperCase()} traversal complete — logged!`, 'success');
          }
        }, 480);
      }

      panel.querySelector('#gr-bfs').onclick = () => animate('bfs');
      panel.querySelector('#gr-dfs').onclick = () => animate('dfs');
      panel.querySelector('#gr-clear').onclick = () => {
        stopTimers();
        state.graphVisited = [];
        renderGraph(panel);
      };
    }

    render();
  }

  function unmount() {
    stopTimers();
  }

  CampusVLab.Registry.registerLabEngine('dsa', { mount, unmount });
})();
