import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

/**
 * Same-origin session bridge for the admin portal.
 *
 * The backend issues a provider JWT. The browser must not keep that token in
 * JavaScript-readable storage, so we immediately exchange it for an httpOnly
 * `provider_token` cookie scoped to the admin origin. The admin proxy reads this
 * cookie to guard page routes, and the pass-through route attaches it as a
 * Bearer token when calling the backend.
 */
const COOKIE_NAME = 'provider_token';
const MAX_AGE = 7 * 24 * 60 * 60;

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

function cookieOptions() {
  return {
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
  };
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const token = body?.token;
  const remember = body?.remember !== false;
  if (!token || typeof token !== 'string') {
    return NextResponse.json({ error: 'Provider token is required.' }, { status: 400 });
  }

  const secret = getSecret();
  if (!secret) {
    console.error('[admin/session] JWT_SECRET is missing or shorter than 32 characters.');
    return NextResponse.json({ error: 'Server misconfiguration.' }, { status: 500 });
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(token, secret));
  } catch {
    return NextResponse.json({ error: 'Invalid or expired provider token.' }, { status: 401 });
  }

  if (payload.type !== 'provider') {
    return NextResponse.json({ error: 'Provider token required.' }, { status: 403 });
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(COOKIE_NAME, token, {
    ...cookieOptions(),
    ...(remember ? { maxAge: MAX_AGE } : {}),
  });
  return res;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

/** True only when the backend says this token no longer works. */
async function isTokenRefused(token) {
  try {
    const res = await fetch(`${API_BASE}/api/provider/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    return res.status === 401 || res.status === 403;
  } catch {
    return false; // backend unreachable: that says nothing about the login
  }
}

/**
 * Sign out. With ?ifInvalid=1 the cookie is only cleared when its login really
 * stopped working: all tabs share the cookie, so a late 401 in one tab must not
 * erase a login just made in another.
 */
export async function DELETE(request) {
  if (request.nextUrl.searchParams.get('ifInvalid')) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (!token) return NextResponse.json({ signedOut: true });
    if (!(await isTokenRefused(token))) return NextResponse.json({ signedOut: false });
  }

  const res = NextResponse.json({ success: true, signedOut: true });
  res.cookies.set(COOKIE_NAME, '', { ...cookieOptions(), maxAge: 0 });
  return res;
}
