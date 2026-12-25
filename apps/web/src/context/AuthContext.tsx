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

export type Customer = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
};

type AuthContextValue = {
  customer: Customer | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<Customer>;
  register: (input: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) => Promise<Customer>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  customer: null,
  loading: false,
  login: async () => {
    throw new Error('Not ready.');
  },
  register: async () => {
    throw new Error('Not ready.');
  },
  logout: async () => {},
  reload: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const result = await apiRequest<{ customer: Customer }>('/auth/me');
      setCustomer(result.customer);
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiRequest<{ customer: Customer }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setCustomer(result.customer);
    return result.customer;
  }, []);

  const register = useCallback(
    async (input: { email: string; password: string; firstName?: string; lastName?: string }) => {
      const result = await apiRequest<{ customer: Customer }>('/auth/register', {
        method: 'POST',
        body: input,
      });
      setCustomer(result.customer);
      return result.customer;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setCustomer(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ customer, loading, login, register, logout, reload }),
    [customer, loading, login, register, logout, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
