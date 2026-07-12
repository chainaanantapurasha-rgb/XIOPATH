/**
 * XIOPATH — v2 API Client
 * ========================
 * Wraps all v5.0 endpoints (actors, types, orgs, workflows, knowledge).
 */
import axios from 'axios';
import api from './api';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const apiV2 = axios.create({
  baseURL: `${API_URL}/v2`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Re-use the same interceptors from v1 for auth
apiV2.interceptors.request.use(api.interceptors.request.handlers[0].fulfilled, api.interceptors.request.handlers[0].rejected);
apiV2.interceptors.response.use(api.interceptors.response.handlers[0].fulfilled, api.interceptors.response.handlers[0].rejected);

// ═════════════════════════════════════════════════════════════
// ACTORS
// ═════════════════════════════════════════════════════════════

export const actorsAPI = {
  list:   (params = {})     => apiV2.get('/actors', { params }),
  get:    (id)              => apiV2.get(`/actors/${id}`),
  create: (data)            => apiV2.post('/actors', data),
  update: (id, data)        => apiV2.patch(`/actors/${id}`, data),
  delete: (id)              => apiV2.delete(`/actors/${id}`),
  edges:  (id)              => apiV2.get(`/actors/${id}/edges`),
  ops:    (id)              => apiV2.get(`/actors/${id}/operations`),
};

// ═════════════════════════════════════════════════════════════
// TYPE REGISTRY
// ═════════════════════════════════════════════════════════════

export const typesAPI = {
  list:     (category)      => apiV2.get('/types', { params: { category } }),
  get:      (category, name)=> apiV2.get(`/types/${category}/${name}`),
  register: (data)          => apiV2.post('/types', data),
  deprecate:(category, name)=> apiV2.patch(`/types/${category}/${name}`),
  delete:   (category, name)=> apiV2.delete(`/types/${category}/${name}`),
  validateSchema: (data)    => apiV2.post('/types/validate-action-spec', data),
};

// ═════════════════════════════════════════════════════════════
// ORGANIZATIONS
// ═════════════════════════════════════════════════════════════

export const orgsAPI = {
  list:       ()            => apiV2.get('/orgs'),
  get:        (id)          => apiV2.get(`/orgs/${id}`),
  create:     (data)        => apiV2.post('/orgs', data),
  update:     (id, data)    => apiV2.patch(`/orgs/${id}`, data),
  delete:     (id)          => apiV2.delete(`/orgs/${id}`),
  members:    (id)          => apiV2.get(`/orgs/${id}/members`),
  addMember:  (id, data)    => apiV2.post(`/orgs/${id}/members`, data),
  removeMember: (orgId, actorId) => apiV2.delete(`/orgs/${orgId}/members/${actorId}`),
};

// ═════════════════════════════════════════════════════════════
// WORKFLOWS
// ═════════════════════════════════════════════════════════════

export const workflowsAPI = {
  list:       (params = {}) => apiV2.get('/workflows', { params }),
  get:        (id)          => apiV2.get(`/workflows/${id}`),
  create:     (data)        => apiV2.post('/workflows', data),
  update:     (id, data)    => apiV2.patch(`/workflows/${id}`, data),
  delete:     (id)          => apiV2.delete(`/workflows/${id}`),
  activate:   (id)          => apiV2.post(`/workflows/${id}/activate`),
  fork:       (id, data)    => apiV2.post(`/workflows/${id}/fork`, data),
  execute:    (id, data={}) => apiV2.post(`/workflows/${id}/execute`, data),
  executions: (id, params)  => apiV2.get(`/workflows/${id}/executions`, { params }),
  stats:      (id)          => apiV2.get(`/workflows/${id}/stats`),
  // Execution lifecycle
  getExecution:    (id)     => apiV2.get(`/executions/${id}`),
  pauseExecution:  (id)     => apiV2.post(`/executions/${id}/pause`),
  resumeExecution: (id)     => apiV2.post(`/executions/${id}/resume`),
  cancelExecution: (id)     => apiV2.post(`/executions/${id}/cancel`),
};

// ═════════════════════════════════════════════════════════════
// HEALTH
// ═════════════════════════════════════════════════════════════

export const healthAPI = {
  check: () => api.get('/health'),
};

// ═════════════════════════════════════════════════════════════
// MEMORY
// ═════════════════════════════════════════════════════════════

export const memoryAPI = {
  search: (query) => api.get('/memory/search', { params: { query } }),
  graph: (url, intent) => api.get('/memory/graph', { params: { url, intent } }),
};
