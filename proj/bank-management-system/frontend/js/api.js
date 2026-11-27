const API_BASE = 'http://127.0.0.1:3000/api/v1';

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    credentials: 'include'
  });
  const body = await response.json().catch(() => ({ success:false, data:null, error:{message:'Invalid server response'} }));
  if (!response.ok) throw body.error || new Error('Request failed');
  return body.data;
}

window.BankApi = {
  login: (username, password) => apiRequest('/auth/login', { method:'POST', body:JSON.stringify({username,password}) }),
  register: payload => apiRequest('/auth/register', { method:'POST', body:JSON.stringify(payload) }),
  logout: () => apiRequest('/auth/logout', { method:'POST' }),
  me: () => apiRequest('/auth/me'),
  customers: () => apiRequest('/customers'),
  accounts: () => apiRequest('/accounts'),
  openAccount: payload => apiRequest('/accounts', { method:'POST', body:JSON.stringify(payload) }),
  transfer: payload => apiRequest('/transactions/transfer', { method:'POST', body:JSON.stringify(payload) }),
  deposit: payload => apiRequest('/transactions/deposit', { method:'POST', body:JSON.stringify(payload) }),
  withdraw: payload => apiRequest('/transactions/withdraw', { method:'POST', body:JSON.stringify(payload) }),
  statement: (id, params='') => apiRequest(`/transactions/accounts/${id}/transactions${params}`),
  loans: () => apiRequest('/loans'),
  applyLoan: payload => apiRequest('/loans', { method:'POST', body:JSON.stringify(payload) }),
  decideLoan: (id, decision) => apiRequest(`/loans/${id}/${decision}`, { method:'POST' }),
  adminDashboard: () => apiRequest('/admin/dashboard'),
  auditLogs: () => apiRequest('/admin/audit-logs')
};
