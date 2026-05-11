import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { apiUrl } from '@/lib/api';
import type { ScreenPermission } from '@/types/permissions';

export interface User {
  id: string;
  name: string;
  email: string;
  status: 'pending' | 'approved' | 'rejected' | 'inactive';
  role: 'user' | 'admin';
  role_id?: string | null;
  must_change_password?: boolean;
  permissions?: ScreenPermission[];
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  permissions: ScreenPermission[];
  can: (screen: string, action?: 'read' | 'write' | 'edit' | 'delete') => boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function resolvePermissions(user: User | null): ScreenPermission[] {
  if (!user) return [];
  if (user.role === 'admin') return []; // admin bypasses checks entirely
  return user.permissions ?? [];
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('auth_token');
    if (!storedToken) { setIsLoading(false); return; }

    fetch(apiUrl('/api/auth/me'), { headers: { Authorization: `Bearer ${storedToken}` } })
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then((userData: User) => {
        setToken(storedToken);
        setUser(userData);
      })
      .catch(() => localStorage.removeItem('auth_token'))
      .finally(() => setIsLoading(false));
  }, []);

  const login = (newToken: string, userData: User) => {
    localStorage.setItem('auth_token', newToken);
    setToken(newToken);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    setToken(null);
    setUser(null);
  };

  const permissions = resolvePermissions(user);

  const can = (screen: string, action: 'read' | 'write' | 'edit' | 'delete' = 'read'): boolean => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    const p = permissions.find(p => p.screen === screen);
    if (!p) return false;
    if (action === 'read')   return p.canRead;
    if (action === 'write')  return p.canWrite;
    if (action === 'edit')   return p.canEdit;
    if (action === 'delete') return p.canDelete;
    return false;
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, permissions, can, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
};
