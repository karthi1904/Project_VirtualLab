/* ============================================================================
   CampusVLab — Shared UI Utilities (Escape, Toast, Modal, Print, CSV)
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.UI = (function () {
  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type || 'info'}`;
    const iconName = type === 'success' ? 'check' : type === 'error' ? 'close' : 'zap';
    el.innerHTML = `${CampusVLab.Icons.get(iconName, 16)}<span>${esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function openModal({ title, bodyHtml, footerHtml, maxWidth }) {
    const root = document.getElementById('modal-root');
    const card = document.getElementById('modal-card');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    card.style.maxWidth = maxWidth || '560px';
    root.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-root').classList.add('hidden');
  }

  function downloadCSV(filename, headers, rows) {
    const escapeCell = (val) => {
      const s = String(val === null || val === undefined ? '' : val);
      if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    };
    const lines = [
      headers.map(escapeCell).join(','),
      ...rows.map(r => r.map(escapeCell).join(','))
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${filename}`, 'success');
  }

  function printHtml(html) {
    const root = document.getElementById('print-root');
    root.innerHTML = html;
    window.print();
  }

  function initials(name) {
    return (name || 'ST')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(p => p[0] ? p[0].toUpperCase() : '')
      .join('') || 'ST';
  }

  function setBreadcrumb(parts) {
    const el = document.getElementById('breadcrumb');
    if (!el) return;
    el.innerHTML = parts
      .map((p, i) => {
        const cls = i === parts.length - 1 ? 'crumb-current' : 'crumb-root';
        return `<span class="${cls}">${esc(p)}</span>`;
      })
      .join('<span class="crumb-sep">/</span>');
  }

  function openProfileModal(onSaved) {
    const profile = CampusVLab.Store.get().profile;
    const classes = ['BSc CS I', 'BSc CS II', 'BSc CS III', 'MSc CS I', 'MSc CS II'];
    openModal({
      title: 'Profile Details',
      bodyHtml: `
        <div class="grid grid-2">
          <div>
            <label class="field-label">Full Name</label>
            <input id="prof-name" class="input" value="${esc(profile.name)}" />
          </div>
          <div>
            <label class="field-label">Roll / Staff ID</label>
            <input id="prof-roll" class="input mono" value="${esc(profile.rollNo)}" />
          </div>
          <div>
            <label class="field-label">Department / Class</label>
            <select id="prof-dept" class="select">
              ${classes.map(c => `<option value="${c}" ${profile.department === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label">Semester</label>
            <input id="prof-sem" class="input" value="${esc(profile.semester)}" />
          </div>
        </div>
        <div class="mt-3">
          <label class="field-label">Guide / Staff Name</label>
          <input id="prof-guide" class="input" value="${esc(profile.guideName)}" />
        </div>
        <div class="mt-3">
          <label class="field-label">Institution Name (for Lab Record PDF)</label>
          <input id="prof-inst" class="input" value="${esc(profile.institution)}" />
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary" onclick="CampusVLab.UI.closeModal()">Cancel</button>
        <button class="btn btn-primary" id="save-prof-btn">Save Profile</button>
      `
    });

    document.getElementById('save-prof-btn').onclick = async () => {
      const patch = {
        name: document.getElementById('prof-name').value.trim() || 'Student',
        rollNo: (document.getElementById('prof-roll').value.trim() || 'CS000').toUpperCase(),
        department: document.getElementById('prof-dept').value,
        semester: document.getElementById('prof-sem').value.trim() || 'Semester 1',
        guideName: document.getElementById('prof-guide').value.trim() || 'Staff / Lab Guide',
        institution: document.getElementById('prof-inst').value.trim() || 'Department of Computer Science'
      };
      const btn = document.getElementById('save-prof-btn');
      btn.disabled = true;
      try {
        if (window.CampusVLab.API && CampusVLab.Store.get().profile.id) {
          const res = await CampusVLab.API.updateProfile(patch);
          CampusVLab.Store.updateProfile(res.user);
        } else {
          CampusVLab.Store.updateProfile(patch);
        }
        closeModal();
        toast('Profile saved to database', 'success');
        if (onSaved) onSaved();
      } catch (err) {
        btn.disabled = false;
        toast(err.message || 'Could not update profile', 'error');
      }
    };
  }

  return { esc, toast, openModal, closeModal, downloadCSV, printHtml, initials, setBreadcrumb, openProfileModal };
})();
