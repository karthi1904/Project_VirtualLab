// client/src/components/DSAVisualizer.jsx
// Live Animated Working Diagrams for DSA Lab:
// 1. Sorting Visualizer (Bubble, Selection, Insertion, Merge, Quick) + Pseudocode Trace
// 2. Binary Search Tree (BST) SVG (Insert, Search, Delete, Traversals)
// 3. Graph BFS / DFS Animated SVG Traversal

import React, { useEffect, useMemo, useRef, useState } from "react";

const PSEUDO = {
  bubble: ["for i = 0 to n - 2:", "  for j = 0 to n - i - 2:", "    if A[j] > A[j + 1]:", "      swap(A[j], A[j + 1])", "mark A[n - i - 1] sorted"],
  selection: ["for i = 0 to n - 2:", "  minIdx = i", "  for j = i + 1 to n - 1:", "    if A[j] < A[minIdx]: minIdx = j", "  swap(A[i], A[minIdx])"],
  insertion: ["for i = 1 to n - 1:", "  key = A[i]; j = i - 1", "  while j >= 0 and A[j] > key:", "    A[j + 1] = A[j]; j--", "  A[j + 1] = key"],
  merge: ["mergeSort(l, r):", "  if l >= r: return", "  mid = (l + r) / 2", "  mergeSort(l, mid); mergeSort(mid+1, r)", "  merge(l, mid, r)"],
  quick: ["quickSort(low, high):", "  if low < high:", "    p = partition(low, high)", "    quickSort(low, p - 1)", "    quickSort(p + 1, high)"]
};

function generateSortSteps(algo, input) {
  const a = [...input];
  const n = a.length;
  const steps = [];
  const sorted = new Set();
  let cmp = 0, swp = 0;
  const snap = (line, comparing = [], swapping = [], pivot = -1) =>
    steps.push({ arr: [...a], line, comparing, swapping, pivot, sorted: [...sorted], cmp, swp });

  snap(0);
  if (algo === "bubble") {
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        cmp++; snap(2, [j, j + 1]);
        if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; swp++; snap(3, [], [j, j + 1]); }
      }
      sorted.add(n - i - 1); snap(4);
    }
    sorted.add(0);
  } else if (algo === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let m = i; snap(1, [], [], m);
      for (let j = i + 1; j < n; j++) {
        cmp++; snap(3, [j, m], [], m);
        if (a[j] < a[m]) { m = j; snap(3, [j], [], m); }
      }
      if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; swp++; snap(4, [], [i, m]); }
      sorted.add(i);
    }
    sorted.add(n - 1);
  } else if (algo === "insertion") {
    sorted.add(0);
    for (let i = 1; i < n; i++) {
      const key = a[i]; let j = i - 1; snap(1, [i], [], i);
      while (j >= 0) {
        cmp++; snap(2, [j, j + 1], [], i);
        if (a[j] > key) { a[j + 1] = a[j]; swp++; snap(3, [], [j, j + 1]); j--; } else break;
      }
      a[j + 1] = key; sorted.add(i); snap(4, [], [j + 1]);
    }
  } else if (algo === "merge") {
    const merge = (l, m, r) => {
      const L = a.slice(l, m + 1), R = a.slice(m + 1, r + 1);
      let i = 0, j = 0, k = l;
      while (i < L.length && j < R.length) {
        cmp++; snap(4, [l + i, m + 1 + j]);
        a[k] = L[i] <= R[j] ? L[i++] : R[j++];
        swp++; snap(4, [], [k]); k++;
      }
      while (i < L.length) { a[k] = L[i++]; swp++; snap(4, [], [k++]); }
      while (j < R.length) { a[k] = R[j++]; swp++; snap(4, [], [k++]); }
    };
    const ms = (l, r) => { if (l >= r) return; const m = (l + r) >> 1; snap(2, [m]); ms(l, m); ms(m + 1, r); merge(l, m, r); };
    ms(0, n - 1);
    for (let i = 0; i < n; i++) sorted.add(i);
  } else {
    const part = (lo, hi) => {
      const pv = a[hi]; let i = lo - 1; snap(2, [], [], hi);
      for (let j = lo; j < hi; j++) {
        cmp++; snap(2, [j], [], hi);
        if (a[j] < pv) { i++; [a[i], a[j]] = [a[j], a[i]]; swp++; snap(2, [], [i, j], hi); }
      }
      [a[i + 1], a[hi]] = [a[hi], a[i + 1]]; swp++; sorted.add(i + 1); snap(2, [], [i + 1, hi], i + 1);
      return i + 1;
    };
    const qs = (lo, hi) => { if (lo < hi) { const p = part(lo, hi); qs(lo, p - 1); qs(p + 1, hi); } else if (lo === hi && lo >= 0 && lo < n) sorted.add(lo); };
    qs(0, n - 1);
    for (let i = 0; i < n; i++) sorted.add(i);
  }
  snap(0);
  return steps;
}

