import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest } from '../lib/api';

export type CartItem = {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  productType: 'SIMPLE' | 'VARIANT';
  variantName: string | null;
  sku: string;
  imagePublicId: string | null;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  available: boolean;
  availability: string;
};

export type Cart = {
  id: string | null;
  items: CartItem[];
  itemCount: number;
  subtotalCents: number;
  currency: 'USD';
};

const EMPTY_CART: Cart = {
  id: null,
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  currency: 'USD',
};

type CartContextValue = {
  cart: Cart;
  loading: boolean;
  error: string | null;
  addItem: (input: { productId: string; variantId?: string | null; quantity?: number }) => Promise<void>;
  updateItem: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  reload: () => Promise<void>;
};

const CartContext = createContext<CartContextValue>({
  cart: EMPTY_CART,
  loading: false,
  error: null,
  addItem: async () => {
    throw new Error('Cart is not ready.');
  },
  updateItem: async () => {
    throw new Error('Cart is not ready.');
  },
  removeItem: async () => {
    throw new Error('Cart is not ready.');
  },
  clearCart: async () => {
    throw new Error('Cart is not ready.');
  },
  reload: async () => {},
});

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const result = await apiRequest<Cart>('/cart');
      setCart(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the cart.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const addItem = useCallback(
    async (input: { productId: string; variantId?: string | null; quantity?: number }) => {
      const result = await apiRequest<Cart>('/cart/items', {
        method: 'POST',
        body: {
          productId: input.productId,
          variantId: input.variantId ?? null,
          quantity: input.quantity ?? 1,
        },
      });
      setCart(result);
      setError(null);
    },
    [],
  );

  const updateItem = useCallback(async (itemId: string, quantity: number) => {
    const result = await apiRequest<Cart>(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: { quantity },
    });
    setCart(result);
    setError(null);
  }, []);

  const removeItem = useCallback(async (itemId: string) => {
    const result = await apiRequest<Cart>(`/cart/items/${itemId}`, { method: 'DELETE' });
    setCart(result);
    setError(null);
  }, []);

  const clearCart = useCallback(async () => {
    const result = await apiRequest<Cart>('/cart', { method: 'DELETE' });
    setCart(result);
    setError(null);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({ cart, loading, error, addItem, updateItem, removeItem, clearCart, reload }),
    [cart, loading, error, addItem, updateItem, removeItem, clearCart, reload],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
