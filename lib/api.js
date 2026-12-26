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

/**
 * After a refused request, clear the login cookie if it really stopped working.
 * Resolves to false when the browser still has a working login, for example one
 * made in another tab while this request was on its way.
 */
export async function clearInvalidSession() {
  clearLegacySession();
  try {
    const res = await fetch('/api/session?ifInvalid=1', { method: 'DELETE', credentials: 'include' });
    return !res.ok || (await res.json()).signedOut !== false;
  } catch {
    return true;
  }
}

function isSessionInvalid(error) {
  const status = error.response?.status;
  if (status === 401) return true;
  if (status !== 403) return false;

  const message = String(
    error.response?.data?.error || error.response?.data?.message || ''
  );
  // Only these two mean the login itself is no longer valid. Other refusals, such as
  // a superadmin-only action, are shown to the user instead.
  return /account suspended|provider token/i.test(message);
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined') {
      if (isSessionInvalid(error) && !window.location.pathname.startsWith('/login')) {
        clearInvalidSession().then((signedOut) => {
          if (!signedOut) return;
          const here = window.location.pathname + window.location.search;
          window.location.href = `/login?expired=1&next=${encodeURIComponent(here)}`;
        });
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Load every row of a list the server sends in pages. The lists are searched and
 * counted in the browser, so a single page would hide the older rows.
 */
export async function fetchAll(path, key, limit = 200) {
  const rows = new Map();
  for (let page = 1; page <= 500; page++) {
    const res = await api.get(path, { params: { page, limit } });
    const batch = res.data[key] || [];
    batch.forEach((row) => rows.set(row.id, row));
    // Shorter: the last page. Longer: this list isn't sent in pages at all.
    if (batch.length !== limit) break;
  }
  return [...rows.values()];
}

export { api, API_BASE };
export default api;
