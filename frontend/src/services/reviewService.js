import api from './api';

const reviewService = {
  getProductReviews: async (productId, page = 1, pageSize = 10) => {
    const { data } = await api.get(`/reviews/product/${productId}`, {
      params: { page, page_size: pageSize },
    });
    return data.data; // ProductReviewSummary
  },

  addReview: async (productId, rating, comment = '') => {
    const { data } = await api.post('/reviews', {
      product_id: productId,
      rating,
      comment: comment || undefined,
    });
    return data.data; // ReviewResponse
  },

  updateReview: async (reviewId, rating, comment) => {
    const { data } = await api.patch(`/reviews/${reviewId}`, { rating, comment });
    return data.data;
  },

  deleteReview: async (reviewId) => {
    await api.delete(`/reviews/${reviewId}`);
  },
};

export default reviewService;
