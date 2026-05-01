import { useCallback, useEffect, useState } from 'react';
import productService from '../services/productService';

export function useProducts(initialFilters = {}) {
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    page: 1,
    page_size: 20,
    sort_by: 'created_at_desc',
    ...initialFilters,
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await productService.list(filters);
      setProducts(result.items);
      setTotal(result.total);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Merge partial updates and reset to page 1 on filter changes
  const updateFilters = (patch) => {
    setFilters((prev) => ({
      ...prev,
      ...(typeof patch === 'function' ? patch(prev) : patch),
    }));
  };

  const totalPages = Math.ceil(total / filters.page_size) || 1;

  return { products, total, totalPages, loading, error, filters, setFilters: updateFilters };
}
