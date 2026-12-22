export async function request(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(path, {
      method, credentials: 'same-origin', cache: 'no-store', headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw { status: 0, message: 'Could not reach the local service.' };
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw {
      status: response.status,
      code: data?.error?.code || 'ERROR',
      message: data?.error?.message || 'Request could not be completed.'
    };
  }
  return data;
}

export const api = {
  me: () => request('/api/me'),
  state: () => request('/api/state'),
  login: (username, password) => request('/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/session', { method: 'DELETE' }),
  create: (collection, body) => request(`/api/${collection}`, { method: 'POST', body }),
  update: (collection, key, body) => request(`/api/${collection}/${encodeURIComponent(key)}`, { method: 'PATCH', body }),
  remove: (collection, key) => request(`/api/${collection}/${encodeURIComponent(key)}`, { method: 'DELETE' }),
  updateStudy: body => request('/api/study', { method: 'PATCH', body }),
  users: () => request('/api/users'),
  createUser: body => request('/api/users', { method: 'POST', body }),
  updateUser: (key, body) => request(`/api/users/${encodeURIComponent(key)}`, { method: 'PATCH', body }),
  audit: () => request('/api/audit')
};
