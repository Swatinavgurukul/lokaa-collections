import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { useAuth } from '../hooks/useAuth';
import orderService from '../services/orderService';

const STATUS_STYLE = {
  pending:   { background: '#fff7e0', color: '#92650a' },
  paid:      { background: '#e0f0ff', color: '#1a56a0' },
  shipped:   { background: '#e8f5e9', color: '#1b5e20' },
  delivered: { background: '#d4edda', color: '#155724' },
  cancelled: { background: '#fdecea', color: '#7f1d1d' },
};

export default function MyOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    orderService
      .list()
      .then(setOrders)
      .catch(() => setError('Failed to load orders.'))
      .finally(() => setLoading(false));
  }, []);

  const totalSpend = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto' }}>
      {/* Profile summary */}
      <div className="summary-card" style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '3rem' }}>👤</div>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700 }}>{user?.name}</h2>
          <p style={{ margin: '0.2rem 0 0', color: '#777', fontSize: '0.9rem' }}>{user?.email}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#999' }}>Total Spend</p>
          <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#7c3d12' }}>
            ₹{totalSpend.toLocaleString('en-IN')}
          </p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#999' }}>
            {orders.length} order{orders.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>My Orders</h2>

      <Alert message={error} type="error" onClose={() => setError('')} />

      {loading ? (
        <Spinner />
      ) : orders.length === 0 ? (
        <div className="text-center" style={{ padding: '4rem 0' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📦</p>
          <p className="text-muted" style={{ marginBottom: '1rem' }}>You haven't placed any orders yet.</p>
          <Link to="/"><button className="btn btn-primary">Start Shopping</button></Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {orders.map((order) => {
            const open = expanded === order.id;
            const s    = STATUS_STYLE[order.status] ?? {};
            return (
              <div key={order.id} className="summary-card" style={{ padding: '1rem 1.25rem' }}>
                {/* Header row — click to expand */}
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer', flexWrap: 'wrap' }}
                  onClick={() => setExpanded(open ? null : order.id)}
                >
                  <div style={{ flex: 1, minWidth: '140px' }}>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#999' }}>Order ID</p>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: '0.82rem', wordBreak: 'break-all' }}>
                      {order.id}
                    </p>
                  </div>

                  <div style={{ minWidth: '110px' }}>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#999' }}>Date</p>
                    <p style={{ margin: 0, fontSize: '0.88rem' }}>
                      {new Date(order.created_at).toLocaleDateString('en-IN', {
                        year: 'numeric', month: 'short', day: 'numeric',
                      })}
                    </p>
                  </div>

                  <span style={{
                    ...s,
                    padding: '0.25rem 0.75rem',
                    borderRadius: '999px',
                    fontWeight: 600,
                    fontSize: '0.78rem',
                    textTransform: 'capitalize',
                  }}>
                    {order.status}
                  </span>

                  <div style={{ textAlign: 'right', minWidth: '90px' }}>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#999' }}>Total</p>
                    <p style={{ margin: 0, fontWeight: 700, color: '#7c3d12', fontSize: '1rem' }}>
                      ₹{Number(order.total_amount).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <span style={{ color: '#7c3d12' }}>{open ? '▲' : '▼'}</span>
                </div>

                {/* Expanded order items */}
                {open && (
                  <div style={{ marginTop: '1rem', borderTop: '1px solid #f0ebe3', paddingTop: '1rem' }}>
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.55rem 0',
                          borderBottom: '1px solid #f8f4ef',
                          fontSize: '0.9rem',
                          gap: '1rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ flex: 1, fontWeight: 500 }}>{item.product_name}</span>
                        <span className="text-muted">× {item.quantity}</span>
                        <span className="text-muted">
                          ₹{Number(item.price).toLocaleString('en-IN')} each
                        </span>
                        <span style={{ fontWeight: 700, minWidth: '90px', textAlign: 'right' }}>
                          ₹{Number(item.subtotal).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.75rem', fontSize: '0.9rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {order.payment && (
                        <p style={{ margin: 0, color: '#666' }}>
                          Payment:{' '}
                          <strong>{order.payment.payment_method.toUpperCase()}</strong>
                          {' · '}
                          <span style={{ textTransform: 'capitalize' }}>{order.payment.status}</span>
                        </p>
                      )}
                      {order.status === 'pending' && (
                        <Link to="/checkout">
                          <button className="btn btn-sm btn-outline">Pay Now</button>
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
