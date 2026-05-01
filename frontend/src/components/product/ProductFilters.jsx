import { useEffect, useState } from 'react';
import productService from '../../services/productService';

export default function ProductFilters({ filters, onChange }) {
  const [categories, setCategories] = useState([]);
  const [localSearch, setLocalSearch] = useState(filters.search || '');

  useEffect(() => {
    productService.getCategories().then(setCategories).catch(() => {});
  }, []);

  const set = (key, value) =>
    onChange((prev) => ({ ...prev, [key]: value || undefined, page: 1 }));

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    set('search', localSearch.trim() || undefined);
  };

  const reset = () => {
    onChange({ page: 1, page_size: 20, sort_by: 'created_at_desc' });
    setLocalSearch('');
  };

  return (
    <aside style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 6px rgba(0,0,0,0.07)' }}>
      <h3 style={{ marginBottom: '1.25rem', fontSize: '1rem', fontWeight: 700 }}>Filters</h3>

      {/* Search */}
      <form className="form-group" onSubmit={handleSearchSubmit}>
        <label>Search</label>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <input
            className="form-control"
            placeholder="Product name…"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm">Go</button>
        </div>
      </form>

      {/* Category */}
      <div className="form-group">
        <label>Category</label>
        <select
          className="form-control"
          value={filters.category_id || ''}
          onChange={(e) => set('category_id', e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Price range */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        <div className="form-group">
          <label>Min ₹</label>
          <input
            className="form-control"
            type="number"
            min="0"
            placeholder="0"
            value={filters.min_price || ''}
            onChange={(e) => set('min_price', e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>Max ₹</label>
          <input
            className="form-control"
            type="number"
            min="0"
            placeholder="Any"
            value={filters.max_price || ''}
            onChange={(e) => set('max_price', e.target.value)}
          />
        </div>
      </div>

      {/* Sort */}
      <div className="form-group">
        <label>Sort by</label>
        <select
          className="form-control"
          value={filters.sort_by || 'created_at_desc'}
          onChange={(e) => set('sort_by', e.target.value)}
        >
          <option value="created_at_desc">Newest first</option>
          <option value="price_asc">Price: Low → High</option>
          <option value="price_desc">Price: High → Low</option>
          <option value="name_asc">Name A → Z</option>
          <option value="name_desc">Name Z → A</option>
        </select>
      </div>

      <button className="btn btn-ghost btn-sm btn-block" onClick={reset}>
        Reset filters
      </button>
    </aside>
  );
}