// BST Helpers
const bstInsert = (r, v) => (!r ? { v, l: null, r: null } : v < r.v ? { ...r, l: bstInsert(r.l, v) } : v > r.v ? { ...r, r: bstInsert(r.r, v) } : r);
const bstDelete = (r, v) => {
  if (!r) return null;
  if (v < r.v) return { ...r, l: bstDelete(r.l, v) };
  if (v > r.v) return { ...r, r: bstDelete(r.r, v) };
  if (!r.l) return r.r;
  if (!r.r) return r.l;
  let s = r.r; while (s.l) s = s.l;
  return { v: s.v, l: r.l, r: bstDelete(r.r, s.v) };
};
const bstSearch = (r, v) => {
  const path = []; let c = r;
  while (c) { path.push(c.v); if (c.v === v) return { found: true, path }; c = v < c.v ? c.l : c.r; }
  return { found: false, path };
};
const bstTrav = (r, t) => !r ? [] : t === "pre" ? [r.v, ...bstTrav(r.l, t), ...bstTrav(r.r, t)] : t === "in" ? [...bstTrav(r.l, t), r.v, ...bstTrav(r.r, t)] : [...bstTrav(r.l, t), ...bstTrav(r.r, t), r.v];

const GRAPH = {
  nodes: [{ id: "A", x: 80, y: 120 }, { id: "B", x: 205, y: 50 }, { id: "C", x: 205, y: 190 }, { id: "D", x: 350, y: 50 }, { id: "E", x: 350, y: 135 }, { id: "F", x: 350, y: 215 }, { id: "G", x: 495, y: 120 }],
  edges: [["A", "B"], ["A", "C"], ["B", "D"], ["B", "E"], ["C", "E"], ["C", "F"], ["D", "G"], ["E", "G"], ["F", "G"]]
};

function randomArr(sz) { return Array.from({ length: sz }, () => Math.floor(Math.random() * 82) + 14); }

