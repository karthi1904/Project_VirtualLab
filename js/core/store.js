/* ============================================================================
   CampusVLab — Registry, State Management & LocalStorage Persistence
   Architecture designed so future departments plug in via registerDepartment()
   ============================================================================ */
window.CampusVLab = window.CampusVLab || {};

CampusVLab.Registry = (function () {
  const departments = [];
  const labs = {};
  const labEngines = {};

  function registerDepartment(dept) {
    if (!departments.find(d => d.id === dept.id)) {
      departments.push(dept);
    }
  }

  function registerLab(labMeta) {
    labs[labMeta.id] = labMeta;
  }

  function registerLabEngine(labId, engine) {
    labEngines[labId] = engine;
  }

  function getDepartments() {
    return departments.slice();
  }

  function getLabsByDepartment(deptId) {
    return Object.values(labs).filter(l => l.departmentId === deptId);
  }

  function getAllLabs() {
    return Object.values(labs);
  }

  function getLab(labId) {
    return labs[labId] || null;
  }

  function getLabEngine(labId) {
    return labEngines[labId] || null;
  }

  return {
    registerDepartment,
    registerLab,
    registerLabEngine,
    getDepartments,
    getLabsByDepartment,
    getAllLabs,
    getLab,
    getLabEngine
  };
})();

