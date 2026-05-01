import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <img src="/lokaa-logo.svg" alt="Lokaa Collections" style={{ height: '36px', display: 'block' }} />
      </Link>

      <div className="navbar-links">
        <Link to="/">Products</Link>

        {user ? (
          <>
            {(user.role === 'seller' || user.role === 'admin') && (
              <>
                <Link to="/customers" style={{ fontWeight: 500 }}>Users</Link>
                <Link to="/add-product">
                  <button className="btn btn-primary btn-sm">+ Add Product</button>
                </Link>
              </>
            )}
            {user.role === 'customer' && (
              <Link to="/my-orders" style={{ fontWeight: 500 }}>My Orders</Link>
            )}
            <Link to="/cart" className="cart-link">
              🛒 Cart
              {cartCount > 0 && (
                <span className="cart-badge">{cartCount}</span>
              )}
            </Link>
            <span className="text-muted" style={{ fontSize: '0.85rem' }}>
              {user.name} <span style={{ color: '#7c3d12', fontWeight: 600 }}>({user.role})</span>
            </span>
            <button className="btn-logout" onClick={handleLogout}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/signup">
              <button className="btn btn-primary btn-sm">Sign Up</button>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
