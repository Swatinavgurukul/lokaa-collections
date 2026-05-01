import api from './api';

const orderService = {
  // Converts the current cart into a confirmed order (clears cart on success)
  create: async () => {
    const { data } = await api.post('/orders');
    return data.data; // OrderResponse
  },

  list: async () => {
    const { data } = await api.get('/orders');
    return data.data; // OrderResponse[]
  },

  get: async (id) => {
    const { data } = await api.get(`/orders/${id}`);
    return data.data; // OrderResponse
  },

  cancel: async (id) => {
    const { data } = await api.post(`/orders/${id}/cancel`);
    return data.data;
  },

  initiatePayment: async (orderId, paymentMethod) => {
    const { data } = await api.post('/payments/initiate', {
      order_id: orderId,
      payment_method: paymentMethod,
    });
    return data.data; // PaymentResponse
  },

  getPayment: async (orderId) => {
    const { data } = await api.get(`/payments/${orderId}`);
    return data.data;
  },

  // Admin/seller: get orders for a specific customer
  listByUser: async (userId) => {
    const { data } = await api.get(`/orders/user/${userId}`);
    return data.data; // OrderResponse[]
  },
};

export default orderService;
