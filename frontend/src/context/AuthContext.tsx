import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { User } from '../lib/types';
import { authApi } from '../lib/api';

interface AuthState { user: User | null; loading: boolean; refresh: () => Promise<void>; signOut: () => Promise<void>; }
const AuthCtx = createContext<AuthState>({ user: null, loading: true, refresh: async () => {}, signOut: async () => {} });
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { user } = await authApi.me();
      setUser(user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const signOut = useCallback(async () => {
    await authApi.logout().catch(() => {});
    setUser(null);
  }, []);

  return <AuthCtx.Provider value={{ user, loading, refresh, signOut }}>{children}</AuthCtx.Provider>;
}
