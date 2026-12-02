# Technology Stack & Implementation Patterns — SPBE Diskominfo

**Last Updated:** December 2, 2026 (Audit READ-ONLY)  
**Inclusion:** auto (applies to all contexts unless explicitly matched)

---

## Stack Teknologi

### **Runtime & Framework**

| Layer | Technology | Version | Notes |
|-------|-----------|---------|-------|
| **JavaScript Runtime** | Node.js | 24 (from CI) | Via pnpm 11 in GitHub Actions |
| **Framework** | Next.js | 16.4.6 | App Router; breaking changes from traditional Next.js — read `node_modules/next/dist/docs/` |
| **React** | React, React DOM | 19.2.8 | Server Components (RSC) + Server Actions |
| **TypeScript** | TypeScript | ^5 | Strict mode, ES2017 target, bundler moduleResolution |
| **Package Manager** | pnpm | 11 (inferred from CI) | Monorepo workspace, security patch overrides |

### **Backend & Database**

| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| **Database Driver** | pg (node-postgres) | 8.23.0 | Parameterized queries, connection pooling |
| **Database Server** | PostgreSQL | Managed (Supabase) | Schema + 31 migrations, 45 tables |
| **Pool Config** | pg.Pool | — | Max 10 connections, 30s idle timeout, 30s statement timeout |
| **SSL/TLS** | DATABASE_CA env var | — | Server certificate verification (Supabase root cert in production) |
| **Authentication** | NextAuth | 5.0.0-beta.32 | Credentials provider (email/password), JWT + session table |
| **Password Hashing** | bcryptjs | 3.0.3 | Cost 12, automatic rehash on login if needed |
| **Schema Validation** | Zod | 4.6.7 | Server-side input validation, Zod schemas in actions |

### **Frontend & UI**

| Component | Library | Version | Purpose |
|-----------|---------|---------|---------|
| **UI Components** | shadcn/ui (Radix UI) | radix-ui 1.6.7 | Button, Dialog, Form, Table, Badge, etc |
| **CSS Framework** | Tailwind CSS | 4 | PostCSS, design tokens, responsive utilities |
| **Icons** | Hugeicons React | 1.1.10 | Icon component wrapper via `components/icon.tsx` |
| **Form State** | React Hook Form | (inferred) | Likely used in CMS forms + components/cms |
| **Notifications** | Sonner | 2.0.8 | Toast notifications with custom styling |
| **Command/Search** | cmdk | 1.1.1 | Keyboard command palette (inferred from components) |
| **Class Utilities** | clsx, tailwind-merge | 2.1.1, 3.6.0 | Dynamic class composition |

### **Animation & Motion**

| Library | Version | Usage |
|---------|---------|-------|
| **GSAP** | 3.15.0 | Micro-interactions, timeline animations, ScrollTrigger |
| **@gsap/react** | 2.1.2 | useGSAP hook for React components |
| **AOS** | 2.3.4 | Declarative scroll reveal (`data-aos="fade-blur"`) |
| **anime.js** | 4.5.0 | SVG animations, text effects (WordStagger) |
| **Swiper** | 14.3.0 | Carousels, StatRow (stat cards carousel) |
| **Lottie React** | 3.1.2 | Illustrations, loaders, empty states (.lottie files) |

### **Data Visualization**

| Library | Version | Usage |
|---------|---------|-------|
| **Chart.js** | 4.5.1 | BarChart, DoughnutChart, Sparkline |
| **react-chartjs-2** | 5.3.1 | React wrapper for Chart.js |

### **Document Processing**

| Library | Version | Usage |
|---------|---------|-------|
| **XLSX (SheetJS)** | 0.20.3 (tarball from CDN) | Excel import/export, template matching |
| **fflate** | 0.8.3 | ZIP archive decompression (import package) |

### **Real-time & External Services**

| Service | Library | Version | Purpose |
|---------|---------|---------|---------|
| **Real-time Sync** | Pusher | 5.3.4 | Server-side channel broadcast |
| **Pusher Client** | pusher-js | 8.6.0 | Client-side WebSocket subscription + router.refresh |
| **AI Suggestions** | Google Gemini API | (env var) | Optional: `GEMINI_API_KEY` activates AI suggestions (30/user/hour quota) |

### **Build & Development**

