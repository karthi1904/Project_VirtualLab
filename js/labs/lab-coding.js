/* ============================================================================
   CampusVLab — Multi-Language Programming Lab IDE
   Supports: .py (Python), .java (Java), .c (C), .cpp (C++), .js (JS),
             .html (HTML/CSS Live Preview), .sql (SQL Engine)
   Students can write their own programs, create custom files, run with stdin,
   save to SQLite, and download files.
   ============================================================================ */
(function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  const LANGS = {
    py:   { id: 'python',     label: 'Python (.py)',        ext: 'py',   starter: `# Experiment: Factorial of a Number\ndef factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\nnum = int(input() or 5)\nprint(f"{num}! =", factorial(num))\n`, defaultStdin: '5' },
    java: { id: 'java',       label: 'Java (.java)',        ext: 'java', starter: `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.hasNextInt() ? sc.nextInt() : 5;\n        long fact = 1;\n        for (int i = 2; i <= n; i++) fact *= i;\n        System.out.println(n + "! = " + fact);\n    }\n}\n`, defaultStdin: '5' },
    c:    { id: 'c',          label: 'C (.c)',              ext: 'c',    starter: `#include <stdio.h>\n\nint main() {\n    int n = 5;\n    long long fact = 1;\n    scanf("%d", &n);\n    for (int i = 2; i <= n; i++) fact *= i;\n    printf("%d! = %lld\\n", n, fact);\n    return 0;\n}\n`, defaultStdin: '5' },
    cpp:  { id: 'cpp',        label: 'C++ (.cpp)',          ext: 'cpp',  starter: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int n = 5;\n    if (!(cin >> n)) n = 5;\n    long long fact = 1;\n    for (int i = 2; i <= n; i++) fact *= i;\n    cout << n << "! = " << fact << endl;\n    return 0;\n}\n`, defaultStdin: '5' },
    js:   { id: 'javascript', label: 'JavaScript (.js)',    ext: 'js',   starter: `// Experiment: Prime Number Checker\nfunction isPrime(n) {\n  if (n <= 1) return false;\n  for (let i = 2; i * i <= n; i++) {\n    if (n % i === 0) return false;\n  }\n  return true;\n}\n\nconsole.log("Is 29 prime?", isPrime(29));\nconsole.log("Is 15 prime?", isPrime(15));\n`, defaultStdin: '' },
    html: { id: 'html',       label: 'HTML / CSS (.html)',  ext: 'html', starter: `<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    body { font-family: sans-serif; background: #E5EAF5; color: #494D5F; padding: 24px; }\n    .card { background: #fff; padding: 20px; border-radius: 12px; border-left: 5px solid #8458B3; max-width: 360px; }\n    h2 { margin: 0 0 8px; color: #8458B3; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <h2>Hello, CampusVLab!</h2>\n    <p>Edit this HTML & CSS and click <b>Run</b> to preview live.</p>\n  </div>\n</body>\n</html>\n`, defaultStdin: '' },
    sql:  { id: 'sql',        label: 'SQL (.sql)',          ext: 'sql',  starter: `-- Query the built-in college database\nSELECT name, dept, cgpa\nFROM students\nWHERE dept = 'CSE'\nORDER BY cgpa DESC;\n`, defaultStdin: '' }
  };

  const EXPERIMENTS = [
    { label: 'Exp 1: Hello World (Python)', file: 'exp1_hello.py', code: `print("Welcome to CampusVLab Programming Lab!")\nname = input("Enter your name: ")\nprint("Hello,", name or "Student")\n`, stdin: 'Aarav' },
    { label: 'Exp 2: Factorial (Python)', file: 'exp2_factorial.py', code: LANGS.py.starter, stdin: '5' },
    { label: 'Exp 3: Fibonacci Series (Python)', file: 'exp3_fibonacci.py', code: `n = int(input() or 8)\na, b = 0, 1\nseq = []\nfor _ in range(n):\n    seq.append(str(a))\n    a, b = b, a + b\nprint("Fibonacci:", " ".join(seq))\n`, stdin: '8' },
    { label: 'Exp 4: Factorial (Java)', file: 'Main.java', code: LANGS.java.starter, stdin: '6' },
    { label: 'Exp 5: Factorial (C)', file: 'exp5_factorial.c', code: LANGS.c.starter, stdin: '5' },
    { label: 'Exp 6: Factorial (C++)', file: 'exp6_factorial.cpp', code: LANGS.cpp.starter, stdin: '5' },
    { label: 'Exp 7: Prime Check (JS)', file: 'exp7_prime.js', code: LANGS.js.starter, stdin: '' },
    { label: 'Exp 8: Web Card (HTML/CSS)', file: 'exp8_page.html', code: LANGS.html.starter, stdin: '' },
    { label: 'Exp 9: SQL Select (.sql)', file: 'exp9_query.sql', code: LANGS.sql.starter, stdin: '' }
  ];

  function extOf(name) {
    const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
    return m && LANGS[m[1]] ? m[1] : 'py';
  }

  function runJavaScriptInBrowser(code) {
    const logs = [];
    const fakeConsole = {
      log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
      error: (...args) => logs.push('ERROR: ' + args.join(' '))
    };
    const t0 = performance.now();
    try {
      const fn = new Function('console', `"use strict";\n${code}`);
      fn(fakeConsole);
      return { ok: true, stdout: logs.join('\n') || '(no output)', stderr: '', durationMs: Math.round(performance.now() - t0) };
    } catch (err) {
      return { ok: false, stdout: logs.join('\n'), stderr: `${err.name}: ${err.message}`, durationMs: Math.round(performance.now() - t0) };
    }
  }

  function mount(container) {
    const saved = CampusVLab.Store.getCodeFiles ? CampusVLab.Store.getCodeFiles() : {};
    let files = Object.keys(saved).length
      ? Object.assign({}, saved)
      : {
          'main.py': LANGS.py.starter,
          'Main.java': LANGS.java.starter,
          'hello.c': LANGS.c.starter,
          'hello.cpp': LANGS.cpp.starter,
          'script.js': LANGS.js.starter,
          'index.html': LANGS.html.starter,
          'query.sql': LANGS.sql.starter
        };
    let activeFile = Object.keys(files)[0];
    let stdinText = '5';
    let lastOutput = null;
    let compilers = { python: true, java: true, c: false, cpp: false, javascript: true, html: true, sql: true };

    CampusVLab.API.getCompilers().then(r => {
      if (r && r.compilers) {
        compilers = r.compilers;
        const badge = container.querySelector('#ide-compiler-badge');
        if (badge) badge.textContent = compilerBadgeText(extOf(activeFile));
      }
    }).catch(() => {});

    function compilerBadgeText(ext) {
      const lang = LANGS[ext] || LANGS.py;
      if (ext === 'html') return 'Live Preview Ready';
      if (ext === 'js' || ext === 'sql') return 'Browser Engine Ready';
      return compilers[lang.id] ? `${lang.label} Ready` : `${lang.label} · Compiler Not Installed`;
    }

    function persistFiles() {
      if (CampusVLab.Store.saveCodeFiles) CampusVLab.Store.saveCodeFiles(files);
    }

    function downloadFile(name, content) {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function render() {
      const ext = extOf(activeFile);
      const isHtml = ext === 'html';
      const fileNames = Object.keys(files);

      container.innerHTML = `
        <div class="control-bar">
          <div class="control-group">
            <label>Basic Experiments</label>
            <select id="ide-exp" class="select" style="width:230px;">
              <option value="">-- Load an experiment --</option>
              ${EXPERIMENTS.map((ex, i) => `<option value="${i}">${esc(ex.label)}</option>`).join('')}
            </select>
          </div>
          <span id="ide-compiler-badge" class="badge badge-blue">${esc(compilerBadgeText(ext))}</span>
          <div class="flex gap-2" style="margin-left:auto;flex-wrap:wrap;">
            <button id="ide-download" class="btn btn-secondary btn-sm">${CampusVLab.Icons.get('download', 14)} Download</button>
            <button id="ide-save" class="btn btn-secondary btn-sm">Save</button>
            <button id="ide-run" class="btn btn-primary btn-sm">${CampusVLab.Icons.get('play', 14)} Run Code</button>
          </div>
        </div>

        <div class="ide-shell">
          <aside class="ide-files">
            <div class="flex-between mb-2">
              <strong class="text-sm">Files</strong>
              <button id="ide-new-file" class="btn btn-primary btn-sm" style="padding:3px 8px;font-size:11.5px;">+ New</button>
            </div>
            ${fileNames.map(fn => `
              <button type="button" class="ide-file-item ${fn === activeFile ? 'active' : ''}" data-open-file="${esc(fn)}">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(fn)}</span>
                ${fileNames.length > 1 ? `<span data-del-file="${esc(fn)}" title="Delete file" style="opacity:0.75;">×</span>` : ''}
              </button>
            `).join('')}
            <div class="text-sm text-muted" style="margin-top:auto;font-size:11px;line-height:1.4;">
              Extensions:<br><code>.py</code> <code>.java</code> <code>.c</code> <code>.cpp</code> <code>.js</code> <code>.html</code> <code>.sql</code>
            </div>
          </aside>

          <div class="ide-main">
            <div class="ide-toolbar">
              <span class="mono font-bold text-sm">${esc(activeFile)}</span>
              <span class="badge badge-slate">${esc((LANGS[ext] || LANGS.py).label)}</span>
              <select id="ide-ext-switch" class="select" style="width:165px;padding:4px 8px;margin-left:auto;">
                ${Object.keys(LANGS).map(k => `<option value="${k}" ${ext === k ? 'selected' : ''}>Switch to ${LANGS[k].label}</option>`).join('')}
              </select>
            </div>

            <div class="ide-split">
              <div class="ide-editor-pane">
                <textarea id="ide-code" class="ide-textarea" spellcheck="false">${esc(files[activeFile] || '')}</textarea>
                ${!isHtml && ext !== 'js' && ext !== 'sql' ? `
                  <div class="ide-stdin">
                    <label class="field-label" style="margin:0 0 3px;">Program Input (stdin)</label>
                    <input id="ide-stdin" class="input mono" style="padding:5px 8px;" value="${esc(stdinText)}" placeholder="Optional input passed to scanf / input() / Scanner" />
                  </div>
                ` : ''}
              </div>

              <div class="ide-output-pane">
                <div class="flex-between" style="padding:8px 12px;border-bottom:1px solid var(--border);">
                  <strong class="text-sm">${isHtml ? 'Live HTML Preview' : 'Output Console'}</strong>
                  ${lastOutput && lastOutput.durationMs !== undefined ? `<span class="text-sm text-muted mono">${lastOutput.durationMs} ms</span>` : ''}
                </div>
                ${isHtml
                  ? `<iframe id="ide-preview" class="ide-preview-frame" sandbox="allow-scripts"></iframe>`
                  : `<div class="console-output" style="border:none;border-radius:0;flex:1;max-height:none;">${
                      lastOutput
                        ? (lastOutput.stdout ? esc(lastOutput.stdout) : '') +
                          (lastOutput.stderr ? `${lastOutput.stdout ? '\n' : ''}<span class="console-err">${esc(lastOutput.stderr)}</span>` : '') ||
                          '<span class="text-muted">(program finished with no output)</span>'
                        : '<span class="text-muted">Click "Run Code" to execute your program...</span>'
                    }</div>`
                }
              </div>
            </div>
          </div>
        </div>
      `;

      const codeEl = container.querySelector('#ide-code');
      const previewEl = container.querySelector('#ide-preview');
      if (previewEl) previewEl.srcdoc = files[activeFile] || '';

      codeEl.oninput = () => {
        files[activeFile] = codeEl.value;
      };
      codeEl.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          const s = codeEl.selectionStart;
          const end = codeEl.selectionEnd;
          codeEl.value = codeEl.value.slice(0, s) + '    ' + codeEl.value.slice(end);
          codeEl.selectionStart = codeEl.selectionEnd = s + 4;
          files[activeFile] = codeEl.value;
        }
      });

      const stdinEl = container.querySelector('#ide-stdin');
      if (stdinEl) stdinEl.oninput = () => { stdinText = stdinEl.value; };

      container.querySelectorAll('[data-open-file]').forEach(btn => {
        btn.onclick = (e) => {
          if (e.target.dataset && e.target.dataset.delFile) {
            e.stopPropagation();
            const delName = e.target.dataset.delFile;
            delete files[delName];
            if (activeFile === delName) activeFile = Object.keys(files)[0];
            persistFiles();
            lastOutput = null;
            render();
            return;
          }
          files[activeFile] = codeEl.value;
          activeFile = btn.dataset.openFile;
          lastOutput = null;
          render();
        };
      });

      container.querySelector('#ide-new-file').onclick = () => {
        CampusVLab.UI.openModal({
          title: 'Create New Program File',
          bodyHtml: `
            <label class="field-label">Filename with extension (e.g. <code>sum.py</code>, <code>sort.c</code>, <code>Main.java</code>, <code>page.html</code>)</label>
            <input id="new-fn" class="input mono" placeholder="my_program.py" value="my_program.py" />
          `,
          footerHtml: `<button class="btn btn-secondary" onclick="CampusVLab.UI.closeModal()">Cancel</button><button class="btn btn-primary" id="new-fn-create">Create File</button>`
        });
        document.getElementById('new-fn-create').onclick = () => {
          let fn = document.getElementById('new-fn').value.trim().replace(/[^A-Za-z0-9._-]/g, '_');
          if (!fn) return CampusVLab.UI.toast('Enter a valid filename.', 'warning');
          if (!fn.includes('.')) fn += '.py';
          const newExt = extOf(fn);
          if (!files[fn]) files[fn] = (LANGS[newExt] || LANGS.py).starter;
          activeFile = fn;
          persistFiles();
          CampusVLab.UI.closeModal();
          lastOutput = null;
          render();
        };
      };

      container.querySelector('#ide-ext-switch').onchange = (e) => {
        const targetExt = e.target.value;
        const targetName = targetExt === 'java' ? 'Main.java' : `main.${targetExt}`;
        if (!files[targetName]) files[targetName] = LANGS[targetExt].starter;
        activeFile = targetName;
        stdinText = LANGS[targetExt].defaultStdin || '';
        lastOutput = null;
        render();
      };

      container.querySelector('#ide-exp').onchange = (e) => {
        if (e.target.value === '') return;
        const ex = EXPERIMENTS[Number(e.target.value)];
        files[ex.file] = ex.code;
        activeFile = ex.file;
        stdinText = ex.stdin || '';
        lastOutput = null;
        persistFiles();
        render();
      };

      container.querySelector('#ide-save').onclick = () => {
        files[activeFile] = codeEl.value;
        persistFiles();
        CampusVLab.UI.toast(`Saved ${activeFile}`, 'success');
      };

      container.querySelector('#ide-download').onclick = () => {
        files[activeFile] = codeEl.value;
        downloadFile(activeFile, files[activeFile]);
      };

      container.querySelector('#ide-run').onclick = async () => {
        files[activeFile] = codeEl.value;
        persistFiles();
        const curExt = extOf(activeFile);

        if (curExt === 'html') {
          if (previewEl) previewEl.srcdoc = files[activeFile];
          CampusVLab.Store.addObservation('coding', { cols: [activeFile, 'HTML Preview', 'RENDERED', 'Live'] });
          CampusVLab.UI.toast('HTML preview updated!', 'success');
          if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
          return;
        }

        if (curExt === 'js') {
          lastOutput = runJavaScriptInBrowser(files[activeFile]);
        } else if (curExt === 'sql') {
          try {
            const db = CampusVLab.SQLEngine.createSeedDB();
            const res = CampusVLab.SQLEngine.executeSQL(db, files[activeFile]);
            const header = res.columns.join(' | ');
            const lines = res.rows.map(r => res.columns.map(c => r[c]).join(' | '));
            lastOutput = { ok: true, stdout: [header, '-'.repeat(header.length), ...lines].join('\n'), stderr: '', durationMs: 1 };
          } catch (err) {
            lastOutput = { ok: false, stdout: '', stderr: err.message, durationMs: 1 };
          }
        } else {
          const btn = container.querySelector('#ide-run');
          btn.disabled = true;
          btn.textContent = 'Running...';
          try {
            lastOutput = await CampusVLab.API.runCode({
              language: LANGS[curExt].id,
              filename: activeFile,
              code: files[activeFile],
              stdin: stdinText
            });
          } catch (err) {
            lastOutput = { ok: false, stdout: '', stderr: err.message, durationMs: 0 };
          }
        }

        CampusVLab.Store.addObservation('coding', {
          cols: [activeFile, LANGS[curExt].label, lastOutput.ok ? 'OK' : 'ERROR', `${lastOutput.durationMs || 0} ms`]
        });
        CampusVLab.Store.toggleTask('coding', 'code-1', true);
        if (window.CampusVLab.LabShell) CampusVLab.LabShell.refreshBadges();
        render();
      };
    }

    render();
  }

  CampusVLab.Registry.registerLabEngine('coding', { mount });
})();
