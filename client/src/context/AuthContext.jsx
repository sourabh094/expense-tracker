import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axios';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);
  const { setTheme } = useTheme();

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('ledgerly_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      const fetched = res.data.user;
      setUser(fetched);
      if (fetched?.theme) {
        setTheme(fetched.theme);
      }
      return fetched;
    } catch {
      localStorage.removeItem('ledgerly_token');
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('ledgerly:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('ledgerly:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('ledgerly_token', res.data.token);
    setUser(res.data.user);
    if (res.data.user?.theme) {
      setTheme(res.data.user.theme);
    }
    bumpDataVersion();
    return res.data;
  };

  const register = async ({ name, email, password, initialBalance, currency }) => {
    const res = await api.post('/auth/register', {
      name,
      email,
      password,
      initialBalance,
      currency,
    });
    localStorage.setItem('ledgerly_token', res.data.token);
    setUser(res.data.user);
    bumpDataVersion();
    return res.data;
  };

  const logout = useCallback(() => {
    localStorage.removeItem('ledgerly_token');
    setUser(null);
    bumpDataVersion();
  }, [bumpDataVersion]);

  const updateUserSummary = useCallback((balanceSummary) => {
    setUser((prev) => (prev ? { ...prev, balanceSummary } : prev));
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        currency: user?.currency || 'INR',
        dataVersion,
        bumpDataVersion,
        login,
        register,
        logout,
        refreshUser,
        updateUser,
        updateUserSummary,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