| Tool | Version | Purpose |
|------|---------|---------|
| **ESLint** | 9 | Linting (eslint-config-next) |
| **tsx** | 4.23.15 | TypeScript script runner (seed, migration, admin scripts) |
| **Tailwind CSS** | 4 | PostCSS config with autoprefixer |
| **shadcn CLI** | 4.22.1 | Add shadcn components (`pnpm dlx shadcn@latest add`) |

### **Environment & Hosting (Inferred)**

| Component | Service | Notes |
|-----------|---------|-------|
| **Database Hosting** | Supabase PostgreSQL | Referenced in db.ts, migrate.mjs (pooler, SSL config) |
| **Application Hosting** | Vercel | Referenced in security-testing.md, next.config.ts |
| **Real-time Service** | Pusher | External WebSocket provider |
| **AI Service** | Google Gemini API | Optional, activated via GEMINI_API_KEY |

---

## Architecture Patterns

### **1. App Router & Routing**

**Pattern:** Next.js 16.4.6 App Router

```
app/
  (public)/              # Route group: public (read-only)
  cms/                   # Route group: authenticated
  api/                   # API routes (auth, export)
  layout.tsx             # Root layout
  page.tsx               # Root page
```

**Key Routes:**
- `/(public)/proses-bisnis`, `/layanan`, `/data`, `/aplikasi`, `/infrastruktur`, `/keamanan`, `/integrasi`, `/katalog`, `/peta-rencana` → Public dashboards
- `/cms/[domain]` → CMS domain management
- `/cms/pengaturan` → Settings
- `/cms/impor` → Import wizard
- `/cms/gap-analysis`, `/cms/peta-rencana` → Under development
- `/login` → Credential provider login
- `/akun/sandi`, `/akun/sesi` → Account management
- `/design-system` → UI showcase (dev-only in production)
- `/api/auth/*` → NextAuth routes
- `/api/export/*` → Export endpoints
- `/api/proses-bisnis/*` → API endpoints (if any)

**Loading & Error Handling:**
- Each segment has `loading.tsx` for streaming UI
- Error boundaries: `error.tsx` per segment, global error handler
- 404: `not-found.tsx`
- Root layout wraps with auth context + design system shell

### **2. Server Components & Server Actions**

**Default:** Server Components (no "use client" unless needed)

**Client Components:**
- Form inputs, filters, modals, animations ("use client")
- Minimal state; server-side data fetching only

**Server Actions:** Entry points for all mutations
- Located in `app/actions/` (auth, akun) and `app/cms/*/actions.ts` (domain-specific)
- Arguments validated via Zod schemas (throws if invalid)
- Calls `currentActor()` for authorization checks
- Database operations via repository layer
- Returns typed result or throws error
- `revalidatePath()` or `revalidateTag()` after mutations

**Example Flow:**
```typescript
// In app/cms/proses-bisnis/actions.ts
export async function createProbis(data: CreateProbisInput) {
  const parsed = ProbisSchema.parse(data);  // Zod validation
  const actor = await currentActor();         // Auth + permission reload
  
  if (!can.create(actor)) throw new Error("Unauthorized");
  
  const result = await repo.createProbis(actor, parsed);
  revalidatePath('/cms/proses-bisnis');
  return result;
}
```

### **3. Repository & Database Access**

**Pattern:** Hand-written parameterized queries (no ORM)

**Location:** `lib/[domain]/repo.ts`, `lib/security/`, `lib/pengguna/`

**Query Construction:**
```typescript
export async function getProbisRecord(actor: Actor, id: string) {
  const pool = getDb();
  const opdScope = can.readAll(actor) ? null : actor.opdId;
  
  const { rows } = await pool.query<ProbisRecord>(
    `SELECT ... FROM process_businesses 
     WHERE id = $1 AND (opd_id IS NULL OR opd_id = $2)`,
    [id, opdScope]  // Parameterized
  );
  return rows[0] ?? null;
}
```

**Key Principles:**
- Parameterized queries (prevent SQL injection)
- OPD-scoped filtering at query level
- Error handling (throws on DB error)
- Transaction support (`BEGIN ... COMMIT`) for multi-step operations
- Connection pooling via `getDb()`

### **4. Authentication & Authorization**

**Authentication (NextAuth):**
- Credentials provider (email/password)
- JWT strategy + server-side session table (tabel `sessions`)
- Session validation on every CMS request (effectiveness reloaded from DB)
- Cookie: `__Host-spbe.sid` (secure, httpOnly, sameSite=lax) in production

