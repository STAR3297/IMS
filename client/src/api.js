const API = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback = res.status === 404
      ? 'Server endpoint not found — stop and restart npm run dev'
      : 'Request failed';
    const err = new Error(data.error || data.message || fallback);
    err.data = data;
    throw err;
  }
  return data;
}

async function downloadFile(path, params = {}) {
  const query = new URLSearchParams(params).toString();
  const url = `${API}${path}${query ? `?${query}` : ''}`;
  
  const res = await fetch(url);
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Download failed');
  }
  
  const blob = await res.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = path.split('/').pop() + '.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(downloadUrl);
}

export const api = {
  getDashboard: () => request('/dashboard'),
  getCategories: () => request('/categories'),
  getProducts: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/products${query ? `?${query}` : ''}`);
  },
  getProductByBarcode: (code) => request(`/products/barcode/${encodeURIComponent(code)}`),
  createProduct: (data) => request('/products', { method: 'POST', body: JSON.stringify(data) }),
  receiveStock: (data) => request('/products/receive', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  exportProducts: (params = {}) => downloadFile('/products/export/excel', params),
  getSales: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/sales${query ? `?${query}` : ''}`);
  },
  getTodaySales: () => request('/sales/today'),
  createSale: (data) => request('/sales', { method: 'POST', body: JSON.stringify(data) }),
  createCheckout: (data) => request('/sales/checkout', { method: 'POST', body: JSON.stringify(data) }),
  exportSales: (params = {}) => downloadFile('/sales/export/excel', params),
  getMovements: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/movements${query ? `?${query}` : ''}`);
  },
  createMovement: (data) => request('/movements', { method: 'POST', body: JSON.stringify(data) }),
  exportMovements: (params = {}) => downloadFile('/movements/export/excel', params),
};
