# TiniTracker — Admin Dashboard (`tinitracker-admin`)

> The provider-facing Next.js admin panel for managing the TiniTracker SaaS platform.

---

## Overview

`tinitracker-admin` is the internal admin dashboard used by TiniTracker staff to manage hospitals, subscriptions, providers, reports, and platform-wide settings. It communicates exclusively with the `tinitracker-next` backend via its `/api/provider/*` REST API.

> **Note:** Although this app has no database connection of its own, it **does** require a `JWT_SECRET` environment variable (see below). It uses a Next.js server-side session bridge so that provider JWT tokens are stored in httpOnly cookies — never exposed to `localStorage`.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| HTTP Client | Axios (with auth interceptor in `lib/api.js`) |
| Auth | httpOnly Cookie (`provider_token`) set via `/api/session` route |
| Session bridge | `app/api/session/route.js` — exchanges JWT for httpOnly cookie |
| API proxy | `app/api/provider/[...path]/route.js` — reads cookie, adds `Authorization: Bearer` header server-side |
| Styling | Vanilla CSS (design system in `app/globals.css`) |
| Icons | Inline SVG + emoji |

---

## Project Structure

```
tinitracker-admin/
├── app/
│   ├── api/
│   │   ├── session/route.js        # POST: set/clear provider_token httpOnly cookie
│   │   └── provider/[...path]/     # Transparent proxy → tinitracker-next /api/provider/*
│   ├── layout.js               # Root layout (AppProviders, fonts)
│   ├── globals.css             # Full design system (tokens, components, utilities)
│   ├── page.js                 # Root redirect → /dashboard
│   ├── login/                  # Provider admin login page
│   ├── dashboard/              # Platform overview (KPIs, revenue, activity)
│   ├── hospitals/              # Hospital list + [id] detail/edit page
│   │   └── [id]/               # Hospital detail with subscription management
│   ├── subscriptions/          # Subscription plans + upgrade request approvals
│   ├── admins/                 # Provider admin account management
│   ├── users/                  # Cross-hospital user view
│   ├── payments/               # Payment records + revenue charts
│   ├── reports/                # Export reports (CSV)
│   ├── announcements/          # Platform-wide broadcast announcements
│   ├── logs/                   # Audit activity logs
│   └── settings/               # Platform settings (branding, features, limits)
├── components/
│   ├── AdminLayout.jsx         # Sidebar + Topbar shell for authenticated pages
│   ├── AppProviders.jsx        # Client-side providers wrapper
│   ├── Sidebar.jsx             # Navigation sidebar with active state
│   ├── Topbar.jsx              # Header with search, notifications, profile
│   ├── GlobalSearchModal.jsx   # ⌘K global search across hospitals/users
│   └── CreateHospitalModal.jsx # Modal form for creating a new hospital
├── lib/
│   ├── api.js                  # Axios instance with base URL + credential mode
│   └── auth.js                 # Provider auth helpers (login, logout, session check)
├── public/                     # Static assets
├── .env.local                  # ⛔ Local config (gitignored)
├── .env.example                # ✅ Safe template (committed)
└── .gitignore
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- `tinitracker-next` running on `http://localhost:3000`

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

```bash
cp .env.example .env.local
# Edit .env.local — set JWT_SECRET to the same value used in tinitracker-next
```

### 3. Start the dev server

```bash
npm run dev        # Starts on http://localhost:3001
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | ✅ | URL of the `tinitracker-next` backend (e.g. `http://localhost:3000`) |
| `JWT_SECRET` | ✅ | **Must match** the `JWT_SECRET` in `tinitracker-next`. Used by the session bridge to verify provider JWTs before setting the httpOnly cookie. |
| `CORS_ORIGIN` | ⚠️ | The admin app origin (e.g. `http://localhost:3001`). Add to `tinitracker-next`'s `CORS_ORIGIN` list so the backend accepts admin requests. |
| `PORT` | — | Dev server port (default: `3001`) |

> Provider admin credentials (`PROVIDER_ADMIN_EMAIL`, `PROVIDER_ADMIN_PASSWORD`) are defined **only** in `tinitracker-next`, not here.

---

## Authentication Flow

1. Admin enters credentials on `/login`
2. Admin app sends `POST /api/provider/auth/login` **through the local session bridge** (`/api/session`)
3. Session bridge (`app/api/session/route.js`) receives the JWT from the backend, verifies it with `JWT_SECRET`, and stores it in a **httpOnly `provider_token` cookie** — never exposed to JavaScript
4. Subsequent API calls go through `app/api/provider/[...path]/route.js`, which reads the cookie server-side, attaches `Authorization: Bearer <token>`, and proxies the request to `tinitracker-next`
5. On 401, the interceptor in `lib/api.js` clears the session and redirects to `/login`

> **Why no localStorage?** Storing JWTs in `localStorage` is vulnerable to XSS. The httpOnly cookie approach means the token is never accessible from client-side JavaScript.

---

## Pages

| Route | Description |
|---|---|
| `/login` | Provider admin authentication |
| `/dashboard` | Platform KPIs, revenue chart, recent activity |
| `/hospitals` | All registered hospitals (search `?search=`, filter, create) |
| `/hospitals/[id]` | Hospital detail — subscription, settings, staff |
| `/subscriptions` | Active subscriptions + pending upgrade requests (search `?search=`) |
| `/admins` | Provider admin account management (create, edit, block) |
| `/users` | All users across all hospitals (search `?search=`) |
| `/payments` | Payment history and revenue breakdown |
| `/reports` | Export data as CSV (patients, users, payments) |
| `/announcements` | Broadcast messages to hospital feeds |
| `/logs` | Audit log viewer with filters |
| `/settings` | Platform-wide settings (trial period, plan prices, registration gate) |

---

## Known Limitations

- **No own API routes for data** — this app proxies all data calls through `app/api/provider/[...path]` to `tinitracker-next`. It has no DB, no ORM, and no direct data access.
- **Dead middleware code** — `middleware.js` (rate limiting, CSRF, proxy CORS headers) is never triggered for data routes since those go through the Next.js proxy handler, not a standalone Express proxy. It is kept for reference but has no production effect.
- **Settings UI** — The `/settings` page shows platform-wide toggles. Only those backed by real `PlatformSetting` rows in `tinitracker-next` take effect. SMS fallback, WhatsApp engine toggle, and audit toggle are UI-only placeholders.

---

## Security Notes

- **`JWT_SECRET` required** — without it, the session bridge cannot verify tokens and all logins will fail
- **httpOnly cookie** — the `provider_token` cookie has `HttpOnly; SameSite=Strict; Secure` flags in production
- All `console.error` calls log only `.message` strings — never raw Axios error objects (which can expose auth headers)
- `.env.local` is gitignored; `.env.example` contains no sensitive values
- CORS is handled server-side in `tinitracker-next`; add the admin origin to its `CORS_ORIGIN`