**Authorization (RBAC):**
- 9 built-in roles + custom roles
- 24 permission catalog
- `lib/permissions.ts` defines `can.*` checks
- `lib/access.ts` provides `currentActor()` + `sessionActor()` context
- Permission re-fetched on every request (not cached from JWT)

**Rate Limiting:**
- 5 login attempts per account+IP per 15 min
- 20 login attempts per IP per 15 min
- 50 login attempts per account per 1 hour
- Constant-time response for unknown email (hash dummy always)

**Session Management:**
- Absolute max age: 12 hours (8h lifetime + 4h max extension)
- Idle timeout: 30 minutes
- Session revocation on logout or password change
- `password_changed_at` vs JWT timestamp check for forced re-auth

### **5. Validation & Error Handling**

**Input Validation:**
- All server action inputs validated via Zod schemas
- Schema definitions in `lib/[domain]/schema.ts`
- Throws `ZodError` if invalid; caught by error boundary

**Database Errors:**
- Repository layer throws descriptive errors
- Action layer catches, logs, re-throws user-friendly message
- CMS error boundary displays as toast or error page

**Client-side Error Handling:**
- Toast notifications (Sonner)
- Try-catch in Server Actions
- Graceful degradation (optional features)

### **6. Caching & Invalidation**

**Next.js Caching:**
- `revalidatePath(path)` → Invalidate all pages matching path
- `revalidateTag(tag)` → Invalidate pages tagged with tag (if used)
- Server Components cache by default (time-based or on-demand revalidation)

**Example:**
```typescript
await repo.updateProbis(...);
revalidatePath('/cms/proses-bisnis');       // Invalidate CMS list
revalidatePath('/(public)/proses-bisnis');  // Invalidate portal
```

**Real-time Updates (Pusher):**
- Action broadcasts message to Pusher channel (optional)
- Client-side subscriber calls `router.refresh()` to revalidate
- Enables collaborative multi-user updates

### **7. Import/Export**

**Export:**
- Domain-specific XLSX templates with query-to-cell mapping
- Query `status = 'approved'` for portal export; include all statuses for CMS
- API endpoint: `GET /api/export/[domain]?period=...`
- Response: XLSX file with Content-Disposition

**Import:**
- Upload XLSX or ZIP (paket arsitektur = ZIP folder)
- Parse file + detect sheet/workbook structure
- Match sheet names to domain + field names to columns
- Validate rows via Zod (domain schema)
- Match references (probis by ID/name, RAB by code, etc)
- Atomic transaction: all-or-nothing insert (rollback on error)
- Limitation: Zip max 1000 entries, 100 MB; magic bytes check for .xlsx/.zip

**Reference Linkage (Import):**
- Proses Bisnis → RAB code matched to rab_references
- Layanan → RAL code, RAB L2 code matched
- Data → RAD code matched
- Aplikasi → RAA code matched
- Infrastruktur → RAI code matched
- Security links → Kode kegiatan or fallback to name matching

### **8. Realtime Collaboration (Pusher)**

**Server-side:**
```typescript
import { Pusher } from 'pusher';
const pusher = new Pusher({ appId, key, secret, cluster });
await pusher.trigger('probis-channel', 'update', { id, name, ... });
```

**Client-side:**
```typescript
import Pusher from 'pusher-js';
const pusher = new Pusher(NEXT_PUBLIC_PUSHER_KEY, { cluster });
const channel = pusher.subscribe('probis-channel');
channel.bind('update', () => {
  router.refresh();  // Revalidate server-side
});
```

---

## Security & Access Control

### **1. Authentication**

- **Method:** NextAuth 5.0.0-beta.32 Credentials provider
- **Credentials:** Email + Password + Period (architecture period)
- **Storage:** `users` table (email, password_hash, role, opd_id, active)
- **Demo Mode:** Demo superadmin in dev-only (no database needed)

### **2. Password Security**

- **Hashing:** bcryptjs, cost 12
- **Policy:** ≥12 characters, huruf+angka, bukan nama/email/sandi umum
- **Lifecycle:**
  - New account: temporary password (admin-generated)
  - First login: **wajib ganti sandi** (not just optional)
  - Change password: verify old password, 5 attempts/15 min rate limit
  - Automatic rehash: Hash cost < 12 upgraded silently on login
- **Audit:** `auth_events` table logs login/logout/password-change/reset

### **3. Session Management**

