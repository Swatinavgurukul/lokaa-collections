import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import cartService from '../services/cartService';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await cartService.getCart();
      setCart(data);
    } catch {
      // Non-critical — cart will be empty
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Sync cart whenever the logged-in user changes
  useEffect(() => {
    if (user) {
      fetchCart();
    } else {
      setCart(null); // clear cart state on logout
    }
  }, [user, fetchCart]);

  const addToCart = async (productId, quantity = 1) => {
    const updated = await cartService.addItem(productId, quantity);
    setCart(updated);
    return updated;
  };

  const updateItem = async (itemId, quantity) => {
    const updated = await cartService.updateItem(itemId, quantity);
    setCart(updated);
  };

  const removeItem = async (itemId) => {
    await cartService.removeItem(itemId);
    await fetchCart(); // re-fetch for accurate totals
  };

  const clearCart = async () => {
    await cartService.clearCart();
    setCart(null);
  };

  const cartCount = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <CartContext.Provider
      value={{ cart, loading, addToCart, updateItem, removeItem, clearCart, cartCount, fetchCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
