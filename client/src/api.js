// client/src/api.js
import axios from "axios";

const TOKEN_KEY = "cvlab_token";

const api = axios.create({
  baseURL: "/api",
  timeout: 20000,
  headers: { "Content-Type": "application/json" }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export const API = {
  health: () => api.get("/health").then((r) => r.data),
  meta: () => api.get("/meta").then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
  register: (role, payload) => api.post(`/auth/${role}/register`, payload).then((r) => r.data),
  login: (role, payload) => api.post(`/auth/${role}/login`, payload).then((r) => r.data),
  logout: () => api.post("/auth/logout").then((r) => r.data),

  getLabs: (degree, semester) => api.get("/labs", { params: { degree, semester } }).then((r) => r.data.labs),
  getLabPrograms: (labId) => api.get(`/labs/${labId}/programs`).then((r) => r.data),
  runCode: (payload) => api.post("/run", payload).then((r) => r.data),

  saveFile: (payload) => api.post("/student/files", payload).then((r) => r.data),
  deleteFile: (id) => api.delete(`/student/files/${id}`).then((r) => r.data),
  submitRecord: (payload) => api.post("/student/submissions", payload).then((r) => r.data),
  getMySubmissions: () => api.get("/student/submissions").then((r) => r.data.submissions),
  getQuiz: (labId) => api.get(`/labs/${labId}/quiz`).then((r) => r.data),
  submitQuiz: (labId, answers) => api.post("/student/quiz/submit", { labId, answers }).then((r) => r.data),
  getMyQuizzes: () => api.get("/student/quizzes").then((r) => r.data.quizzes),

  getStaffSubmissions: (params) => api.get("/staff/submissions", { params }).then((r) => r.data.submissions),
  getStaffQuizzes: () => api.get("/staff/quizzes").then((r) => r.data.quizzes),
  gradeSubmission: (id, payload) => api.put(`/staff/submissions/${id}/grade`, payload).then((r) => r.data),

  getAdminOverview: () => api.get("/admin/overview").then((r) => r.data),
  deleteUser: (role, id) => api.delete(`/admin/users/${role}/${id}`).then((r) => r.data)
};

export default api;
