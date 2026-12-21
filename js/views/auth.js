/* ============================================================================
   CampusVLab — Full-Stack Register & Login Gate View
   Users register into SQLite (data/campusvlab.db) and log in to enter the lab
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.AuthView = (function () {
  const esc = (s) => CampusVLab.UI.esc(s);

  function render(container, opts) {
    const options = opts || {};
    let mode = options.mode || 'login'; // 'login' | 'register'
    let dbInfo = { connected: false, users: 0, text: 'Checking SQLite database...' };
    const isFileProtocol = window.location.protocol === 'file:';

    function draw(errorMsg, infoMsg, formValues) {
      const fv = formValues || {};
      container.innerHTML = `
        <div class="auth-page">
          <div class="auth-shell">
            <!-- Left Info / Brand Panel -->
            <section class="auth-brand-panel">
              <div class="auth-brand-top">
                <div class="brand-logo" aria-hidden="true">
                  <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
                    <path d="M12 4h8M13 4v7.5l-6.2 11A3 3 0 0 0 9.4 27h13.2a3 3 0 0 0 2.6-4.5L19 11.5V4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M9.5 19.5h13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    <circle cx="13.5" cy="23" r="1.4" fill="currentColor"/>
                    <circle cx="18.5" cy="22" r="1" fill="currentColor"/>
                  </svg>
                </div>
                <div>
                  <div class="auth-brand-title">CampusVLab</div>
                  <div class="auth-brand-sub">Full-Stack Virtual CS Laboratory</div>
                </div>
              </div>

              <h1 class="auth-hero-heading">Learn, Simulate &amp; Save Your Lab Records</h1>
              <p class="auth-hero-text">
                Register once to create your personal student or faculty account in our SQLite database.
                Every time you log in, your completed tasks, observations, viva scores, and lab records load automatically.
              </p>

              <div class="auth-feature-list">
                <div class="auth-feature-item">
                  <span class="auth-feature-icon">${CampusVLab.Icons.get('database', 17)}</span>
                  <div>
                    <strong>Real Database Storage</strong>
                    <span>Accounts, hashed passwords, sessions &amp; progress saved in SQLite.</span>
                  </div>
                </div>
                <div class="auth-feature-item">
                  <span class="auth-feature-icon">${CampusVLab.Icons.get('shield', 17)}</span>
                  <div>
                    <strong>Verified Login Access</strong>
                    <span>Checks if your email or roll number exists before entering the lab.</span>
                  </div>
                </div>
                <div class="auth-feature-item">
                  <span class="auth-feature-icon">${CampusVLab.Icons.get('flask', 17)}</span>
                  <div>
                    <strong>6 Interactive CS Labs</strong>
                    <span>DSA, DBMS SQL, OS Scheduling, Networks, Digital Logic &amp; Coding.</span>
                  </div>
                </div>
              </div>

              <div class="auth-db-badge ${dbInfo.connected ? 'ok' : 'warn'}" id="auth-db-status">
                <span class="status-dot"></span>
                <span>${esc(dbInfo.text)}</span>
              </div>
            </section>

            <!-- Right Form Panel -->
            <section class="auth-form-panel">
              <div class="auth-mode-switch" role="tablist" aria-label="Authentication mode">
                <button type="button" class="auth-mode-btn ${mode === 'login' ? 'active' : ''}" data-mode="login" role="tab">Login</button>
                <button type="button" class="auth-mode-btn ${mode === 'register' ? 'active' : ''}" data-mode="register" role="tab">Register</button>
              </div>

              <div class="auth-form-header">
                <h2>${mode === 'login' ? 'Sign in to Virtual Lab' : 'Create Your Account'}</h2>
                <p>${mode === 'login'
                  ? 'Enter your registered email or roll number and password.'
                  : 'Fill in your details below to register in the database.'}</p>
              </div>

              ${isFileProtocol ? `
                <div class="auth-alert auth-alert-error">
                  <strong>Server Required:</strong> You opened <code>index.html</code> directly as a file.
                  Double-click <strong>start_lab.bat</strong> or run <code>python server.py</code>, then open
                  <strong>http://127.0.0.1:8000</strong>.
                </div>
              ` : ''}

              ${errorMsg ? `<div class="auth-alert auth-alert-error" role="alert">${esc(errorMsg)}</div>` : ''}
              ${infoMsg ? `<div class="auth-alert auth-alert-info">${esc(infoMsg)}</div>` : ''}

              ${mode === 'login' ? `
                <form id="login-form" class="auth-form" novalidate>
                  <div class="auth-field">
                    <label class="field-label" for="login-id">Email or Register / Roll No.</label>
                    <input id="login-id" name="identifier" type="text" class="input" autocomplete="username"
                      placeholder="e.g. aarav@college.edu or CS22B1042" value="${esc(fv.identifier || '')}" required />
                  </div>
                  <div class="auth-field">
                    <label class="field-label" for="login-password">Password</label>
                    <div class="auth-pw-wrap">
                      <input id="login-password" name="password" type="password" class="input" autocomplete="current-password"
                        placeholder="Enter your password" required />
                      <button type="button" class="auth-pw-toggle" data-toggle-pw="login-password">Show</button>
                    </div>
                  </div>
                  <button type="submit" class="btn btn-primary btn-lg auth-submit-btn" id="login-submit-btn">
                    ${CampusVLab.Icons.get('arrowRight', 16)} Login &amp; Enter Virtual Lab
                  </button>
                  <p class="auth-switch-hint">
                    New student or faculty?
                    <button type="button" class="auth-link-btn" data-mode="register">Register an account first</button>
                  </p>
                </form>
              ` : `
                <form id="register-form" class="auth-form" novalidate>
                  <div class="auth-row-2">
                    <div class="auth-field">
                      <label class="field-label" for="reg-name">Full Name</label>
                      <input id="reg-name" name="name" type="text" class="input" autocomplete="name"
                        placeholder="e.g. Aarav Sharma" value="${esc(fv.name || '')}" required />
                    </div>
                    <div class="auth-field">
                      <label class="field-label" for="reg-roll">Register / Roll No.</label>
                      <input id="reg-roll" name="rollNo" type="text" class="input mono"
                        placeholder="e.g. CS22B1042" value="${esc(fv.rollNo || '')}" required />
                    </div>
                  </div>
                  <div class="auth-field">
                    <label class="field-label" for="reg-email">College Email Address</label>
                    <input id="reg-email" name="email" type="email" class="input" autocomplete="email"
                      placeholder="e.g. aarav@college.edu" value="${esc(fv.email || '')}" required />
                  </div>
                  <div class="auth-row-2">
                    <div class="auth-field">
                      <label class="field-label" for="reg-dept">Department</label>
                      <select id="reg-dept" name="department" class="select">
                        <option value="Computer Science & Engineering" ${(fv.department || '') === 'Computer Science & Engineering' ? 'selected' : ''}>CSE</option>
                        <option value="Information Technology" ${fv.department === 'Information Technology' ? 'selected' : ''}>IT</option>
                        <option value="Electronics & Communication" ${fv.department === 'Electronics & Communication' ? 'selected' : ''}>ECE</option>
                        <option value="Artificial Intelligence & DS" ${fv.department === 'Artificial Intelligence & DS' ? 'selected' : ''}>AI &amp; DS</option>
                      </select>
                    </div>
                    <div class="auth-field">
                      <label class="field-label" for="reg-sem">Semester</label>
                      <select id="reg-sem" name="semester" class="select">
                        ${[1,2,3,4,5,6,7,8].map(n => {
                          const v = `Semester ${n}`;
                          const sel = (fv.semester || 'Semester 5') === v ? 'selected' : '';
                          return `<option value="${v}" ${sel}>${v}</option>`;
                        }).join('')}
                      </select>
                    </div>
                  </div>
                  <div class="auth-field">
                    <label class="field-label" for="reg-role">Account Role</label>
                    <select id="reg-role" name="role" class="select">
                      <option value="student" ${(fv.role || 'student') === 'student' ? 'selected' : ''}>Student</option>
                      <option value="faculty" ${fv.role === 'faculty' ? 'selected' : ''}>Faculty / Lab Guide</option>
                    </select>
                  </div>
                  <div class="auth-row-2">
                    <div class="auth-field">
                      <label class="field-label" for="reg-password">Password</label>
                      <div class="auth-pw-wrap">
                        <input id="reg-password" name="password" type="password" class="input" autocomplete="new-password"
                          placeholder="Min 6 characters" required />
                        <button type="button" class="auth-pw-toggle" data-toggle-pw="reg-password">Show</button>
                      </div>
                    </div>
                    <div class="auth-field">
                      <label class="field-label" for="reg-confirm">Confirm Password</label>
                      <input id="reg-confirm" name="confirmPassword" type="password" class="input" autocomplete="new-password"
                        placeholder="Re-enter password" required />
                    </div>
                  </div>
                  <button type="submit" class="btn btn-primary btn-lg auth-submit-btn" id="register-submit-btn">
                    ${CampusVLab.Icons.get('check', 16)} Register &amp; Enter Virtual Lab
                  </button>
                  <p class="auth-switch-hint">
                    Already registered?
                    <button type="button" class="auth-link-btn" data-mode="login">Sign in here</button>
                  </p>
                </form>
              `}
            </section>
          </div>
        </div>
      `;

      // Mode switchers
      container.querySelectorAll('[data-mode]').forEach(btn => {
        btn.onclick = () => {
          mode = btn.dataset.mode;
          draw('', '', {});
        };
      });

      // Password show/hide toggles
      container.querySelectorAll('[data-toggle-pw]').forEach(btn => {
        btn.onclick = () => {
          const inp = container.querySelector('#' + btn.dataset.togglePw);
          if (!inp) return;
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          btn.textContent = show ? 'Hide' : 'Show';
        };
      });

      // Login form submit
      const loginForm = container.querySelector('#login-form');
      if (loginForm) {
        loginForm.onsubmit = async (e) => {
          e.preventDefault();
          const identifier = loginForm.identifier.value.trim();
          const password = loginForm.password.value;
          if (!identifier || !password) {
            return draw('Please enter both your Email / Roll No. and Password.', '', { identifier });
          }
          const btn = container.querySelector('#login-submit-btn');
          btn.disabled = true;
          btn.textContent = 'Checking database...';
          try {
            const res = await CampusVLab.API.login(identifier, password);
            if (options.onAuthenticated) options.onAuthenticated(res.user, res.labState, res.message);
          } catch (err) {
            draw(err.message, '', { identifier });
          }
        };
      }

      // Register form submit
      const regForm = container.querySelector('#register-form');
      if (regForm) {
        regForm.onsubmit = async (e) => {
          e.preventDefault();
          const payload = {
            name: regForm.name.value.trim(),
            rollNo: regForm.rollNo.value.trim().toUpperCase(),
            email: regForm.email.value.trim().toLowerCase(),
            department: regForm.department.value,
            semester: regForm.semester.value,
            role: regForm.role.value,
            password: regForm.password.value,
            confirmPassword: regForm.confirmPassword.value
          };
          if (!payload.name || !payload.rollNo || !payload.email || !payload.password) {
            return draw('Please fill out all required fields.', '', payload);
          }
          if (payload.password.length < 6) {
            return draw('Password must be at least 6 characters long.', '', payload);
          }
          if (payload.password !== payload.confirmPassword) {
            return draw('Password and Confirm Password do not match.', '', payload);
          }
          const btn = container.querySelector('#register-submit-btn');
          btn.disabled = true;
          btn.textContent = 'Saving to database...';
          try {
            const res = await CampusVLab.API.register(payload);
            if (options.onAuthenticated) options.onAuthenticated(res.user, res.labState, res.message);
          } catch (err) {
            draw(err.message, '', payload);
          }
        };
      }
    }

    draw('', options.message || '', {});

    // Probe server health to display live SQLite DB user count
    if (!isFileProtocol) {
      CampusVLab.API.health()
        .then(h => {
          dbInfo = {
            connected: true,
            users: h.registeredUsers || 0,
            text: `SQLite DB Connected (${h.database}) · ${h.registeredUsers} registered user${h.registeredUsers === 1 ? '' : 's'}`
          };
          const el = container.querySelector('#auth-db-status');
          if (el) {
            el.className = 'auth-db-badge ok';
            el.innerHTML = `<span class="status-dot"></span><span>${esc(dbInfo.text)}</span>`;
          }
        })
        .catch(() => {
          dbInfo = {
            connected: false,
            users: 0,
            text: 'Server offline — run start_lab.bat or python server.py'
          };
          const el = container.querySelector('#auth-db-status');
          if (el) {
            el.className = 'auth-db-badge warn';
            el.innerHTML = `<span class="status-dot"></span><span>${esc(dbInfo.text)}</span>`;
          }
        });
    } else {
      dbInfo = { connected: false, users: 0, text: 'Run python server.py to connect SQLite database' };
      const el = container.querySelector('#auth-db-status');
      if (el) {
        el.className = 'auth-db-badge warn';
        el.innerHTML = `<span class="status-dot"></span><span>${esc(dbInfo.text)}</span>`;
      }
    }
  }

  return { render };
})();
