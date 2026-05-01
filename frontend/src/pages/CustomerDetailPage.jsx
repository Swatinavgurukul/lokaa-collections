import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import orderService from '../services/orderService';

const STATUS_STYLE = {
  pending:   { background: '#fff7e0', color: '#92650a' },
  paid:      { background: '#e0f0ff', color: '#1a56a0' },
  shipped:   { background: '#e8f5e9', color: '#1b5e20' },
  delivered: { background: '#d4edda', color: '#155724' },
  cancelled: { background: '#fdecea', color: '#7f1d1d' },
};

export default function CustomerDetailPage() {
  const { id }        = useParams();
  const location      = useLocation();
  const navigate      = useNavigate();
  const customer      = location.state?.user;   // passed from CustomersPage

  const [orders, setOrders]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [expanded, setExpanded] = useState(null); // order id whose items are visible

  useEffect(() => {
    orderService
      .listByUser(id)
      .then(setOrders)
      .catch(() => setError('Failed to load orders.'))
      .finally(() => setLoading(false));
  }, [id]);

  const totalSpend = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  return (
    <div>
      <button
        className="btn btn-ghost btn-sm"
        style={{ marginBottom: '1.25rem' }}
        onClick={() => navigate(-1)}
      >
        ← Back to Users
      </button>

      {/* Customer info card */}
      {customer && (
        <div className="summary-card" style={{ marginBottom: '1.75rem', display: 'flex', gap: '2rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ fontSize: '3rem' }}>👤</div>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700 }}>{customer.name}</h2>
            <p style={{ margin: '0.2rem 0', color: '#666' }}>{customer.email}</p>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#999' }}>
              Role: <strong>{customer.role}</strong> &nbsp;·&nbsp; Joined:{' '}
              {new Date(customer.created_at).toLocaleDateString('en-IN', {
                year: 'numeric', month: 'long', day: 'numeric',
              })}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#999' }}>Total Spend</p>
            <p style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: '#7c3d12' }}>
              ₹{totalSpend.toLocaleString('en-IN')}
            </p>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#999' }}>
              {orders.length} order{orders.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
      )}

      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>Order History</h2>

      <Alert message={error} type="error" onClose={() => setError('')} />

      {loading ? (
        <Spinner />
      ) : orders.length === 0 ? (
        <div className="text-center" style={{ padding: '3rem 0' }}>
          <p style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📦</p>
          <p className="text-muted">This user has no orders yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {orders.map((order) => {
            const open = expanded === order.id;
            const s    = STATUS_STYLE[order.status] ?? {};
            return (
              <div key={order.id} className="summary-card" style={{ padding: '1rem 1.25rem' }}>
                {/* Order header row */}
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer', flexWrap: 'wrap' }}
                  onClick={() => setExpanded(open ? null : order.id)}
                >
                  <div style={{ flex: 1, minWidth: '160px' }}>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#999' }}>Order ID</p>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: '0.85rem', wordBreak: 'break-all' }}>
                      {order.id}
                    </p>
                  </div>

                  <div style={{ minWidth: '110px' }}>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#999' }}>Date</p>
                    <p style={{ margin: 0, fontSize: '0.85rem' }}>
                      {new Date(order.created_at).toLocaleDateString('en-IN', {
                        year: 'numeric', month: 'short', day: 'numeric',
                      })}
                    </p>
                  </div>

                  <div>
                    <span style={{
                      ...s,
                      padding: '0.25rem 0.7rem',
                      borderRadius: '999px',
                      fontWeight: 600,
                      fontSize: '0.78rem',
                      textTransform: 'capitalize',
                    }}>
                      {order.status}
                    </span>
                  </div>

                  <div style={{ minWidth: '100px', textAlign: 'right' }}>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#999' }}>Total</p>
                    <p style={{ margin: 0, fontWeight: 700, color: '#7c3d12' }}>
                      ₹{Number(order.total_amount).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <span style={{ color: '#7c3d12', fontSize: '1rem' }}>{open ? '▲' : '▼'}</span>
                </div>

                {/* Expanded items */}
                {open && (
                  <div style={{ marginTop: '1rem', borderTop: '1px solid #f0ebe3', paddingTop: '1rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #e8e0d5' }}>
                          <th style={{ ...th, paddingLeft: 0 }}>Product</th>
                          <th style={th}>Qty</th>
                          <th style={th}>Unit Price</th>
                          <th style={{ ...th, textAlign: 'right', paddingRight: 0 }}>Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
                          <tr key={item.id} style={{ borderBottom: '1px solid #f8f4ef' }}>
                            <td style={{ ...td, paddingLeft: 0 }}>{item.product_name}</td>
                            <td style={td}>{item.quantity}</td>
                            <td style={td}>₹{Number(item.price).toLocaleString('en-IN')}</td>
                            <td style={{ ...td, textAlign: 'right', paddingRight: 0, fontWeight: 600 }}>
                              ₹{Number(item.subtotal).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {order.payment && (
                      <p style={{ marginTop: '0.75rem', fontSize: '0.82rem', color: '#666' }}>
                        Payment: <strong>{order.payment.payment_method.toUpperCase()}</strong>
                        {' · '}
                        <span style={{ textTransform: 'capitalize' }}>{order.payment.status}</span>
                      </p>
                    )}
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

const th = { padding: '0.5rem 0.75rem', textAlign: 'left', fontWeight: 700, color: '#777', fontSize: '0.78rem', textTransform: 'uppercase' };
const td = { padding: '0.6rem 0.75rem', color: '#333' };
