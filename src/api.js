export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      headers: options.body ? { 'Content-Type': 'application/json', ...(options.headers || {}) } : options.headers,
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the journal server. Check your connection and try again.', 0);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(data?.error || `Request failed (${response.status}).`, response.status);
  }
  return data;
}

export const api = {
  authStatus: () => request('/api/auth/status'),
  ownerLogin: (code) => request('/api/auth/owner', { method: 'POST', body: { code } }),
  loginMember: (username, password) => request('/api/auth/login', { method: 'POST', body: { username, password } }),
  register: (username, password) => request('/api/auth/register', { method: 'POST', body: { username, password } }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  changeCode: (code) => request('/api/auth/code', { method: 'PUT', body: { code } }),
  getState: () => request('/api/state'),
  saveSettings: (settings) => request('/api/settings', { method: 'PUT', body: settings }),
  createTrade: (trade) => request('/api/trades', { method: 'POST', body: trade }),
  updateTrade: (id, trade) => request(`/api/trades/${encodeURIComponent(id)}`, { method: 'PUT', body: trade }),
  deleteTrade: (id) => request(`/api/trades/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  loadDemo: () => request('/api/demo', { method: 'POST' }),
  clearDemo: () => request('/api/demo', { method: 'DELETE' }),
  submitPayment: (payment) => request('/api/member/payment', { method: 'POST', body: payment }),
  ownerMembers: () => request('/api/owner/members'),
  ownerPayments: () => request('/api/owner/payments'),
  approvePayment: (id) => request(`/api/owner/payments/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
  rejectPayment: (id) => request(`/api/owner/payments/${encodeURIComponent(id)}/reject`, { method: 'POST' }),
  markMemberPaid: (username) => request(`/api/owner/members/${encodeURIComponent(username)}/paid`, { method: 'POST' }),
  saveBilling: (billing) => request('/api/owner/billing', { method: 'PUT', body: billing }),
};
