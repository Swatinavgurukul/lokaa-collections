import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import authService from '../services/authService';

const ROLE_COLOR = {
  customer: '#27643f',
  seller:   '#7c3d12',
  admin:    '#1a56a0',
};

export default function CustomersPage() {
  const navigate = useNavigate();
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [roleFilter, setRoleFilter] = useState('customer');

  useEffect(() => {
    setLoading(true);
    authService
      .listUsers({ role: roleFilter || undefined, page_size: 100 })
      .then((res) => setUsers(res.items))
      .catch(() => setError('Failed to load users.'))
      .finally(() => setLoading(false));
  }, [roleFilter]);

  return (
    <div>
      <h1 className="page-title">Users</h1>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        {['customer', 'seller', 'admin', ''].map((r) => (
          <button
            key={r}
            className={`btn btn-sm ${roleFilter === r ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setRoleFilter(r)}
          >
            {r === '' ? 'All' : r.charAt(0).toUpperCase() + r.slice(1) + 's'}
          </button>
        ))}
      </div>

      <Alert message={error} type="error" onClose={() => setError('')} />

      {loading ? (
        <Spinner />
      ) : users.length === 0 ? (
        <div className="text-center" style={{ padding: '4rem 0' }}>
          <p style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>👤</p>
          <p className="text-muted">No users found.</p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ background: '#fdf8f4', borderBottom: '2px solid #e8e0d5' }}>
                <th style={th}>Name</th>
                <th style={th}>Email</th>
                <th style={th}>Role</th>
                <th style={th}>Joined</th>
                <th style={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr
                  key={u.id}
                  style={{ borderBottom: '1px solid #f0ebe3', transition: 'background 0.15s' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#fdf8f4')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                >
                  <td style={td}>{u.name}</td>
                  <td style={td}>{u.email}</td>
                  <td style={td}>
                    <span style={{
                      background: ROLE_COLOR[u.role] + '1a',
                      color: ROLE_COLOR[u.role],
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      fontWeight: 600,
                      fontSize: '0.78rem',
                      textTransform: 'capitalize',
                    }}>
                      {u.role}
                    </span>
                  </td>
                  <td style={td}>
                    {new Date(u.created_at).toLocaleDateString('en-IN', {
                      year: 'numeric', month: 'short', day: 'numeric',
                    })}
                  </td>
                  <td style={td}>
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => navigate(`/customers/${u.id}`, { state: { user: u } })}
                    >
                      View Orders
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: '0.75rem' }}>
            {users.length} user{users.length !== 1 ? 's' : ''} shown
          </p>
        </div>
      )}
    </div>
  );
}

const th = {
  padding: '0.65rem 1rem',
  textAlign: 'left',
  fontWeight: 700,
  color: '#555',
  fontSize: '0.82rem',
  textTransform: 'uppercase',
  letterSpacing: '0.4px',
};

const td = { padding: '0.75rem 1rem', color: '#333' };