CampusVLab.Store = (function () {
  const STORAGE_KEY = 'campusvlab_state_v1';

  const defaultState = () => ({
    theme: 'light',
    role: 'student', // 'student' | 'faculty'
    profile: {
      name: 'Student',
      rollNo: 'BSC001',
      department: 'BSc CS I',
      semester: 'Semester 1',
      institution: 'Department of Computer Science',
      guideName: 'Staff / Lab Guide'
    },
    labProgress: {},
    codeFiles: {},
    activity: [
      { time: 'Just now', text: 'Initialized CS Virtual Lab Workspace (Offline Demo Mode)' }
    ],
    // Simulated class cohort for Faculty/Guide Portal demonstration
    cohort: [
      { rollNo: 'CS22B1007', name: 'Ananya Krishnan', sem: 'Sem 5', completed: 6, avgQuiz: 92, status: 'Approved', lastActive: '12 mins ago' },
      { rollNo: 'CS22B1014', name: 'Rohan Deshmukh', sem: 'Sem 5', completed: 5, avgQuiz: 84, status: 'Pending Review', lastActive: '1 hour ago' },
      { rollNo: 'CS22B1023', name: 'Priya Venkatesh', sem: 'Sem 5', completed: 4, avgQuiz: 78, status: 'Pending Review', lastActive: '3 hours ago' },
      { rollNo: 'CS22B1031', name: 'Karthik Reddy', sem: 'Sem 5', completed: 3, avgQuiz: 72, status: 'In Progress', lastActive: 'Yesterday' },
      { rollNo: 'CS22B1056', name: 'Sneha Patel', sem: 'Sem 5', completed: 5, avgQuiz: 88, status: 'Approved', lastActive: '2 hours ago' },
      { rollNo: 'CS22B1068', name: 'Vikram Menon', sem: 'Sem 5', completed: 2, avgQuiz: 65, status: 'In Progress', lastActive: '2 days ago' }
    ]
  });

  let state = load();
  let syncTimer = null;
  let serverSyncEnabled = false;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed, {
        profile: Object.assign(defaultState().profile, parsed.profile || {})
      });
    } catch (e) {
      return defaultState();
    }
  }

  function scheduleServerSync() {
    if (!serverSyncEnabled || !window.CampusVLab.API) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      CampusVLab.API.saveState({
        theme: state.theme,
        role: state.role,
        labProgress: state.labProgress,
        codeFiles: state.codeFiles || {},
        activity: state.activity
      }).catch(() => {
        // Ignore transient offline sync errors; next action will retry
      });
    }, 250);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore storage quota errors
    }
    scheduleServerSync();
  }

  function hydrateFromServer(user, labState) {
    const fresh = defaultState();
    const ls = labState || {};
    state = Object.assign(fresh, {
      theme: ls.theme || 'light',
      role: ls.role || user.role || 'student',
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        rollNo: user.rollNo,
        department: user.department,
        semester: user.semester,
        institution: user.institution,
        guideName: user.guideName
      },
      labProgress: ls.labProgress || {},
      codeFiles: ls.codeFiles || {},
      activity: Array.isArray(ls.activity) && ls.activity.length ? ls.activity : fresh.activity
    });
    serverSyncEnabled = true;
    document.documentElement.setAttribute('data-theme', state.theme || 'light');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore
    }
  }

  function clearSession() {
    serverSyncEnabled = false;
    if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
    state = defaultState();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // ignore
    }
  }

  function get() {
    return state;
  }

  function reset() {
    const prevProfile = Object.assign({}, state.profile);
    const prevRole = state.role;
    state = defaultState();
    if (serverSyncEnabled) {
      state.profile = prevProfile;
      state.role = prevRole;
    }
    save();
  }

  function setTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    save();
  }

  function setRole(role) {
    state.role = role;
    save();
  }

  function updateProfile(patch) {
    state.profile = Object.assign({}, state.profile, patch);
    addActivity(`Updated student profile (${state.profile.name})`);
    save();
  }

  function ensureLab(labId) {
    if (!state.labProgress[labId]) {
      state.labProgress[labId] = {
        visited: false,
        simulatorUsed: false,
        tasksCompleted: [],
        observations: [],
        notes: '',
        quiz: null,
        submittedAt: null,
        status: 'Not Started'
      };
    }
    return state.labProgress[labId];
  }

  function markVisited(labId) {
    const p = ensureLab(labId);
    if (!p.visited) {
      p.visited = true;
      if (p.status === 'Not Started') p.status = 'In Progress';
      save();
    }
  }

  function markSimulatorUsed(labId) {
    const p = ensureLab(labId);
    if (!p.simulatorUsed) {
      p.simulatorUsed = true;
      if (p.status === 'Not Started') p.status = 'In Progress';
      save();
    }
  }

  function toggleTask(labId, taskId, forceDone) {
    const p = ensureLab(labId);
    const idx = p.tasksCompleted.indexOf(taskId);
    const shouldAdd = forceDone === undefined ? idx === -1 : forceDone;
    if (shouldAdd && idx === -1) {
      p.tasksCompleted.push(taskId);
      const lab = CampusVLab.Registry.getLab(labId);
      addActivity(`Completed task in ${lab ? lab.shortTitle : labId}`);
    } else if (!shouldAdd && idx !== -1) {
      p.tasksCompleted.splice(idx, 1);
    }
    if (p.status === 'Not Started' && p.tasksCompleted.length > 0) {
      p.status = 'In Progress';
    }
    save();
    return shouldAdd;
  }

  function addObservation(labId, entry) {
    const p = ensureLab(labId);
    const record = Object.assign({
      id: Date.now() + Math.floor(Math.random() * 1000),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }, entry);
    p.observations.unshift(record);
    if (p.observations.length > 30) p.observations.length = 30;
    p.simulatorUsed = true;
    if (p.status === 'Not Started') p.status = 'In Progress';
    save();
    return record;
  }

  function clearObservations(labId) {
    const p = ensureLab(labId);
    p.observations = [];
    save();
  }

  function saveNotes(labId, notes) {
    const p = ensureLab(labId);
    p.notes = notes;
    save();
  }

  function saveQuiz(labId, answers, score, total) {
    const p = ensureLab(labId);
    p.quiz = {
      answers,
      score,
      total,
      submittedAt: new Date().toLocaleString()
    };
    const lab = CampusVLab.Registry.getLab(labId);
    addActivity(`Scored ${score}/${total} in ${lab ? lab.shortTitle : labId} Viva Quiz`);
    save();
  }

  function submitLabRecord(labId) {
    const p = ensureLab(labId);
    p.submittedAt = new Date().toLocaleString();
    p.status = 'Submitted';
    const lab = CampusVLab.Registry.getLab(labId);
    addActivity(`Submitted Lab Record for ${lab ? lab.shortTitle : labId}`);
    save();
  }

  function addActivity(text) {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    state.activity.unshift({ time, text });
    if (state.activity.length > 15) state.activity.length = 15;
  }

  function updateCohortStatus(rollNo, status) {
    const student = state.cohort.find(s => s.rollNo === rollNo);
    if (student) {
      student.status = status;
      save();
    }
  }

  function getLabCompletionPercent(labId) {
    const lab = CampusVLab.Registry.getLab(labId);
    const p = ensureLab(labId);
    if (!lab) return 0;
    let pts = 0;
    if (p.simulatorUsed) pts += 25;
    const totalTasks = (lab.tasks || []).length || 1;
    pts += Math.round((p.tasksCompleted.length / totalTasks) * 35);
    if (p.observations.length > 0) pts += 15;
    if (p.quiz) pts += 25;
    return Math.min(100, pts);
  }

  function getOverallStats() {
    const labs = CampusVLab.Registry.getAllLabs();
    if (!labs.length) return { overallPct: 0, completedLabs: 0, totalLabs: 0, quizAvg: 0, totalObs: 0, submittedCount: 0 };
    let sumPct = 0;
    let completedLabs = 0;
    let quizScores = [];
    let totalObs = 0;
    let submittedCount = 0;

    labs.forEach(lab => {
      const pct = getLabCompletionPercent(lab.id);
      sumPct += pct;
      const p = ensureLab(lab.id);
      if (pct >= 80 || p.submittedAt) completedLabs++;
      if (p.submittedAt) submittedCount++;
      if (p.quiz) quizScores.push(Math.round((p.quiz.score / p.quiz.total) * 100));
      totalObs += p.observations.length;
    });

    const quizAvg = quizScores.length ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length) : 0;
    return {
      overallPct: Math.round(sumPct / labs.length),
      completedLabs,
      totalLabs: labs.length,
      quizAvg,
      quizzesTaken: quizScores.length,
      totalObs,
      submittedCount
    };
  }

  function saveCodeFiles(files) {
    state.codeFiles = files || {};
    save();
  }

  function getCodeFiles() {
    return state.codeFiles || {};
  }

  return {
    get,
    save,
    reset,
    hydrateFromServer,
    clearSession,
    saveCodeFiles,
    getCodeFiles,
    setTheme,
    setRole,
    updateProfile,
    ensureLab,
    markVisited,
    markSimulatorUsed,
    toggleTask,
    addObservation,
    clearObservations,
    saveNotes,
    saveQuiz,
    submitLabRecord,
    updateCohortStatus,
    addActivity,
    getLabCompletionPercent,
    getOverallStats
  };
})();
