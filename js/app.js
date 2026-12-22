/* ============================================================================
   CampusVLab — 3-Role App Bootstrap, Router & Global Search
   Roles: student | faculty (Staff/Faculty) | admin (Super Admin)
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.App = (function () {
  let currentRoute = 'dashboard';
  let currentUser = null;
  let shellWired = false;

  const SHORT_NAV = {
    dsa: 'DSA',
    dbms: 'DBMS / SQL',
    os: 'OS',
    networks: 'NETWORKS',
    digital: 'DIGITAL LOGIC',
    coding: 'PROGRAMMING'
  };

  const ROLE_LABEL = {
    student: 'Student',
    faculty: 'Staff',
    admin: 'Super Admin'
  };

  function getRole() {
    return (currentUser && currentUser.role) || 'student';
  }

  function hydrateIcons() {
    document.querySelectorAll('[data-icon]').forEach(el => {
      el.innerHTML = CampusVLab.Icons.get(el.dataset.icon, 16);
    });
    document.getElementById('menu-toggle-btn').innerHTML = CampusVLab.Icons.get('menu', 20);
    document.getElementById('sidebar-close-btn').innerHTML = CampusVLab.Icons.get('close', 18);
    document.getElementById('modal-close-btn').innerHTML = CampusVLab.Icons.get('close', 18);
    syncThemeIcon();
  }

  function syncThemeIcon() {
    const theme = CampusVLab.Store.get().theme;
    document.getElementById('theme-toggle-btn').innerHTML = CampusVLab.Icons.get(theme === 'dark' ? 'sun' : 'moon', 18);
  }

  function syncProfile() {
    const p = CampusVLab.Store.get().profile;
    document.getElementById('profile-avatar').textContent = CampusVLab.UI.initials(p.name);
    document.getElementById('profile-name').textContent = (p.name || 'User').split(/\s+/)[0];
    const chip = document.getElementById('profile-role-chip');
    if (chip) {
      const r = getRole();
      chip.className = `role-chip ${r} hide-sm`;
      chip.textContent = ROLE_LABEL[r] || 'Student';
    }
  }

  function syncRoleNav() {
    const r = getRole();
    const showStaff = r === 'faculty' || r === 'admin';
    const showAdmin = r === 'admin';

    ['nav-faculty-link', 'side-faculty-link'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', !showStaff);
    });
    ['nav-admin-link', 'side-admin-link'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', !showAdmin);
    });
  }

  function renderSubnav() {
    const container = document.getElementById('subnav-labs');
    if (!container) return;
    const labs = CampusVLab.Registry.getLabsByDepartment('cs');
    container.innerHTML = labs.map(lab => {
      const route = `lab:${lab.id}`;
      const label = SHORT_NAV[lab.id] || lab.shortTitle;
      return `<a href="#${route}" class="subnav-link ${currentRoute === route ? 'active' : ''}" data-route="${route}">${CampusVLab.UI.esc(label)}</a>`;
    }).join('');
    container.querySelectorAll('[data-route]').forEach(link => {
      link.onclick = (e) => { e.preventDefault(); navigate(link.dataset.route); };
    });
  }

  function renderSidebarLabs() {
    renderSubnav();
    const container = document.getElementById('sidebar-lab-links');
    if (!container) return;
    const labs = CampusVLab.Registry.getLabsByDepartment('cs');
    container.innerHTML = labs.map(lab => {
      const route = `lab:${lab.id}`;
      const pct = CampusVLab.Store.getLabCompletionPercent(lab.id);
      return `
        <a href="#${route}" class="side-link ${currentRoute === route ? 'active' : ''}" data-route="${route}">
          <span>${CampusVLab.UI.esc(lab.shortTitle)}</span>
          <span class="side-pct">${pct}%</span>
        </a>
      `;
    }).join('');
    container.querySelectorAll('[data-route]').forEach(link => {
      link.onclick = (e) => { e.preventDefault(); navigate(link.dataset.route); };
    });
  }

  function setSidebarOpen(open) {
    document.getElementById('sidebar').classList.toggle('open', open);
    document.getElementById('sidebar-backdrop').classList.toggle('open', open);
  }

  function navigate(route) {
    let target = route || 'dashboard';
    const r = getRole();

    // Enforce strict role-based UI access
    if (target === 'admin' && r !== 'admin') {
      CampusVLab.UI.toast('Super Admin access required.', 'error');
      target = r === 'faculty' ? 'faculty' : 'dashboard';
    }
    if (target === 'faculty' && r !== 'faculty' && r !== 'admin') {
      CampusVLab.UI.toast('Staff / Faculty access required.', 'error');
      target = 'dashboard';
    }

    currentRoute = target;
    window.location.hash = currentRoute;
    setSidebarOpen(false);

    const isHome = currentRoute === 'dashboard';
    document.getElementById('workspace').classList.toggle('no-sidebar', isHome);

    document.querySelectorAll('.topnav-link').forEach(a => {
      const isLabGroup = a.dataset.route === 'lab:dsa' && currentRoute.startsWith('lab:');
      a.classList.toggle('active', a.dataset.route === currentRoute || isLabGroup);
    });
    document.querySelectorAll('.sidebar-extra .side-link[data-route]').forEach(a => {
      a.classList.toggle('active', a.dataset.route === currentRoute);
    });

    renderSidebarLabs();

    const main = document.getElementById('main-content');
    window.scrollTo(0, 0);

    if (currentRoute === 'dashboard') {
      CampusVLab.DashboardView.render(main);
    } else if (currentRoute === 'departments') {
      CampusVLab.DepartmentsView.render(main);
    } else if (currentRoute === 'faculty') {
      CampusVLab.FacultyView.render(main);
    } else if (currentRoute === 'admin') {
      CampusVLab.AdminView.render(main);
    } else if (currentRoute.startsWith('lab:')) {
      CampusVLab.LabShell.render(main, currentRoute.slice(4));
    } else {
      CampusVLab.DashboardView.render(main);
    }
  }

  function wireGlobalSearch() {
    const input = document.getElementById('global-search');
    const dropdown = document.getElementById('search-results');
    if (!input || !dropdown) return;
    function updateDropdown() {
      const q = input.value.trim().toLowerCase();
      if (!q) { dropdown.classList.add('hidden'); return; }
      const labs = CampusVLab.Registry.getLabsByDepartment('cs').filter(l =>
        l.title.toLowerCase().includes(q) ||
        l.shortTitle.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
      );
      if (!labs.length) {
        dropdown.innerHTML = `<div class="search-item"><span style="font-family:inherit;">No labs found</span></div>`;
      } else {
        dropdown.innerHTML = labs.map(l => `
          <div class="search-item" data-jump="lab:${l.id}">
            <strong>${CampusVLab.UI.esc(l.shortTitle)}</strong>
            <span>${CampusVLab.UI.esc(l.code)}</span>
          </div>
        `).join('');
        dropdown.querySelectorAll('[data-jump]').forEach(el => {
          el.onclick = () => { input.value = ''; dropdown.classList.add('hidden'); navigate(el.dataset.jump); };
        });
      }
      dropdown.classList.remove('hidden');
    }
    input.addEventListener('input', updateDropdown);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const first = dropdown.querySelector('[data-jump]'); if (first) first.click(); }
      else if (e.key === 'Escape') dropdown.classList.add('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.global-search-wrap')) dropdown.classList.add('hidden');
    });
  }

  function showAuthScreen(mode, message) {
    currentUser = null;
    document.getElementById('app').classList.add('hidden');
    const authEl = document.getElementById('auth-screen');
    authEl.classList.remove('hidden');
    CampusVLab.AuthView.render(authEl, {
      mode: mode || 'login',
      message: message || '',
      onAuthenticated: (user, labState, welcomeMsg) => enterApp(user, labState, welcomeMsg)
    });
  }

  function enterApp(user, labState, welcomeMsg) {
    currentUser = user;
    CampusVLab.Store.hydrateFromServer(user, labState);
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');

    document.documentElement.setAttribute('data-theme', CampusVLab.Store.get().theme || 'light');
    hydrateIcons();
    syncProfile();
    syncRoleNav();
    wireShellEvents();

    const defaultRoute = user.role === 'admin' ? 'admin' : user.role === 'faculty' ? 'faculty' : 'dashboard';
    const hash = (window.location.hash || '').replace(/^#/, '');
    navigate(hash || defaultRoute);
    if (welcomeMsg) CampusVLab.UI.toast(welcomeMsg, 'success');
  }

  function wireShellEvents() {
    if (shellWired) return;
    shellWired = true;

    document.querySelectorAll('[data-route]').forEach(link => {
      link.onclick = (e) => { e.preventDefault(); navigate(link.dataset.route); };
    });

    wireGlobalSearch();

    document.getElementById('theme-toggle-btn').onclick = () => {
      const next = CampusVLab.Store.get().theme === 'dark' ? 'light' : 'dark';
      CampusVLab.Store.setTheme(next);
      syncThemeIcon();
    };
    document.getElementById('menu-toggle-btn').onclick = () => setSidebarOpen(true);
    document.getElementById('sidebar-close-btn').onclick = () => setSidebarOpen(false);
    document.getElementById('sidebar-backdrop').onclick = () => setSidebarOpen(false);
    document.getElementById('modal-close-btn').onclick = () => CampusVLab.UI.closeModal();
    document.getElementById('modal-root').onclick = (e) => { if (e.target.id === 'modal-root') CampusVLab.UI.closeModal(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') CampusVLab.UI.closeModal(); });

    document.getElementById('edit-profile-btn').onclick = () => {
      CampusVLab.UI.openProfileModal(() => { syncProfile(); navigate(currentRoute); });
    };
    document.getElementById('logout-btn').onclick = async () => {
      try { await CampusVLab.API.logout(); } catch (e) {}
      CampusVLab.Store.clearSession();
      window.location.hash = '';
      showAuthScreen('login', 'Logged out successfully.');
    };
    document.getElementById('reset-demo-btn').onclick = () => {
      CampusVLab.UI.openModal({
        title: 'Reset Lab Progress?',
        bodyHtml: `<p class="text-sm text-muted">Clears your saved tasks, observations, and quiz scores. Your account stays active.</p>`,
        footerHtml: `<button class="btn btn-secondary" onclick="CampusVLab.UI.closeModal()">Cancel</button><button class="btn btn-danger" id="confirm-reset-btn">Reset</button>`
      });
      document.getElementById('confirm-reset-btn').onclick = () => {
        CampusVLab.Store.reset();
        syncThemeIcon(); syncProfile();
        CampusVLab.UI.closeModal();
        CampusVLab.UI.toast('Progress reset', 'success');
        navigate('dashboard');
      };
    };
  }

  async function init() {
    hydrateIcons();
    if (window.location.protocol === 'file:') { showAuthScreen('login'); return; }
    try {
      const res = await CampusVLab.API.me();
      enterApp(res.user, res.labState);
    } catch (err) {
      showAuthScreen('login');
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return { navigate, renderSidebarLabs, syncProfile, getRole, showAuthScreen };
})();
