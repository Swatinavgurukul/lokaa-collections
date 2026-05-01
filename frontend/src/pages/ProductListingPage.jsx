import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import ProductCard from '../components/product/ProductCard';
import ProductFilters from '../components/product/ProductFilters';
import { useProducts } from '../hooks/useProducts';

export default function ProductListingPage() {
  const { products, total, totalPages, loading, error, filters, setFilters } = useProducts();

  return (
    <div>
      <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title" style={{ margin: 0 }}>
          All Products
        </h1>
        {total > 0 && (
          <span className="text-muted">{total} item{total !== 1 ? 's' : ''}</span>
        )}
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start' }}>
        {/* Sidebar filters */}
        <div style={{ width: '220px', flexShrink: 0 }}>
          <ProductFilters filters={filters} onChange={setFilters} />
        </div>

        {/* Product grid */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {error && <Alert message={error} type="error" />}

          {loading ? (
            <Spinner />
          ) : products.length === 0 ? (
            <div className="text-center" style={{ padding: '4rem 0' }}>
              <p style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</p>
              <p className="text-muted">No products found. Try adjusting your filters.</p>
            </div>
          ) : (
            <div className="product-grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex" style={{ gap: '0.4rem', justifyContent: 'center', marginTop: '2rem' }}>
              <button
                className="btn btn-ghost btn-sm"
                disabled={filters.page === 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                ← Prev
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => Math.abs(p - filters.page) <= 2)
                .map((p) => (
                  <button
                    key={p}
                    className={`btn btn-sm ${p === filters.page ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setFilters((f) => ({ ...f, page: p }))}
                  >
                    {p}
                  </button>
                ))}

              <button
                className="btn btn-ghost btn-sm"
                disabled={filters.page === totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
