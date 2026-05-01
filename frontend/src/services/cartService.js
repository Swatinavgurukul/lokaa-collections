import api from './api';

const cartService = {
  getCart: async () => {
    const { data } = await api.get('/cart');
    return data.data; // CartResponse
  },

  addItem: async (productId, quantity = 1) => {
    const { data } = await api.post('/cart/items', {
      product_id: productId,
      quantity,
    });
    return data.data; // CartResponse (full cart returned after mutation)
  },

  updateItem: async (itemId, quantity) => {
    const { data } = await api.patch(`/cart/items/${itemId}`, { quantity });
    return data.data; // CartResponse
  },

  removeItem: async (itemId) => {
    await api.delete(`/cart/items/${itemId}`);
  },

  clearCart: async () => {
    await api.delete('/cart');
  },
};

export default cartService;