- **Strategy:** JWT + server-side session table
- **Storage:** `sessions` table (id, user_id, sid, ip, user_agent, idle_at, revoked_at)
- **Lifetime:** 12 hours absolute, 30 minutes idle
- **Revocation:** Logout or password change → `UPDATE sessions SET revoked_at = NOW()`
- **Re-auth:** Saat password diubah, JWT lama tetap berlaku sampai expired; pagar: `sessionAccess()` cek `password_changed_at` vs JWT timestamp
- **Cookie:** `__Host-spbe.sid` (secure, httpOnly, sameSite=lax) di production

### **4. Authorization & RBAC**

- **Roles:** 9 built-in + custom
- **Permissions:** 24 catalog (create, verify.[domain], validate, etc)
- **Assignment:** Per-role in `lib/permissions.ts` (built-in); custom grants in `users_access` table
- **Checks:** `can.*()` predicates; permission reloaded from DB per request
- **OPD Scoping:** User without `readAll` → locked to own OPD
- **Period Scoping:** Only superadmin can edit non-active periods

### **5. CSRF Protection**

- **Method:** Cross-site request check in `proxy.ts` (middleware)
- **Check:** Origin header validation (compare to host)
- **Coverage:** All POST/PUT/DELETE, not GET
- **Fallback:** Tanpa Origin header → reject (browser modern always sends)

### **6. Content Security Policy (CSP)**

**Header:**
```
Content-Security-Policy: 
  default-src 'self'
  script-src 'self' 'unsafe-inline'
  style-src 'self' 'unsafe-inline'
  img-src 'self' blob: data:
  font-src 'self' data:
  connect-src 'self' wss://*.pusher.com https://*.pusher.com
  worker-src 'self' blob:
  object-src 'none'
  base-uri 'self'
  form-action 'self'
  frame-ancestors 'none'
```

**Notes:**
- `script-src 'unsafe-inline'` necessary for Next.js RSC inline payload
- External scripts blocked (except Pusher)
- Nonce-less strategy allows caching by CDN

### **7. Other Security Headers**

| Header | Value | Purpose |
|--------|-------|---------|
| **HSTS** | `max-age=63072000; includeSubDomains; preload` | Force HTTPS for 2 years |
| **X-Frame-Options** | `DENY` | Prevent clickjacking (no framing) |
| **X-Content-Type-Options** | `nosniff` | Prevent MIME type sniffing |
| **Referrer-Policy** | `strict-origin-when-cross-origin` | Limit referrer leakage |
| **Permissions-Policy** | Disable camera, microphone, geolocation, payment, USB, etc | Restrict privileged APIs |
| **X-DNS-Prefetch-Control** | `off` | Disable DNS prefetch |
| **X-Robots-Tag** | `noindex, nofollow` | Unless `SITE_INDEXABLE=true` |

### **8. Data Upload Security**

- **ZIP Limits:** Max 1000 entries, 100 MB total, 3 nesting levels
- **Magic Bytes Check:** Verify XLSX (PK...header) and ZIP signatures
- **Parsing:** Use `fflate` for safe decompression
- **Validation:** Each row validated via Zod before insert

### **9. Rate Limiting**

- **Login:** 5/account+IP, 20/IP, 50/account per hour windows
- **Storage:** `rate_limits` table (key, counter, window)
- **Response:** Constant-time (hash dummy) for unknown email
- **Quota (AI):** 30 sugesti/user/jam (Gemini)

### **10. Audit & Logging**

- **Table:** `audit_events` (created_at, event, actor_id, email, ip)
- **Events:** login_success, login_failed, login_locked, logout, password_changed, password_reset, action (CMS)
- **Retention:** ⚠️ Not specified (requires DB policy definition)

---

## Database & Migration Strategy

### **Connection Pool**

```typescript
// lib/db.ts
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslConfig(),  // DATABASE_CA for Supabase
  max: 10,
  idleTimeoutMillis: 30_000,
  keepAlive: true,
  statement_timeout: 30_000
});
```

### **SSL/TLS**

- **Production:** `DATABASE_CA` (PEM root cert from Supabase) required; connection rejected if missing
- **Dev:** `DATABASE_CA` optional; unverified if missing
- **sslmode=disable:** Disables TLS (local/test only)

### **Migration Strategy**

