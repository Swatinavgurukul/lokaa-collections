import api from './api';

const productService = {
  // Accepts filter params: page, page_size, search, category_id, min_price, max_price, sort_by
  list: async (params = {}) => {
    // Strip undefined/empty values so they don't get sent as empty query strings
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await api.get('/products', { params: clean });
    return data.data; // PaginatedResponse<ProductResponse>
  },

  get: async (id) => {
    const { data } = await api.get(`/products/${id}`);
    return data.data; // ProductResponse
  },

  getCategories: async () => {
    const { data } = await api.get('/products/categories');
    return data.data; // CategoryResponse[]
  },

  create: async (payload) => {
    const { data } = await api.post('/products', payload);
    return data.data; // ProductResponse
  },

  createCategory: async (name) => {
    const { data } = await api.post('/products/categories', { name });
    return data.data; // CategoryResponse
  },

  uploadImage: async (productId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    // Do NOT set Content-Type manually — axios sets it with the correct boundary
    const { data } = await api.post(`/products/${productId}/images`, formData);
    return data.data; // ProductImageResponse { id, image_url, is_primary }
  },

  deleteImage: async (productId, imageId) => {
    await api.delete(`/products/${productId}/images/${imageId}`);
  },
};

export default productService;
