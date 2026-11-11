import axios from 'axios';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

/**
 * All admin API traffic goes through the same-origin pass-through at
 * /api/provider/*. That route reads the httpOnly provider_token cookie and
 * attaches it as a Bearer token server-side, so no token ever lives in JS.
 */
const api = axios.create({
  baseURL: '/api/provider',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
  withCredentials: true,
});

const LEGACY_KEYS = [
  'provider_token',
  'provider_admin',
  'provider_admin_token',
  'provider_admin_user',
];

export function clearLegacySession() {
  if (typeof window === 'undefined') return;
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
}

function invalidateSession() {
  clearLegacySession();
  if (typeof window === 'undefined') return Promise.resolve();
  // Clear the httpOnly cookie before navigating, otherwise the proxy would
  // bounce /login back to /dashboard using the still-valid cookie.
  return fetch('/api/session', { method: 'DELETE', credentials: 'include' }).catch(() => {});
}

function isSessionInvalid(error) {
  const status = error.response?.status;
  if (status === 401) return true;
  if (status !== 403) return false;

  const message = String(
    error.response?.data?.error || error.response?.data?.message || ''
  );
  return /suspend|block|forbidden|unauthor|expired|provider token/i.test(message);
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined') {
      if (isSessionInvalid(error) && !window.location.pathname.startsWith('/login')) {
        invalidateSession().finally(() => {
          window.location.href = '/login?expired=1';
        });
      }
    }
    return Promise.reject(error);
  }
);

export { api, API_BASE };
export default api;
