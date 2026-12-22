/* ============================================================================
   CampusVLab — Backend API Client (3-Role RBAC + Attendance + Marks + Runner)
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.API = (function () {
  async function request(method, url, data) {
    const opts = {
      method,
      credentials: 'same-origin',
      headers: {}
    };
    if (data !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(data);
    }
    let res;
    try {
      res = await fetch(url, opts);
    } catch (err) {
      const error = new Error('Cannot reach server. Start it with start_lab.bat or "python server.py" and open http://127.0.0.1:8000');
      error.status = 0;
      throw error;
    }
    let payload = {};
    try {
      payload = await res.json();
    } catch (e) {
      payload = {};
    }
    if (!res.ok) {
      const error = new Error(payload.error || `Request failed (${res.status})`);
      error.status = res.status;
      throw error;
    }
    return payload;
  }

  return {
    health: () => request('GET', '/api/health'),
    me: () => request('GET', '/api/auth/me'),
    register: (data) => request('POST', '/api/auth/register', data),
    login: (identifier, password) => request('POST', '/api/auth/login', { identifier, password }),
    logout: () => request('POST', '/api/auth/logout'),
    updateProfile: (data) => request('PUT', '/api/profile', data),
    saveState: (state) => request('PUT', '/api/state', state),

    // Student
    getStudentRecords: () => request('GET', '/api/student/records'),
    submitSession: (labId) => request('POST', '/api/student/submit-session', { labId }),

    // Multi-language Code Runner
    getCompilers: () => request('GET', '/api/code/compilers'),
    runCode: (payload) => request('POST', '/api/code/run', payload),

    // Staff / Faculty
    getCohort: (date, labId) => request('GET', `/api/faculty/cohort?date=${encodeURIComponent(date || '')}&labId=${encodeURIComponent(labId || 'dsa')}`),
    reviewStudent: (userId, status) => request('POST', '/api/faculty/review', { userId, status }),
    saveAttendance: (records) => request('POST', '/api/faculty/attendance', { records }),
    saveMarks: (records) => request('POST', '/api/faculty/marks', { records }),

    // Super Admin
    getAdminOverview: () => request('GET', '/api/admin/overview'),
    createAdminUser: (data) => request('POST', '/api/admin/users', data),
    updateUserRole: (userId, role, department) => request('PUT', '/api/admin/users/role', { userId, role, department }),
    deleteUser: (userId) => request('DELETE', `/api/admin/users?id=${encodeURIComponent(userId)}`)
  };
})();
