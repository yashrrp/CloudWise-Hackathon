import axios from 'axios';

/**
 * Single API client for the whole frontend.
 * Every request goes to the Express backend (VITE_API_URL in production,
 * Vite's /api and /health proxy in local development). React never talks to
 * MongoDB directly.
 */

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const AUTH_STORAGE_KEY = 'cloudwise.auth.v1';

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`;
}

export function getStoredToken() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.token === 'string' ? parsed.token : null;
  } catch {
    return null;
  }
}

const http = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 45000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function emit(name) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(name));
}

function isWakeCandidate(error) {
  if (!error) return false;
  if (!error.response) {
    return error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.message === 'Network Error';
  }
  return [502, 503, 504].includes(error.response.status);
}

/**
 * Render's free web service sleeps after 15 minutes idle and needs about a
 * minute to wake. When a request fails like that, we retry once and tell the
 * UI (via events) that the backend is waking, so the wait is explained and
 * never hidden.
 */
http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config || {};
    if (isWakeCandidate(error) && !config.__retried) {
      config.__retried = true;
      emit('cloudwise:backend-waking');
      await new Promise((resolve) => setTimeout(resolve, 2500));
      try {
        const retried = await http.request(config);
        emit('cloudwise:backend-awake');
        return retried;
      } catch (retryError) {
        emit('cloudwise:backend-awake');
        return Promise.reject(retryError);
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error) {
  const data = error?.response?.data;
  if (data && typeof data.message === 'string' && data.message) return data.message;
  if (error?.code === 'ECONNABORTED') {
    return 'The request timed out. The free backend may be waking up. Please try again in a moment.';
  }
  if (!error?.response) {
    return 'Cannot reach the CloudWise API. Check your connection, or retry if the free backend is waking up.';
  }
  return `Request failed with status ${error.response.status}.`;
}

// ---- metadata -------------------------------------------------------------
export async function getHealth() {
  const { data } = await http.get('/health', { timeout: 60000 });
  return data;
}

export async function getRates() {
  const { data } = await http.get('/api/rates');
  return data;
}

export async function getTemplates() {
  const { data } = await http.get('/api/templates');
  return data.templates;
}

export async function getAdvisorRules() {
  const { data } = await http.get('/api/advisor/rules');
  return data;
}

// ---- engines --------------------------------------------------------------
export async function estimateCost(workload) {
  const { data } = await http.post('/api/estimate', workload);
  return data;
}

export async function recommendServiceModel(input) {
  const { data } = await http.post('/api/advisor/service-model', input);
  return data;
}

export async function recommendDeploymentModel(input) {
  const { data } = await http.post('/api/advisor/deployment-model', input);
  return data;
}

export async function simulateScaling(input) {
  const { data } = await http.post('/api/scaling/simulate', input);
  return data;
}

export async function parseWorkload(text) {
  const { data } = await http.post('/api/workload/parse', { text });
  return data;
}

// ---- saved scenarios / reports --------------------------------------------
export async function listReports(params = {}) {
  const { data } = await http.get('/api/reports', { params });
  return data;
}

export async function createReport(payload) {
  const { data } = await http.post('/api/reports', payload);
  return data;
}

export async function getReport(id) {
  const { data } = await http.get(`/api/reports/${encodeURIComponent(id)}`);
  return data;
}

export async function deleteReport(id) {
  const { data } = await http.delete(`/api/reports/${encodeURIComponent(id)}`);
  return data;
}

export function exportScenarioUrl(id, format = 'pdf') {
  return apiUrl(`/api/reports/${encodeURIComponent(id)}/export?format=${format}`);
}

export function exportAllScenariosUrl() {
  return apiUrl('/api/reports/export?format=csv');
}

export function healthEndpointUrl() {
  return apiUrl('/health');
}

// ---- auth -----------------------------------------------------------------
export async function loginUser(credentials) {
  const { data } = await http.post('/api/auth/login', credentials);
  return data;
}

export async function registerUser(payload) {
  const { data } = await http.post('/api/auth/register', payload);
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await http.get('/api/auth/me');
  return data;
}
