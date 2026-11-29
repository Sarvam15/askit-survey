# AskIT — AI Usage & Privacy Survey Platform

An interactive survey platform for collecting **AI Usage & Privacy** responses with a connected SVG completion path, one-response-per-roll-number enforcement, and a passcode-protected Owner Analytics Console.

- **Live Demo:** https://askit-survey.vercel.app
- **Repository:** https://github.com/Sarvam15/askit-survey

---

## Key Features

- **Interactive Landing Experience:** Choreographed opening curtain, 3D extruded pixel question mark, cursor-reactive particle orb, 3D padlock + tilted rolling ribbon, and scroll-linked geometric background patterns.
- **15-Question Connected Survey:** Hint-free, unbiased questions on AI usage and privacy with a smooth 60fps glowing SVG completion spine and a responsive floating progress bar.
- **One Submission Per Roll Number:** Enforced via normalized Roll Number (`TRIM` + uppercase) and first-party browser verification (`localStorage` token) backed by database-level partial unique indexes.
- **Owner Analytics Console:**
  - Server-side `scrypt` passcode verification with HMAC-SHA256 `HttpOnly` session cookies.
  - **5-attempt / 45-minute lockout** persisted in the database.
  - Live response distributions, daily trends, search/filter table, submission revocation/restoration with audit log, and CSV export.
- **Dual Storage Backend:** Uses **Supabase (PostgreSQL)** in production on Vercel, with automatic fallback to local **SQLite (`node:sqlite`)** for local development and tests.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Framer Motion, Lucide Icons, Recharts
- **Backend:** Express 5, Node.js (`node:sqlite` locally / `@supabase/supabase-js` in production), Vercel Serverless Functions (`api/[...path].js`)
- **Testing:** Vitest, Testing Library, Supertest, Playwright

---

## Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Locally (SQLite Fallback)
```bash
npm run dev
```
- Client runs on `http://localhost:5173` (proxying `/api` to `http://localhost:3001`).
- Or build and serve everything from Express:
```bash
npm run build
npm start
```
Then open `http://localhost:3001`.
- Default local dev Owner Console passcode (when `OWNER_PASSCODE_HASH` / `OWNER_PASSCODE` are unset): `survey-owner-2026`.

### 3. Run Tests & Typecheck
```bash
npm run lint
npm test
```

---

## Supabase & Vercel Deployment

### 1. Configure Supabase
1. Create a project in [Supabase](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `submissions`, `admin_auth_state`, and `audit_log`.
   - Enables Row Level Security (`RLS`) on all tables with zero public `anon` policies.

### 2. Set Environment Variables in Vercel
In **Vercel → Project Settings → Environment Variables**, add:

| Variable | Description |
| :--- | :--- |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` secret key (server-side only) |
| `SESSION_SECRET` | Random 64-character secret for signing Owner Console cookies |
| `OWNER_PASSCODE` *(or `OWNER_PASSCODE_HASH`)* | Your Owner Console passcode (required in production; no default fallback) |

### 3. Deploy
```bash
vercel --prod
```
Verify `/api/health` returns `{"ok":true,"storage":"supabase"}`.
