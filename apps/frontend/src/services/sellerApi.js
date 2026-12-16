const API_BASE = 'http://localhost:5000/api/v1';

const getAuthHeaders = () => {
  const token = localStorage.getItem('freshfruit_jwt');
  return {
    'Content-Type': 'application/json',
    Authorization: token ? `Bearer ${token}` : '',
  };
};

export const sellerApi = {
  async productCsv(action, file) {
    const headers = getAuthHeaders();
    if (file) headers['Content-Type'] = 'text/csv';
    const res = await fetch(`${API_BASE}/seller/products/${action}`, {
      method: file ? 'POST' : 'GET',
      headers,
      body: file,
    });
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.message || 'CSV request failed');
    }
    return file ? (await res.json()).data : res.blob();
  },

  async changeProductImage(productId, { file, remove, primary, onProgress }) {
    const headers = getAuthHeaders();
    const path = remove ? '/' + remove : file ? '' : '/' + primary + '/primary';
    const url = `${API_BASE}/seller/products/${productId}/images${path}`;
    if (file) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(remove ? 'PUT' : 'POST', url);
        xhr.responseType = 'json';
        xhr.setRequestHeader('Authorization', headers.Authorization);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.upload.onprogress = event => {
          if (event.lengthComputable) onProgress(Math.round(event.loaded * 100 / event.total));
        };
        xhr.onerror = () => reject(new Error('Upload interrupted. Check your connection.'));
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response.data.images);
          else reject(new Error(xhr.response?.message || 'Image upload failed'));
        };
        xhr.send(file);
      });
    }
    const res = await fetch(url, {
      method: remove ? 'DELETE' : 'PATCH',
      headers,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Could not update product images');
    return json.data.images;
  },

  async getAccountStatus() {
    const res = await fetch(`${API_BASE}/seller/account-status`, {
      headers: getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Could not check seller eligibility');
    return (await res.json()).data;
  },

  async documents(path = '', file) {
    const headers = getAuthHeaders();
    if (file) headers['Content-Type'] = file.type;
    const res = await fetch(`${API_BASE}/seller/documents${path ? '/' + path : ''}`, {
      headers,
      method: file ? 'PUT' : 'GET',
      body: file,
    });
    if (res.ok && path && !file) return res.blob();
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Document request failed');
    return json.data;
  },

  // 1. Profile
  async getProfile() {
    const res = await fetch(`${API_BASE}/seller/profile`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to fetch seller profile');
    return json.data;
  },

  async updateProfile(data) {
    const res = await fetch(`${API_BASE}/seller/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update seller profile');
    return json.data;
  },

  async saveOnboarding(data, submit = false) {
    const res = await fetch(`${API_BASE}/seller/onboarding${submit ? '/submit' : ''}`, {
      method: submit ? 'POST' : 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Could not save onboarding');
    return json.data;
  },

  // 2. Dashboard KPIs & Metrics
  async getStats() {
    const res = await fetch(`${API_BASE}/seller/stats`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to fetch dashboard metrics');
    return json.data;
  },

  // 3. Products Management
  async getProducts({ category = 'all', search = '', status = 'all', approvalStatus, sort = 'newest', page = 1 } = {}) {
    const params = new URLSearchParams();
    params.set('page', page);
    if (approvalStatus) params.set('approvalStatus', approvalStatus);
    if (category && category !== 'all') params.append('category', category);
    if (search) params.append('search', search);
    if (status && status !== 'all') params.append('status', status);
    if (sort) params.append('sort', sort);

    const res = await fetch(`${API_BASE}/seller/products?${params.toString()}`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to fetch products');
    return json.data || { products: [], total: 0 };
  },

  async resubmitProduct(id) {
    const res = await fetch(`${API_BASE}/seller/products/${id}/resubmit`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Could not resubmit product');
    return json.data.product;
  },

  async getProductById(id) {
    const res = await fetch(`${API_BASE}/seller/products/${id}`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to fetch product details');
    return json.data?.product;
  },

  async createProduct(data) {
    const res = await fetch(`${API_BASE}/seller/products`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create product');
    return json.data?.product;
  },

  async updateProduct(id, data) {
    const res = await fetch(`${API_BASE}/seller/products/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update product');
    return json.data?.product;
  },

  async changeArchive(id, action) {
    const deleting = action === 'delete';
    const res = await fetch(`${API_BASE}/seller/products/${id}${deleting ? '' : '/' + action}`, {
      method: deleting ? 'DELETE' : 'PATCH',
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Could not update product');
    return json.data;
  },

  // 4. Quick Inventory / Stock Adjustment
  async adjustInventory(id, { availableQuantity, delta, updatedAt }) {
    const res = await fetch(`${API_BASE}/seller/inventory/${id}/adjust`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ availableQuantity, delta, updatedAt }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to adjust inventory');
    return json.data?.product;
  },

  async getInventory({ category = 'all', search = '', status = 'all', stockFilter, sort = 'updated_desc', page = 1 } = {}) {
    const params = new URLSearchParams();
    params.set('page', page);
    if (stockFilter) params.set('stockFilter', stockFilter);
    if (category && category !== 'all') params.append('category', category);
    if (search) params.append('search', search);
    if (status && status !== 'all') params.append('status', status);
    if (sort) params.append('sort', sort);

    const res = await fetch(`${API_BASE}/seller/inventory?${params.toString()}`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to fetch inventory');
    return json.data || { products: [], total: 0 };
  },

  // Categories helper
  async getCategories() {
    const res = await fetch(`${API_BASE}/categories`);
    if (!res.ok) throw new Error('Failed to fetch categories');
    const json = await res.json();
    return json.data?.categories || [];
  },
};

