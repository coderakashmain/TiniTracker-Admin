import { NextResponse } from 'next/server';

/**
 * Server-side pass-through to the tinitracker-next provider API.
 *
 * Why: the provider JWT lives in an httpOnly cookie and is therefore not
 * readable by client JavaScript. The admin client calls this same-origin route,
 * which attaches the token as an Authorization header server-side. This also
 * lets the admin session survive page reloads without persisting the token.
 */
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

async function forward(request, context) {
  const { path } = await context.params;
  const segments = Array.isArray(path) ? path : (path ? [path] : []);

  // Reject path traversal / malformed segments before building the upstream URL.
  if (segments.some((seg) => !seg || seg === '.' || seg === '..' || seg.includes('/') || seg.includes('\\'))) {
    return NextResponse.json({ error: 'Invalid provider API path.' }, { status: 400 });
  }

  const suffix = segments.join('/');

  // Login is the only public provider endpoint: it must be reachable before a
  // provider_token cookie exists.
  const isPublicLogin = suffix === 'auth/login';

  const token = request.cookies.get('provider_token')?.value;
  if (!token && !isPublicLogin) {
    return NextResponse.json({ error: 'Provider authentication required.' }, { status: 401 });
  }

  const target = new URL(`${API_BASE}/api/provider/${suffix}`);
  target.search = new URL(request.url).search;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  headers.set('accept', request.headers.get('accept') || 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  // Tell the backend who is really asking (proxy.js worked it out), so one person's
  // wrong passwords don't count for every admin.
  const visitorIp = process.env.TRUST_PROXY === 'true' && request.headers.get('x-client-ip');
  if (visitorIp) headers.set('x-forwarded-for', visitorIp);

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
    cache: 'no-store',
  };
  if (!['GET', 'HEAD'].includes(request.method)) {
    init.body = await request.arrayBuffer();
  }

  let upstream;
  try {
    upstream = await fetch(target, init);
  } catch (err) {
    console.error('[admin/provider proxy] Upstream request failed:', err.message);
    return NextResponse.json({ error: 'Upstream API unavailable.' }, { status: 502 });
  }

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get('content-type');
  if (upstreamType) responseHeaders.set('content-type', upstreamType);
  const disposition = upstream.headers.get('content-disposition');
  if (disposition) responseHeaders.set('content-disposition', disposition);

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
  forward as HEAD,
};