**Runner:** `database/migrate.mjs`
- Reads `.env.local` or `DATABASE_URL` env
- Applies `schema.sql` only once (checks if `opd` table exists)
- Then applies migrations in `database/migrations/` in alphabetical order
- Tracks applied migrations in `schema_migrations` table
- Each migration = one transaction (all-or-nothing)

**Migrations (31 total):**
- `002–031` cover: probis CMS, referensi, OPD, periods, RAB/RAL/RAD/RAA/RAI, layanan/data/aplikasi/infrastruktur/keamanan CMS, roles, perf indexes, security hardening, password lifecycle, sessions, audit history, etc.

### **Seed Data**

**Schema Seed:** `database/seed.sql`
- Base referensi data (OPD, RAB/RAL/RAD/RAA/RAI Level 1–2 initial)

**Sample Data Scripts:**
- `pnpm seed:contoh` → 3,501 probis examples
- `pnpm seed:layanan` → ±460 layanan examples
- `pnpm seed:data` → Data examples
- `pnpm seed:aplikasi` → Aplikasi examples
- `pnpm seed:infrastruktur` → 10 komponen examples
- `pnpm seed:keamanan` → 7 kategori + linkages

**Reference Extraction:**
- `pnpm referensi:rab` → Regenerate RAB from Excel template
- `pnpm referensi:ral`, `:rad`, `:raa`, `:rai` → Similar

---

## Code Quality & Testing

### **Linting**

- **ESLint:** 9 (eslint-config-next)
- **Command:** `pnpm lint`
- **Ignores:** `.next`, `.next-strix`, `out`, `build`, `node_modules`

### **TypeScript**

- **Strict Mode:** Yes
- **Target:** ES2017
- **moduleResolution:** bundler
- **Alias:** `@/*` → repo root

### **Testing**

**Manual Testing:**
- Dev: `pnpm dev` → `http://localhost:3000`
- Build: `pnpm build` → Prod build check
- Security Scan: GitHub Actions `security-scan.yml` runs weekly

**Security Audit (Strix):**
- Local: `./scripts/strix/test-db.ps1` + `./scripts/strix/run.ps1`
- Preview: Strix against Vercel Preview (database uji only, not prod)
- Runs CodeQL, Semgrep, Gitleaks, ZAP, Nuclei

### **Dependency Management**

- **Lock File:** `pnpm-lock.yaml`
- **Security Patches:** `pnpm-workspace.yaml` overrides (sharp 0.35.5, source-map-js 1.2.2, brace-expansion ^1.1.21, ^5.0.12)
- **Audit:** `pnpm audit` (runs in CI)

---

## Deployment & Environment

### **Build Output**

- **Dist Dir:** `.next` (default) or `NEXT_DIST_DIR` env var
- **Build Command:** `pnpm build`
- **Start Command:** `pnpm start`
- **Dev Command:** `pnpm dev`

### **Environment Variables**

**Required (Mandatory):**
- `DATABASE_URL` — PostgreSQL connection string
- `AUTH_SECRET` — NextAuth secret (random ≥32 chars)
- `DATABASE_CA` — Supabase root cert (PEM format) in production

**Optional (Feature Toggle):**
- `AUTH_REQUIRED` — Set `false` for demo mode (dev-only); production defaults `true`
- `NODE_ENV` — `development` or `production`
- `GEMINI_API_KEY` — Google Gemini API key (enables AI suggestions)
- `NEXT_PUBLIC_PUSHER_KEY` — Pusher public key
- `PUSHER_APP_ID`, `PUSHER_SECRET`, `PUSHER_CLUSTER` — Pusher config (server-side)
- `SITE_PASSWORD` — HTTP Basic Auth password for dev/staging (not recommended production)
- `ALLOW_HTTP` — Allow non-HTTPS cookies locally (dev-only)
- `SITE_INDEXABLE` — Set `true` to allow indexing (default: noindex)
- `TRUST_PROXY` — Set `true` if behind reverse proxy (rate limit, IP detection)

**Not in Env:**
- `DATABASE_CA` only: certificate content (env-sensitive)
- Credentials: secrets stored in secrets manager (Vercel, CI/CD)

---

## Referensi Lanjut

- **Full Architecture Audit:** `docs/AUDIT_ARSITEKTUR_SPBE.md`
- **Security Testing Guide:** `docs/security-testing.md`
- **Security Findings:** `docs/laporan-keamanan.md`
- **Design System:** `docs/design-system.md`
- **Development Rules:** `AGENTS.md`
