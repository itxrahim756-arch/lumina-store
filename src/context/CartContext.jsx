import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';
import {
  cartCount,
  cartReducer,
  cartSubtotal,
  normalizeCartItems,
} from '../lib/cart.js';

const STORAGE_KEY = 'lumina.cart.v1';
const CartContext = createContext(null);

function readStoredCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [] };
    return { items: normalizeCartItems(JSON.parse(raw)) };
  } catch {
    return { items: [] };
  }
}

export function CartProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, undefined, readStoredCart);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart.items));
    } catch {
      // Cart still works for this tab when storage is blocked.
    }
  }, [cart.items]);

  const addItem = useCallback((product, quantity = 1) => {
    dispatch({
      type: 'add',
      item: {
        id: product.id,
        name: product.name,
        price: product.salePrice,
        imageUrl: product.imageUrl,
        stock: product.quantity,
      },
      quantity,
    });
  }, []);

  const setQuantity = useCallback((id, quantity) => {
    dispatch({ type: 'setQuantity', id, quantity });
  }, []);

  const removeItem = useCallback((id) => {
    dispatch({ type: 'remove', id });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'clear' });
  }, []);

  const count = useMemo(() => cartCount(cart.items), [cart.items]);
  const subtotal = useMemo(() => cartSubtotal(cart.items), [cart.items]);

  const value = useMemo(
    () => ({
      items: cart.items,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      count,
      subtotal,
      open,
      setOpen,
    }),
    [cart.items, addItem, setQuantity, removeItem, clearCart, count, subtotal, open]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
