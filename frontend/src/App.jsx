import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/common/Navbar';
import ProtectedRoute from './components/common/ProtectedRoute';
import SellerRoute from './components/common/SellerRoute';
import AddProductPage from './pages/AddProductPage';
import CartPage from './pages/CartPage';
import CustomerDetailPage from './pages/CustomerDetailPage';
import CustomersPage from './pages/CustomersPage';
import MyOrdersPage from './pages/MyOrdersPage';
import CheckoutPage from './pages/CheckoutPage';
import LoginPage from './pages/LoginPage';
import ProductDetailPage from './pages/ProductDetailPage';
import ProductListingPage from './pages/ProductListingPage';
import SignupPage from './pages/SignupPage';

export default function App() {
  return (
    <>
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/"           element={<ProductListingPage />} />
          <Route path="/login"      element={<LoginPage />} />
          <Route path="/signup"     element={<SignupPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />

          {/* Protected routes — redirect to /login if not authenticated */}
          <Route path="/my-orders"   element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
          <Route path="/cart"        element={<ProtectedRoute><CartPage /></ProtectedRoute>} />
          <Route path="/checkout"    element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
          <Route path="/add-product"      element={<SellerRoute><AddProductPage /></SellerRoute>} />
          <Route path="/customers"         element={<SellerRoute><CustomersPage /></SellerRoute>} />
          <Route path="/customers/:id"     element={<SellerRoute><CustomerDetailPage /></SellerRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