export default function DSAVisualizer({ initialMode = "sort", initialAlgo = "bubble", autoPlay = false }) {
  const [mode, setMode] = useState(initialMode); // sort | bst | graph
  const [algo, setAlgo] = useState(initialAlgo);
  const [size, setSize] = useState(14);
  const [speed, setSpeed] = useState(65);
  const [baseArr, setBaseArr] = useState(() => randomArr(14));
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const timerRef = useRef(null);

  const steps = useMemo(() => generateSortSteps(algo, baseArr), [algo, baseArr]);
  const frame = steps[Math.min(stepIdx, steps.length - 1)] || steps[0];

  useEffect(() => {
    setMode(initialMode);
    if (initialAlgo) setAlgo(initialAlgo);
    if (autoPlay && initialMode === "sort") { setStepIdx(0); setPlaying(true); }
  }, [initialMode, initialAlgo, autoPlay]);

  useEffect(() => {
    if (!playing || mode !== "sort") return;
    const delay = Math.max(25, 290 - speed * 2.6);
    timerRef.current = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= steps.length - 1) { setPlaying(false); return prev; }
        return prev + 1;
      });
    }, delay);
    return () => clearInterval(timerRef.current);
  }, [playing, speed, steps.length, mode]);

  // BST state
  const [bstRoot, setBstRoot] = useState(() => [50, 30, 70, 20, 40, 60, 80].reduce(bstInsert, null));
  const [bstInput, setBstInput] = useState("");
  const [bstHi, setBstHi] = useState([]);
  const [bstMsg, setBstMsg] = useState("Pre-loaded BST: 50, 30, 70, 20, 40, 60, 80");

  // Graph state
  const [gVisited, setGVisited] = useState([]);
  const [gMode, setGMode] = useState("bfs");
  const gTimerRef = useRef(null);

  function layoutBST(node, x, y, spread, nodes = [], edges = []) {
    if (!node) return { nodes, edges };
    nodes.push({ v: node.v, x, y });
    if (node.l) { edges.push([x, y, x - spread, y + 58]); layoutBST(node.l, x - spread, y + 58, Math.max(28, spread * 0.54), nodes, edges); }
    if (node.r) { edges.push([x, y, x + spread, y + 58]); layoutBST(node.r, x + spread, y + 58, Math.max(28, spread * 0.54), nodes, edges); }
    return { nodes, edges };
  }

  function runGraph(kind) {
    clearInterval(gTimerRef.current);
    setGMode(kind);
    const adj = {};
    GRAPH.nodes.forEach((n) => (adj[n.id] = []));
    GRAPH.edges.forEach(([u, v]) => { adj[u].push(v); adj[v].push(u); });
    Object.values(adj).forEach((arr) => arr.sort());
    const order = [], seen = new Set();
    if (kind === "bfs") {
      const q = ["A"]; seen.add("A");
      while (q.length) { const u = q.shift(); order.push(u); adj[u].forEach((v) => { if (!seen.has(v)) { seen.add(v); q.push(v); } }); }
    } else {
      const dfs = (u) => { seen.add(u); order.push(u); adj[u].forEach((v) => { if (!seen.has(v)) dfs(v); }); };
      dfs("A");
    }
    setGVisited([]);
    let i = 0;
    gTimerRef.current = setInterval(() => {
      if (i < order.length) { const id = order[i++]; setGVisited((p) => [...p, id]); }
      else clearInterval(gTimerRef.current);
    }, 450);
  }

  const maxV = Math.max(...(frame?.arr || [1]), 1);
  const bstLayout = layoutBST(bstRoot, 310, 36, 130);
  const nodeMap = Object.fromEntries(GRAPH.nodes.map((n) => [n.id, n]));

  return (
    <div className="p-4 space-y-4 bg-freeze/60 h-full overflow-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex bg-white p-1 rounded-full border border-slate-300">
          {[["sort", "Sorting Visualizer"], ["bst", "Binary Search Tree"], ["graph", "Graph BFS / DFS"]].map(([id, lbl]) => (
            <button key={id} onClick={() => { setPlaying(false); setMode(id); }} className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${mode === id ? "bg-violet text-white" : "text-heavy"}`}>
              {lbl}
            </button>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500">Live Animated Working Diagram</span>
      </div>

      {mode === "sort" && (
        <>
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-3">
            <select value={algo} onChange={(e) => { setPlaying(false); setAlgo(e.target.value); setStepIdx(0); }} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold">
              <option value="bubble">Bubble Sort</option>
              <option value="selection">Selection Sort</option>
              <option value="insertion">Insertion Sort</option>
              <option value="merge">Merge Sort</option>
              <option value="quick">Quick Sort</option>
            </select>
            <label className="text-xs text-slate-600 flex items-center gap-1.5">
              Size <b>{size}</b>
              <input type="range" min="6" max="24" value={size} onChange={(e) => { const n = +e.target.value; setSize(n); setPlaying(false); setBaseArr(randomArr(n)); setStepIdx(0); }} />
            </label>
            <label className="text-xs text-slate-600 flex items-center gap-1.5">
              Speed
              <input type="range" min="10" max="95" value={speed} onChange={(e) => setSpeed(+e.target.value)} />
            </label>
            <div className="ml-auto flex gap-2">
              <button onClick={() => { setPlaying(false); setBaseArr(randomArr(size)); setStepIdx(0); }} className="px-3 py-1.5 rounded-full border border-slate-300 text-xs font-bold">New Array</button>
              <button onClick={() => { setPlaying(false); setStepIdx((i) => Math.min(steps.length - 1, i + 1)); }} className="px-3 py-1.5 rounded-full bg-heavy text-white text-xs font-bold">Step</button>
              <button onClick={() => { if (stepIdx >= steps.length - 1) setStepIdx(0); setPlaying((p) => !p); }} className="px-4 py-1.5 rounded-full bg-violet text-white text-xs font-bold">
                {playing ? "Pause" : "Animate »"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4">
              <div className="h-64 flex items-end justify-center gap-1.5 px-2 pb-2 bg-freeze rounded-lg border border-slate-200">
                {frame.arr.map((val, idx) => {
                  const bg = frame.swapping.includes(idx) ? "#ef4444" : frame.comparing.includes(idx) ? "#f59e0b" : frame.pivot === idx ? "#494D5F" : frame.sorted.includes(idx) ? "#16a34a" : "#8458B3";
                  return (
                    <div key={idx} className="flex-1 max-w-8 rounded-t flex items-start justify-center text-[10px] font-bold text-white transition-all duration-75" style={{ height: `${Math.max(12, (val / maxV) * 92)}%`, background: bg }}>
                      {frame.arr.length <= 18 && <span className="mt-1">{val}</span>}
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 mt-3">
                <span><b className="inline-block w-2.5 h-2.5 rounded-sm bg-violet mr-1" />Unsorted</span>
                <span><b className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500 mr-1" />Comparing</span>
                <span><b className="inline-block w-2.5 h-2.5 rounded-sm bg-red-500 mr-1" />Swapping</span>
                <span><b className="inline-block w-2.5 h-2.5 rounded-sm bg-heavy mr-1" />Pivot/Min</span>
                <span><b className="inline-block w-2.5 h-2.5 rounded-sm bg-green-600 mr-1" />Sorted</span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                <div className="bg-freeze rounded-lg p-2"><div className="text-[10px] font-bold text-slate-500">COMPARISONS</div><div className="font-mono font-extrabold text-heavy">{frame.cmp}</div></div>
                <div className="bg-freeze rounded-lg p-2"><div className="text-[10px] font-bold text-slate-500">SWAPS</div><div className="font-mono font-extrabold text-heavy">{frame.swp}</div></div>
                <div className="bg-freeze rounded-lg p-2"><div className="text-[10px] font-bold text-slate-500">STEP</div><div className="font-mono font-extrabold text-heavy">{stepIdx} / {steps.length - 1}</div></div>
              </div>
            </div>

            <div className="bg-[#232533] text-slate-300 rounded-xl p-4 font-mono text-xs space-y-1">
              <div className="text-ice font-bold uppercase mb-2 text-[11px]">Pseudocode Trace</div>
              {PSEUDO[algo].map((line, i) => (
                <div key={i} className={`px-2 py-1 rounded whitespace-pre ${frame.line === i ? "bg-violet text-white font-bold" : ""}`}>{line}</div>
              ))}
            </div>
          </div>
        </>
      )}

      {mode === "bst" && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input type="number" value={bstInput} onChange={(e) => setBstInput(e.target.value)} placeholder="Key (e.g. 42)" className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-mono w-32" />
            <button onClick={() => { const v = +bstInput; if (!bstInput.trim()) return; setBstRoot((r) => bstInsert(r, v)); setBstHi([v]); setBstMsg(`Inserted ${v}`); }} className="px-3 py-1.5 rounded-full bg-violet text-white text-xs font-bold">Insert</button>
            <button onClick={() => { const v = +bstInput; if (!bstInput.trim()) return; const r = bstSearch(bstRoot, v); setBstHi(r.path); setBstMsg(r.found ? `Found ${v} via ${r.path.join(" → ")}` : `Not found (${r.path.join(" → ")})`); }} className="px-3 py-1.5 rounded-full bg-heavy text-white text-xs font-bold">Search</button>
            <button onClick={() => { const v = +bstInput; if (!bstInput.trim()) return; setBstRoot((r) => bstDelete(r, v)); setBstHi([]); setBstMsg(`Deleted ${v}`); }} className="px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold">Delete</button>
            <button onClick={() => { setBstRoot([50, 30, 70, 20, 40, 60, 80].reduce(bstInsert, null)); setBstHi([]); setBstMsg("Reset sample tree"); }} className="ml-auto px-3 py-1.5 rounded-full border border-slate-300 text-xs font-bold">Reset</button>
          </div>
          <svg viewBox="0 0 620 270" className="w-full h-64 bg-freeze rounded-lg border border-slate-200">
            {bstLayout.edges.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#8c92a8" strokeWidth="2" />)}
            {bstLayout.nodes.map((n) => (
              <g key={n.v}>
                <circle cx={n.x} cy={n.y} r="19" fill={bstHi.includes(n.v) ? "#16a34a" : "#8458B3"} stroke="#fff" strokeWidth="2.5" />
                <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700" fontFamily="monospace">{n.v}</text>
              </g>
            ))}
          </svg>
          <div className="text-xs font-semibold text-heavy bg-freeze px-3 py-2 rounded-lg">{bstMsg}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono">
            <div className="bg-slate-50 border rounded-lg p-2"><b>Inorder:</b> {bstTrav(bstRoot, "in").join(" → ")}</div>
            <div className="bg-slate-50 border rounded-lg p-2"><b>Preorder:</b> {bstTrav(bstRoot, "pre").join(" → ")}</div>
            <div className="bg-slate-50 border rounded-lg p-2"><b>Postorder:</b> {bstTrav(bstRoot, "post").join(" → ")}</div>
          </div>
        </div>
      )}

      {mode === "graph" && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex gap-2">
            <button onClick={() => runGraph("bfs")} className="px-4 py-1.5 rounded-full bg-violet text-white text-xs font-bold">Animate BFS (Queue)</button>
            <button onClick={() => runGraph("dfs")} className="px-4 py-1.5 rounded-full bg-heavy text-white text-xs font-bold">Animate DFS (Stack)</button>
            <button onClick={() => { clearInterval(gTimerRef.current); setGVisited([]); }} className="ml-auto px-3 py-1.5 rounded-full border border-slate-300 text-xs font-bold">Clear</button>
          </div>
          <svg viewBox="0 0 580 250" className="w-full h-60 bg-freeze rounded-lg border border-slate-200">
            {GRAPH.edges.map(([u, v], i) => {
              const a = nodeMap[u], b = nodeMap[v];
              const act = gVisited.includes(u) && gVisited.includes(v);
              return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={act ? "#8458B3" : "#9aa1b8"} strokeWidth={act ? 3.5 : 2} />;
            })}
            {GRAPH.nodes.map((n) => {
              const idx = gVisited.indexOf(n.id);
              return (
                <g key={n.id}>
                  <circle cx={n.x} cy={n.y} r="22" fill={idx >= 0 ? "#8458B3" : "#494D5F"} stroke="#fff" strokeWidth="2.5" />
                  <text x={n.x} y={n.y + 5} textAnchor="middle" fill="#fff" fontWeight="800" fontSize="13">{n.id}</text>
                  {idx >= 0 && <text x={n.x} y={n.y - 28} textAnchor="middle" fill="#8458B3" fontSize="11" fontWeight="800">#{idx + 1}</text>}
                </g>
              );
            })}
          </svg>
          <div className="bg-freeze px-3 py-2 rounded-lg text-xs font-mono">
            <b>{gMode.toUpperCase()} Order:</b> {gVisited.length ? gVisited.join(" → ") : "Click Animate BFS or DFS"}
          </div>
        </div>
      )}
    </div>
  );
}
