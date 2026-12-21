/* ============================================================================
   CampusVLab — Application Bootstrap, Router & Global Event Wiring
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.App = (function () {
  let currentRoute = 'dashboard';
  let shellWired = false;

  function hydrateIcons() {
    document.querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = CampusVLab.Icons.get(el.dataset.icon, 17);
    });
    document.getElementById('menu-toggle-btn').innerHTML = CampusVLab.Icons.get('menu', 20);
    document.getElementById('sidebar-close-btn').innerHTML = CampusVLab.Icons.get('close', 18);
    document.getElementById('modal-close-btn').innerHTML = CampusVLab.Icons.get('close', 18);
    document.getElementById('edit-profile-btn').innerHTML = CampusVLab.Icons.get('edit', 15);
    syncThemeIcon();
  }

  function syncThemeIcon() {
    const theme = CampusVLab.Store.get().theme;
    document.getElementById('theme-toggle-btn').innerHTML = CampusVLab.Icons.get(theme === 'dark' ? 'sun' : 'moon', 18);
  }

  function syncProfile() {
    const p = CampusVLab.Store.get().profile;
    document.getElementById('profile-avatar').textContent = CampusVLab.UI.initials(p.name);
    document.getElementById('profile-name').textContent = p.name;
    document.getElementById('profile-id').textContent = `${p.rollNo} · ${p.semester.replace('Semester ', 'Sem ')}`;
  }

  function renderSidebarLabs() {
    const container = document.getElementById('sidebar-lab-links');
    if (!container) return;
    const labs = CampusVLab.Registry.getLabsByDepartment('cs');
    container.innerHTML = labs.map(lab => {
      const route = `lab:${lab.id}`;
      const pct = CampusVLab.Store.getLabCompletionPercent(lab.id);
      const isDone = pct >= 80 || CampusVLab.Store.ensureLab(lab.id).submittedAt;
      return `
        <a href="#${route}" class="nav-item ${currentRoute === route ? 'active' : ''}" data-route="${route}">
          <span class="nav-icon">${CampusVLab.Icons.get(lab.icon, 17)}</span>
          <span class="nav-label">${CampusVLab.UI.esc(lab.shortTitle)}</span>
          ${isDone ? '<span class="nav-check" title="Completed"></span>' : `<span class="nav-badge">${pct}%</span>`}
        </a>
      `;
    }).join('');

    container.querySelectorAll('[data-route]').forEach(link => {
      link.onclick = (e) => {
        e.preventDefault();
        navigate(link.dataset.route);
      };
    });
  }

  function setSidebarOpen(open) {
    document.getElementById('sidebar').classList.toggle('open', open);
    document.getElementById('sidebar-backdrop').classList.toggle('open', open);
  }

  function syncRoleButtons() {
    const role = CampusVLab.Store.get().role;
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.role === role);
    });
  }

  function navigate(route) {
    currentRoute = route || 'dashboard';
    window.location.hash = currentRoute;
    setSidebarOpen(false);

    // Update active state on static nav items
    document.querySelectorAll('#sidebar-nav > .nav-section > .nav-item').forEach(a => {
      a.classList.toggle('active', a.dataset.route === currentRoute);
    });
    renderSidebarLabs();

    const main = document.getElementById('main-content');
    main.scrollTop = 0;
    window.scrollTo(0, 0);

    if (currentRoute === 'dashboard') {
      CampusVLab.DashboardView.render(main);
    } else if (currentRoute === 'departments') {
      CampusVLab.DepartmentsView.render(main);
    } else if (currentRoute === 'faculty') {
      CampusVLab.Store.setRole('faculty');
      syncRoleButtons();
      CampusVLab.FacultyView.render(main);
    } else if (currentRoute.startsWith('lab:')) {
      const labId = currentRoute.slice(4);
      CampusVLab.LabShell.render(main, labId);
    } else {
      CampusVLab.DashboardView.render(main);
    }
  }

  function showAuthScreen(mode, message) {
    document.getElementById('app').classList.add('hidden');
    const authEl = document.getElementById('auth-screen');
    authEl.classList.remove('hidden');
    CampusVLab.AuthView.render(authEl, {
      mode: mode || 'login',
      message: message || '',
      onAuthenticated: (user, labState, welcomeMsg) => {
        enterApp(user, labState, welcomeMsg);
      }
    });
  }

  function enterApp(user, labState, welcomeMsg) {
    CampusVLab.Store.hydrateFromServer(user, labState);
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');

    document.documentElement.setAttribute('data-theme', CampusVLab.Store.get().theme || 'light');
    hydrateIcons();
    syncProfile();
    syncRoleButtons();
    wireShellEvents();

    const hash = (window.location.hash || '').replace(/^#/, '');
    const defaultRoute = user.role === 'faculty' ? 'faculty' : 'dashboard';
    navigate(hash || defaultRoute);
    if (welcomeMsg) CampusVLab.UI.toast(welcomeMsg, 'success');
  }

  function wireShellEvents() {
    if (shellWired) return;
    shellWired = true;

    // Wire static nav links
    document.querySelectorAll('#sidebar-nav > .nav-section > .nav-item').forEach(link => {
      link.onclick = (e) => {
        e.preventDefault();
        navigate(link.dataset.route);
      };
    });

    // Role switcher
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.onclick = () => {
        const role = btn.dataset.role;
        CampusVLab.Store.setRole(role);
        syncRoleButtons();
        navigate(role === 'faculty' ? 'faculty' : 'dashboard');
      };
    });

    // Theme toggle
    document.getElementById('theme-toggle-btn').onclick = () => {
      const next = CampusVLab.Store.get().theme === 'dark' ? 'light' : 'dark';
      CampusVLab.Store.setTheme(next);
      syncThemeIcon();
    };

    // Mobile sidebar controls
    document.getElementById('menu-toggle-btn').onclick = () => setSidebarOpen(true);
    document.getElementById('sidebar-close-btn').onclick = () => setSidebarOpen(false);
    document.getElementById('sidebar-backdrop').onclick = () => setSidebarOpen(false);

    // Modal close controls
    document.getElementById('modal-close-btn').onclick = () => CampusVLab.UI.closeModal();
    document.getElementById('modal-root').onclick = (e) => {
      if (e.target.id === 'modal-root') CampusVLab.UI.closeModal();
    };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') CampusVLab.UI.closeModal();
    });

    // Profile modal
    document.getElementById('edit-profile-btn').onclick = () => {
      CampusVLab.UI.openProfileModal(() => {
        syncProfile();
        navigate(currentRoute);
      });
    };

    // Logout button
    document.getElementById('logout-btn').onclick = async () => {
      try {
        await CampusVLab.API.logout();
      } catch (e) {
        // Clear local view even if server already restarted
      }
      CampusVLab.Store.clearSession();
      window.location.hash = '';
      CampusVLab.UI.toast('Logged out successfully', 'info');
      showAuthScreen('login', 'You have logged out. Sign in again anytime to resume your saved lab progress.');
    };

    // Reset lab progress
    document.getElementById('reset-demo-btn').onclick = () => {
      CampusVLab.UI.openModal({
        title: 'Reset Your Lab Progress?',
        bodyHtml: `<p class="text-sm text-muted">This clears your saved tasks, observations, quiz scores, and notes from your database record while keeping your registered account intact.</p>`,
        footerHtml: `
          <button class="btn btn-secondary" onclick="CampusVLab.UI.closeModal()">Cancel</button>
          <button class="btn btn-danger" id="confirm-reset-btn">Reset Lab Progress</button>
        `
      });
      document.getElementById('confirm-reset-btn').onclick = () => {
        CampusVLab.Store.reset();
        document.documentElement.setAttribute('data-theme', 'light');
        syncThemeIcon();
        syncProfile();
        syncRoleButtons();
        CampusVLab.UI.closeModal();
        CampusVLab.UI.toast('Lab progress reset cleanly', 'success');
        navigate('dashboard');
      };
    };
  }

  async function init() {
    hydrateIcons();
    // Require authenticated session from SQLite backend before entering the lab
    if (window.location.protocol === 'file:') {
      showAuthScreen('login');
      return;
    }
    try {
      const res = await CampusVLab.API.me();
      enterApp(res.user, res.labState);
    } catch (err) {
      showAuthScreen('login');
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return { navigate, renderSidebarLabs, syncProfile, showAuthScreen };
})();
