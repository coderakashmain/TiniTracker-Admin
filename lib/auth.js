'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import api, { clearLegacySession } from './api';

const AuthContext = createContext({
  admin: null,
  isAuthenticated: false,
  loading: true,
  login: async () => {},
  logout: () => {},
});

export function AuthProvider({ children }) {
  const router = useRouter();
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore the session from the httpOnly cookie on every page load. The token
  // itself is never read by JavaScript; /auth/me is called through the
  // same-origin pass-through which attaches the cookie server-side.
  useEffect(() => {
    clearLegacySession();

    async function initAuth() {
      try {
        const res = await api.get('/auth/me');
        if (res.data?.admin) {
          setAdmin(res.data.admin);
        } else {
          setAdmin(null);
        }
      } catch (err) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          clearLegacySession();
          // Await cookie removal so the proxy cannot bounce the subsequent
          // /login navigation back to /dashboard using the stale cookie.
          try {
            await fetch('/api/session', { method: 'DELETE', credentials: 'include' });
          } catch { /* ignore */ }
        }
        setAdmin(null);
      } finally {
        setLoading(false);
      }
    }

    initAuth();
  }, []);

  const login = useCallback(async (email, password, remember = true) => {
    const res = await api.post('/auth/login', {
      email: email.trim().toLowerCase(),
      password,
    });

    const { token, admin: adminData } = res.data;
    if (!token) {
      throw new Error('No authentication token received');
    }

    // Exchange the JWT for a same-origin httpOnly cookie. The raw token is
    // never persisted in localStorage/sessionStorage.
    const sessionRes = await fetch('/api/session', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, remember }),
    });

    if (!sessionRes.ok) {
      throw new Error('Failed to establish a secure provider session');
    }

    setAdmin(adminData);
    return adminData;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/session', { method: 'DELETE', credentials: 'include' });
    } catch {
      /* clear client state even if the network call fails */
    }
    clearLegacySession();
    setAdmin(null);
    router.push('/login');
  }, [router]);

  return (
    <AuthContext.Provider value={{ admin, isAuthenticated: !!admin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
