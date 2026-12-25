/**
 * Where to go after signing in. The page asked for travels as ?next= in the
 * address, which anybody can write, so only this site's own pages are accepted.
 */
export const HOME_PATH = '/dashboard';

/** The asked page when it is one of ours, else the dashboard. */
export function safeNextPath(next) {
  if (typeof next !== 'string' || !next.startsWith('/')) return HOME_PATH;
  try {
    const base = 'http://this.site';
    const url = new URL(next, base);
    if (url.origin !== base || url.pathname.startsWith('//')) return HOME_PATH;
    if (url.pathname === '/' || /^\/(login|api)(\/|$)/.test(url.pathname)) return HOME_PATH;
    return url.pathname + url.search + url.hash;
  } catch {
    return HOME_PATH;
  }
}
