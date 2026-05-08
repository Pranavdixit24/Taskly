const BASE = '/api';

const token = () => localStorage.getItem('token');

const h = () => ({
  'Content-Type': 'application/json',
  ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
});

const handle = async (res) => {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
};

const get = (url) => fetch(`${BASE}${url}`, { headers: h() }).then(handle);
const post = (url, body) => fetch(`${BASE}${url}`, { method: 'POST', headers: h(), body: JSON.stringify(body) }).then(handle);
const put = (url, body) => fetch(`${BASE}${url}`, { method: 'PUT', headers: h(), body: JSON.stringify(body) }).then(handle);
const del = (url) => fetch(`${BASE}${url}`, { method: 'DELETE', headers: h() }).then(handle);

export const api = {
  auth: {
    login: (b) => post('/auth/login', b),
    register: (b) => post('/auth/register', b),
    me: () => get('/auth/me'),
  },
  projects: {
    list: () => get('/projects'),
    create: (b) => post('/projects', b),
    get: (id) => get(`/projects/${id}`),
    update: (id, b) => put(`/projects/${id}`, b),
    delete: (id) => del(`/projects/${id}`),
  },
  members: {
    add: (pid, b) => post(`/projects/${pid}/members`, b),
    updateRole: (pid, uid, b) => put(`/projects/${pid}/members/${uid}`, b),
    remove: (pid, uid) => del(`/projects/${pid}/members/${uid}`),
  },
  tasks: {
    list: (pid) => get(`/projects/${pid}/tasks`),
    create: (pid, b) => post(`/projects/${pid}/tasks`, b),
    update: (id, b) => put(`/tasks/${id}`, b),
    delete: (id) => del(`/tasks/${id}`),
  },
  dashboard: {
    get: () => get('/dashboard'),
  },
};
