/* ============================================================================
   CampusVLab — Lab 6: In-Browser Programming Playground & Auto-Grader
   Runs classic CS problems safely with captured console output & test runner
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  const PROBLEMS = [
    {
      id: 'factorial',
      taskId: 'code-1',
      title: 'Factorial of a Number',
      difficulty: 'Easy',
      fnName: 'factorial',
      prompt: 'Write a function factorial(n) that returns n! for non-negative integer n. Return 1 for n = 0 or n = 1.',
      starter: `function factorial(n) {\n  if (n <= 1) return 1;\n  let result = 1;\n  for (let i = 2; i <= n; i++) {\n    result *= i;\n  }\n  return result;\n}\n\nconsole.log("5! =", factorial(5));`,
      tests: [
        { args: [0], expected: 1, label: 'factorial(0)' },
        { args: [1], expected: 1, label: 'factorial(1)' },
        { args: [5], expected: 120, label: 'factorial(5)' },
        { args: [7], expected: 5040, label: 'factorial(7)' }
      ]
    },
    {
      id: 'prime',
      taskId: 'code-2',
      title: 'Prime Number Checker',
      difficulty: 'Easy',
      fnName: 'isPrime',
      prompt: 'Write a function isPrime(n) that returns true if n is prime, and false otherwise. Handle n <= 1 cleanly.',
      starter: `function isPrime(n) {\n  if (n <= 1) return false;\n  for (let i = 2; i * i <= n; i++) {\n    if (n % i === 0) return false;\n  }\n  return true;\n}\n\nconsole.log("Is 29 prime?", isPrime(29));`,
      tests: [
        { args: [1], expected: false, label: 'isPrime(1)' },
        { args: [2], expected: true, label: 'isPrime(2)' },
        { args: [15], expected: false, label: 'isPrime(15)' },
        { args: [29], expected: true, label: 'isPrime(29)' }
      ]
    },
    {
      id: 'bsearch',
      taskId: 'code-3',
      title: 'Binary Search',
      difficulty: 'Medium',
      fnName: 'binarySearch',
      prompt: 'Given a sorted array arr and target value, return the index of target using O(log n) Binary Search, or -1 if missing.',
      starter: `function binarySearch(arr, target) {\n  let low = 0, high = arr.length - 1;\n  while (low <= high) {\n    const mid = Math.floor((low + high) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) low = mid + 1;\n    else high = mid - 1;\n  }\n  return -1;\n}\n\nconsole.log("Index of 17:", binarySearch([2, 5, 9, 17, 23, 42], 17));`,
      tests: [
        { args: [[2, 5, 9, 17, 23, 42], 17], expected: 3, label: 'Found in middle' },
        { args: [[2, 5, 9, 17, 23, 42], 2], expected: 0, label: 'Found at start' },
        { args: [[2, 5, 9, 17, 23, 42], 42], expected: 5, label: 'Found at end' },
        { args: [[2, 5, 9, 17, 23, 42], 11], expected: -1, label: 'Not present (-1)' }
      ]
    },
    {
      id: 'palindrome',
      taskId: 'code-4',
      title: 'Palindrome String Checker',
      difficulty: 'Easy',
      fnName: 'isPalindrome',
      prompt: 'Write isPalindrome(str) ignoring case and non-alphanumeric characters. Return true or false.',
      starter: `function isPalindrome(str) {\n  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');\n  return clean === clean.split('').reverse().join('');\n}\n\nconsole.log("Race car:", isPalindrome("Race car"));`,
      tests: [
        { args: ['madam'], expected: true, label: '"madam"' },
        { args: ['Race car'], expected: true, label: '"Race car"' },
        { args: ['CampusLab'], expected: false, label: '"CampusLab"' },
        { args: ['A man, a plan, a canal: Panama'], expected: true, label: 'Sentence palindrome' }
      ]
    },
    {
      id: 'fibonacci',
      taskId: null,
      title: 'Nth Fibonacci Number',
      difficulty: 'Easy',
      fnName: 'fibonacci',
      prompt: 'Return the nth Fibonacci number where fibonacci(0) = 0, fibonacci(1) = 1, fibonacci(6) = 8.',
      starter: `function fibonacci(n) {\n  if (n <= 1) return n;\n  let a = 0, b = 1;\n  for (let i = 2; i <= n; i++) {\n    const next = a + b;\n    a = b;\n    b = next;\n  }\n  return b;\n}\n\nconsole.log("fib(10) =", fibonacci(10));`,
      tests: [
        { args: [0], expected: 0, label: 'fibonacci(0)' },
        { args: [1], expected: 1, label: 'fibonacci(1)' },
        { args: [6], expected: 8, label: 'fibonacci(6)' },
        { args: [10], expected: 55, label: 'fibonacci(10)' }
      ]
    }
  ];

  function executeUserCode(code, problem) {
    const logs = [];
    const fakeConsole = {
      log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '))
    };

    const t0 = performance.now();
    try {
      const wrapped = new Function('console', `
        "use strict";
        ${code}
        return (typeof ${problem.fnName} === 'function') ? ${problem.fnName} : null;
      `);
      const userFn = wrapped(fakeConsole);
      const testResults = [];
      let passed = 0;

      if (!userFn) {
        return {
          logs,
          error: `Function "${problem.fnName}" was not found. Make sure you keep its name intact.`,
          results: [],
          passed: 0,
          total: problem.tests.length,
          ms: (performance.now() - t0).toFixed(2)
        };
      }

      problem.tests.forEach(tc => {
        try {
          const actual = userFn.apply(null, tc.args);
          const ok = JSON.stringify(actual) === JSON.stringify(tc.expected);
          if (ok) passed++;
          testResults.push({ label: tc.label, expected: tc.expected, actual, ok });
        } catch (err) {
          testResults.push({ label: tc.label, expected: tc.expected, actual: `Error: ${err.message}`, ok: false });
        }
      });

      return {
        logs,
        error: null,
        results: testResults,
        passed,
        total: problem.tests.length,
        ms: (performance.now() - t0).toFixed(2)
      };
    } catch (err) {
      return {
        logs,
        error: `${err.name}: ${err.message}`,
        results: [],
        passed: 0,
        total: problem.tests.length,
        ms: (performance.now() - t0).toFixed(2)
      };
    }
  }

  function mount(container) {
    let selectedIdx = 0;
    const buffers = {};
    PROBLEMS.forEach(p => { buffers[p.id] = p.starter; });
    let lastRun = null;

    function render() {
      const prob = PROBLEMS[selectedIdx];
      container.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Lab Problem</label>
            <select id="code-prob" class="select" style="width:240px;">
              ${PROBLEMS.map((p, i) => `<option value="${i}" ${selectedIdx === i ? 'selected' : ''}>${i + 1}. ${p.title} (${p.difficulty})</option>`).join('')}
            </select>
          </div>
          <div class="flex gap-2" style="margin-left:auto;flex-wrap:wrap;">
            <button id="code-reset" class="btn btn-ghost btn-sm">Reset Starter</button>
            <button id="code-run" class="btn btn-primary btn-sm">${CampusVLab.Icons.get('play', 14)} Run & Grade Tests</button>
          </div>
        </div>

        <div class="callout mb-3 text-sm">
          <strong>Problem Statement:</strong> ${esc(prob.prompt)} &nbsp;
          <span class="badge badge-slate mono">fn: ${prob.fnName}()</span>
        </div>

        <div class="grid grid-2" style="grid-template-columns: 1.35fr 1fr;">
          <div class="card card-compact">
            <div class="flex-between mb-2">
              <strong class="text-sm">JavaScript Editor (Offline Sandbox)</strong>
              <span class="text-sm text-muted">ES6+ Supported</span>
            </div>
            <textarea id="code-editor" class="code-editor" rows="12" spellcheck="false">${esc(buffers[prob.id])}</textarea>
            <div class="field-label mt-3">Console Output</div>
            <div class="console-output" id="code-console">${
              lastRun
                ? (lastRun.logs.map(l => esc(l)).join('\n') || '<span class="text-muted">(no console output)</span>') +
                  (lastRun.error ? `\n<span class="console-err">${esc(lastRun.error)}</span>` : '')
                : '<span class="text-muted">Click "Run & Grade Tests" to execute your program...</span>'
            }</div>
          </div>

          <div class="card card-compact">
            <div class="flex-between mb-2">
              <strong class="text-sm">Automated Test Cases</strong>
              ${lastRun ? `<span class="badge ${lastRun.passed === lastRun.total ? 'badge-green' : 'badge-amber'}">${lastRun.passed} / ${lastRun.total} Passed · ${lastRun.ms} ms</span>` : `<span class="badge badge-slate">Not run</span>`}
            </div>
            <div id="code-tests">
              ${lastRun && lastRun.results.length
                ? lastRun.results.map(r => `
                  <div class="test-case-item ${r.ok ? 'pass' : 'fail'}">
                    <div>
                      <strong>${esc(r.label)}</strong>
                      <div class="mono text-sm text-muted">Expected: ${esc(JSON.stringify(r.expected))} · Got: ${esc(JSON.stringify(r.actual))}</div>
                    </div>
                    <span class="badge ${r.ok ? 'badge-green' : 'badge-red'}">${r.ok ? 'PASS' : 'FAIL'}</span>
                  </div>
                `).join('')
                : prob.tests.map(t => `
                  <div class="test-case-item">
                    <div><strong>${esc(t.label)}</strong><div class="mono text-sm text-muted">Expected: ${esc(JSON.stringify(t.expected))}</div></div>
                    <span class="badge badge-slate">Pending</span>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </div>
      `;

      const editor = container.querySelector('#code-editor');
      editor.oninput = () => { buffers[prob.id] = editor.value; };
      container.querySelector('#code-prob').onchange = (e) => {
        selectedIdx = Number(e.target.value);
        lastRun = null;
        render();
      };
      container.querySelector('#code-reset').onclick = () => {
        buffers[prob.id] = prob.starter;
        lastRun = null;
        render();
      };
      container.querySelector('#code-run').onclick = () => {
        buffers[prob.id] = editor.value;
        lastRun = executeUserCode(editor.value, prob);
        CampusVLab.Store.addObservation('coding', {
          cols: [prob.title, `${lastRun.passed}/${lastRun.total}`, lastRun.passed === lastRun.total ? 'PASSED' : 'NEEDS FIX', `${lastRun.ms} ms`]
        });
        if (lastRun.passed === lastRun.total && prob.taskId) {
          CampusVLab.Store.toggleTask('coding', prob.taskId, true);
        }
        if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
        CampusVLab.UI.toast(
          lastRun.passed === lastRun.total
            ? `All ${lastRun.total} tests passed for ${prob.title}!`
            : `${lastRun.passed}/${lastRun.total} tests passed`,
          lastRun.passed === lastRun.total ? 'success' : 'warning'
        );
        render();
      };
    }

    render();
  }

  CampusVLab.Registry.registerLabEngine('coding', { mount });
})();
