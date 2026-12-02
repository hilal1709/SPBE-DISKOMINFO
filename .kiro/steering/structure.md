# Project Structure & Layering — SPBE Diskominfo

**Last Updated:** December 2, 2026 (Audit READ-ONLY)  
**Inclusion:** auto (applies to all contexts unless explicitly matched)

---

## Folder Structure Overview

```
SPBE-DISKOMINFO/
│
├── app/                                # Next.js App Router
│   ├── (public)/                       # Public route group (no auth required)
│   │   ├── proses-bisnis/              # Domain dashboard
│   │   │   ├── [id]/page.tsx           # Detail view
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx                # List/dashboard
│   │   ├── layanan/, data/, aplikasi/, infrastruktur/, keamanan/  # Same pattern
│   │   ├── integrasi/                  # Placeholder dashboard
│   │   ├── katalog/                    # Placeholder catalog
│   │   ├── peta-rencana/               # Roadmap public view
│   │   ├── layout.tsx                  # PublicShell (sidebar, auth wrapper)
│   │   ├── loading.tsx
│   │   ├── page.tsx                    # Home/landing page
│   │   └── template.tsx
│   │
│   ├── cms/                            # CMS route group (auth required)
│   │   ├── proses-bisnis/              # Domain CMS
│   │   │   ├── [id]/                   # Detail form & review
│   │   │   │   ├── actions.ts          # Domain-specific server actions
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── import/                 # Import component/page
│   │   │   ├── actions.ts              # CRUD actions
│   │   │   ├── loading.tsx
│   │   │   ├── page.tsx                # List/queue/dashboard
│   │   │   └── [id].tsx
│   │   │
│   │   ├── layanan/, data/, aplikasi/, infrastruktur/, keamanan/  # Same pattern per domain
│   │   │
│   │   ├── pengaturan/                 # Settings area
│   │   │   ├── periode/                # Manage architecture periods
│   │   │   ├── referensi/              # RAB/RAL/RAD/RAA/RAI management
│   │   │   │   ├── rab/, ral/, rad/, raa/, rai/  # Per-reference management
│   │   │   ├── pengguna/               # User management
│   │   │   ├── hak-akses/              # Permission management (Superadmin only)
│   │   │   ├── actions.ts
│   │   │   └── page.tsx
│   │   │
│   │   ├── impor/                      # Import wizard (multi-domain)
│   │   │   ├── actions.ts
│   │   │   └── page.tsx
│   │   │
│   │   ├── gap-analysis/               # Gap Analysis (under development)
│   │   │   ├── actions.ts
│   │   │   └── page.tsx
│   │   │
│   │   ├── peta-rencana/               # Roadmap management (under development)
│   │   │   ├── actions.ts
│   │   │   └── page.tsx
│   │   │
│   │   ├── segera/                     # Placeholder for future modules
│   │   │   └── [modul]/page.tsx
│   │   │
│   │   ├── actions.ts                  # Global CMS actions (batch ops, etc)
│   │   ├── existing-actions.ts         # Legacy/existing actions (deprecated?)
│   │   ├── workflow-actions.ts         # Workflow-specific actions (verify, validate)
│   │   ├── layout.tsx                  # CmsShell (theme, sidebar, permission check)
│   │   ├── loading.tsx
│   │   ├── page.tsx                    # CMS home/dashboard
│   │   ├── template.tsx
│   │   └── error.tsx
│   │
│   ├── akun/                           # Account management (auth required)
│   │   ├── sandi/                      # Change password
│   │   │   ├── actions.ts
│   │   │   └── page.tsx
│   │   └── sesi/                       # Manage sessions
│   │       ├── actions.ts
│   │       └── page.tsx
│   │
│   ├── api/                            # API endpoints
│   │   ├── auth/                       # NextAuth routes (auto-generated)
│   │   ├── export/                     # Export endpoints (CSV, XLSX)
│   │   │   ├── [domain]/route.ts       # GET /api/export/probis?period=...
│   │   │   └── route.ts
│   │   └── proses-bisnis/              # Domain-specific API (if any)
│   │       └── route.ts
│   │
│   ├── actions/                        # Root-level server actions
│   │   ├── auth.ts                     # Login, logout actions
│   │   └── akun.ts                     # Account actions (password, session)
│   │
│   ├── login/                          # Login page
│   │   ├── login-form.tsx              # Credential form component
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── design-system/                  # UI showcase (dev-only in production)
│   │   └── page.tsx
│   │
│   ├── .well-known/                    # Security metadata
│   │   └── security.txt/route.ts       # Security contact (RFC 9116)
│   │
│   ├── layout.tsx                      # Root layout (globals, auth, shell wrapper)
│   ├── globals.css                     # Design tokens, palet warna, shadow, radius
│   ├── manifest.ts                     # PWA manifest
│   ├── robots.ts                       # robots.txt
│   ├── sitemap.ts                      # sitemap.xml
│   ├── error.tsx                       # Global error boundary
│   ├── not-found.tsx                   # 404 page
│   ├── [metadata images]               # icon.svg, apple-icon.tsx, opengraph-image.tsx, twitter-image.tsx
│   └── favicon.ico
│
├── components/                         # UI & block components
│   ├── ui/                             # shadcn/ui components (auto-generated)
│   │   ├── button.tsx                  # Button (overridden: .loading + variant="teal")
│   │   ├── dialog.tsx                  # Dialog (blur overlay)
│   │   ├── form.tsx                    # React Hook Form adapter
│   │   ├── table.tsx                   # Data table
│   │   ├── badge.tsx                   # Badge (variants: success/warning/info/accent/alert)
│   │   ├── input.tsx, label.tsx, etc.
│   │   └── [...other shadcn components]
│   │
│   ├── blocks/                         # Application patterns
│   │   ├── data-table.tsx              # Reusable data table with pagination
│   │   ├── detail-dialog.tsx           # Detail modal dialog
│   │   ├── filter-bar.tsx              # Filter UI (faceted search)
│   │   ├── stat-card.tsx               # Stat widget (single metric)
│   │   ├── stat-row.tsx                # Carousel of stat cards (Swiper)
│   │   ├── treemap.tsx                 # Treemap visualization
│   │   ├── empty-state.tsx             # Empty state illustration
│   │   ├── status-tabs.tsx             # Status filter tabs
│   │   └── [other patterns]
│   │
│   ├── brand/                          # Branding
│   │   ├── logo.tsx                    # Logo + wordmark component
│   │   ├── logo-mark.tsx               # Logo symbol only
│   │   ├── logo-geometry.ts            # SVG geometry (Gapura Lapisan = 5 layer)
│   │   └── [icons]
│   │
│   ├── charts/                         # Data visualization
│   │   ├── bar-chart.tsx               # Chart.js bar wrapper
│   │   ├── doughnut-chart.tsx          # Chart.js doughnut wrapper
│   │   ├── sparkline.tsx               # Minimal chart
│   │   └── theme.ts                    # Chart color tokens
│   │
│   ├── motion/                         # Animation components
│   │   ├── gsap.tsx                    # useGSAP wrapper, ScrollTrigger
│   │   ├── aos.tsx                     # AOS initializer
│   │   ├── anime.ts                    # anime.js helpers (animate, stagger, splitText)
│   │   ├── count-up.tsx                # Animated number counter
│   │   ├── reveal.tsx                  # Reveal animation
│   │   └── loader.tsx                  # Lottie loader + CSS fallback
│   │
│   ├── illustrations/                  # Lottie & empty states
│   │   ├── [lottie].tsx                # Individual Lottie animations
│   │   ├── empty-state.tsx             # Composed empty state (illustration + text)
│   │   ├── success.tsx, error.tsx, etc.
│   │   └── build/                      # Build output from scripts/lottie/build.mjs
│   │
│   ├── layout/                         # Shell layouts
│   │   ├── public-shell.tsx            # Portal sidebar, header
│   │   ├── cms-shell.tsx               # CMS sidebar, header, theme wrapper
│   │   ├── sidebar.tsx                 # Shared sidebar component
│   │   ├── header.tsx
│   │   └── [layout patterns]
│   │
│   ├── dashboards/                     # Domain dashboards (high-level containers)
│   │   ├── probis-dashboard.tsx        # Proses Bisnis dashboard
│   │   ├── layanan-dashboard.tsx       # Layanan dashboard
│   │   ├── [...per-domain]
│   │   └── overview-dashboard.tsx      # Overview/ringkasan
│   │
│   ├── cms/                            # CMS-specific patterns
│   │   ├── form-*.tsx                  # Domain forms (FormProbis, FormLayanan, etc)
│   │   ├── review-queue.tsx            # Verification/validation queue UI
│   │   ├── import-wizard.tsx           # Import step-by-step UI
│   │   ├── batch-actions.tsx           # Bulk action toolbar
│   │   └── [cms patterns]
│   │
│   ├── probis/, layanan/, data/, aplikasi/, infrastruktur/, keamanan/, peta-rencana/, integrasi/
│   │   └── [Domain-specific components]
│   │       ├── probis-list.tsx
│   │       ├── probis-form.tsx
│   │       ├── probis-detail.tsx
│   │       └── [per-domain patterns]
│   │
│   ├── realtime/                       # Pusher integration
│   │   ├── channel-subscriber.tsx      # Subscribe to Pusher channel
│   │   ├── live-indicator.tsx          # Online/connected indicator
│   │   └── [realtime patterns]
│   │
│   ├── reference/                      # Reference management UI
│   │   ├── reference-tree.tsx          # Hierarki RAB/RAL/RAD/RAA/RAI
│   │   ├── version-history.tsx         # Version history UI
│   │   └── [reference patterns]
│   │
│   ├── seo/                            # SEO components
│   ├── opd/                            # OPD-specific components
│   ├── akun/                           # Account UI components
│   ├── icon.tsx                        # Hugeicons wrapper
│   └── loader.tsx                      # Global loader
│
├── lib/                                # Business logic & utilities
│   ├── probis/                         # Proses Bisnis domain logic
│   │   ├── reference.ts                # RAB reference, master data
│   │   ├── schema.ts                   # Zod schema (CreateProbis, UpdateProbis, etc)
│   │   ├── repo.ts                     # Database queries (getProbis, createProbis, etc)
│   │   ├── generate.ts                 # Generate contoh data
│   │   ├── import.ts                   # Import logic (XLSX parsing)
│   │   ├── export.ts                   # Export to XLSX
│   │   ├── rab-reference.json          # RAB master data snapshot
│   │   └── [...other probis logic]
│   │
│   ├── layanan/, data/, aplikasi/, infrastruktur/, keamanan/  # Same pattern per domain
│   │
│   ├── peta-rencana/                   # Roadmap / Peta Rencana
│   │   ├── schema.ts                   # Zod schema
│   │   ├── repo.ts                     # Queries
│   │   ├── muatan.ts                   # Muatan type definitions
│   │   └── [...logic]
│   │
│   ├── gap/                            # Gap Analysis
│   │   ├── schema.ts
│   │   ├── repo.ts
│   │   ├── rules.ts                    # Gap detection rules
│   │   └── [...logic]
│   │
│   ├── reference/                      # Versioned reference management
│   │   ├── versioned.ts                # Version engine (draft, publish, map)
│   │   ├── schema.ts                   # Reference schema
│   │   └── [...]
│   │
│   ├── security/                       # Security & auth
│   │   ├── auth.ts                     # Auth helpers (login, logout, verify)
│   │   ├── session.ts                  # Session creation, revocation
│   │   ├── rate-limit.ts               # Rate limit helpers (hit, check, clear)
│   │   ├── audit.ts                    # Audit event logging
│   │   ├── password.ts                 # Password validation, hashing
│   │   ├── upload.ts                   # Upload validation (ZIP, XLSX)
│   │   └── [...security helpers]
│   │
│   ├── cms/                            # CMS workflow & utilities
│   │   ├── review.ts                   # Review workflow (verify, validate, reject)
│   │   ├── batch.ts                    # Batch operations (mark as verified, etc)
│   │   ├── guards.ts                   # Validation guards (scope, status, etc)
│   │   ├── result.ts                   # Result formatting (safe error messages)
│   │   └── [...cms logic]
│   │
│   ├── ai/                             # AI suggestions (Gemini or fallback)
│   │   ├── probis-suggest.ts           # AI suggestions for Proses Bisnis
│   │   ├── layanan-suggest.ts          # AI suggestions for Layanan
│   │   ├── [...per-domain]
│   │   ├── quota.ts                    # Quota enforcement (30/user/hour)
│   │   └── [...ai logic]
│   │
│   ├── export/                         # Export to XLSX
│   │   ├── utils.ts                    # Shared export utilities
│   │   ├── [domain]-export.ts          # Per-domain export logic
│   │   └── [...export]
│   │
│   ├── realtime/                       # Pusher integration
│   │   ├── broadcast.ts                # Broadcast helpers
│   │   ├── channels.ts                 # Channel naming
│   │   └── [...realtime]
│   │
│   ├── integrasi/                      # External integrations (placeholder)
│   │   └── [...integration stubs]
│   │
│   ├── pengguna/                       # User management
│   │   ├── repo.ts                     # User queries, password hashing
│   │   ├── grants.ts                   # Permission grants lookup
│   │   └── [...user logic]
│   │
│   ├── opd/                            # OPD (Perangkat Daerah)
│   │   ├── reference.ts                # 29 OPD master data
│   │   └── [...opd logic]
│   │
│   ├── portal/                         # Portal-specific logic
│   │   ├── queries.ts                  # Public read-only queries
│   │   ├── [...portal logic]
│   │
│   ├── types.ts                        # Core data types (20+ domain types)
│   ├── permissions.ts                  # RBAC predicates (can.*)
│   ├── auth-mode.ts                    # AUTH_REQUIRED flag (demo vs prod)
│   ├── access.ts                       # Actor context, sessionActor(), currentActor()
│   ├── db.ts                           # PostgreSQL pool + SSL config
│   ├── constants.ts                    # Constants (NIL_UUID, etc)
│   ├── palette.ts                      # Color mapping (categoryColor, colorByRoot)
│   ├── navigation.ts                   # Route definitions, sidebar menu
│   ├── format.ts                       # Formatting helpers (date, status label)
│   ├── seo.ts                          # SEO helpers (metadata)
│   ├── site.ts                         # Site configuration
│   ├── roles.ts                        # Role definitions
│   ├── cache.ts                        # Caching helpers
│   ├── pack.ts                         # Archive utilities
│   └── utils.ts                        # General utilities
│
├── database/                           # Database layer
│   ├── schema.sql                      # Initial DDL (13 enum, 20+ tables, GIN indexes)
│   ├── seed.sql                        # Base seed data (OPD, referensi awal)
│   ├── migrate.mjs                     # Migration runner
│   └── migrations/                     # Versioned migrations (002–031)
│       ├── 002_probis_cms.sql
│       ├── 003_reference_seed.sql
│       ├── 004_opd_and_demo_users.sql
│       ├── 005_periods_samples.sql
│       ├── 006_rab_level_4_5.sql
│       ├── 007_rab_versions.sql
│       ├── 008_layanan_cms.sql
│       ├── 009_data_cms.sql
│       ├── 010_aplikasi_cms.sql
│       ├── 011_infrastruktur_cms.sql
│       ├── 012_keamanan_cms.sql
│       ├── 013_role_operator_diskominfo.sql
│       ├── 014_peta_rencana.sql
│       ├── 015_gap_analysis.sql
│       ├── 016_users_access.sql
│       ├── 017_custom_roles.sql
│       ├── 018_perf_indexes.sql
│       ├── 019_security_hardening.sql
│       ├── 020_password_lifecycle.sql
│       ├── 021_disable_published_passwords.sql
│       ├── 022_sessions.sql
│       ├── 023_lock_data_api.sql
│       ├── 024_probis_diagram.sql
│       ├── 025_opd_cleanup.sql
│       ├── 026_audit_history.sql
│       ├── 027_retired_codes.sql
│       ├── 028_opd_periode.sql
│       ├── 029_probis_riwayat.sql
│       ├── 030_rencana_arsitektur.sql
│       └── 031_muatan.sql
│
├── docs/                               # Documentation
│   ├── design-system.md                # UI patterns, colors, tokens, animations
│   ├── AUDIT_ARSITEKTUR_SPBE.md        # Comprehensive architecture audit (30+ sections)
│   ├── security-testing.md             # Security controls & Strix testing
│   ├── laporan-keamanan.md             # Security findings & risk levels
│   ├── PANDUAN_RINGKASAN_INPUT_DAN_INTEGRASI_SPBE.md  # Data input guide
│   └── logo/                           # Logo design kit
│       ├── README.md
│       ├── [master SVG, varian, ikon]
│       └── generate.py                 # Logo generation script
│
├── public/                             # Static assets
│   ├── templates/                      # Excel templates (domain-specific)
│   │   ├── proses-bisnis.xlsx          # Template 1
│   │   ├── layanan.xlsx                # Template 2
│   │   ├── data.xlsx                   # Template 3
│   │   ├── aplikasi.xlsx               # Template 4 (32 kolom)
│   │   ├── peta-rencana.xlsx           # Template 5
│   │   ├── infrastruktur/              # Folder of 10 component templates
│   │   │   ├── fasilitas.xlsx
│   │   │   ├── cloud.xlsx
│   │   │   └── [...8 more]
│   │   ├── keamanan/                   # Folder of 7 category templates
│   │   │   ├── standar.xlsx
│   │   │   └── [...6 more]
│   │   ├── infrastruktur.xlsx          # Bundled workbook (10 sheets)
│   │   └── keamanan.xlsx               # Bundled workbook (7 sheets)
│   │
│   └── [icons, fonts, favicon, etc]
│
├── scripts/                            # Build & automation scripts
│   ├── seed-sample-*.mts               # Seed per-domain example data
│   │   ├── seed-sample-probis.mts
│   │   ├── seed-sample-layanan.mts
│   │   └── [...5 more]
│   ├── create-admin.mts                # Create superadmin with temporary password
│   ├── create-test-accounts.mts        # Create test accounts per role
│   ├── build-*.mts                     # Build templates (bundled workbook)
│   ├── extract-*.mjs                   # Extract reference from Excel
│   │   ├── extract-reference.mjs       # Extract RAB
│   │   ├── extract-ral.mjs
│   │   └── [...3 more]
│   ├── lottie/                         # Lottie animation build
│   │   └── build.mjs                   # Build Lottie SVG → JSON
│   ├── security/                       # Security test scripts
│   │   ├── authz-probe.mts             # Test authorization per role
│   │   ├── security-headers-check.mjs  # Check security headers
│   │   └── [...security scripts]
│   └── strix/                          # Strix pentest automation (Windows)
│       ├── test-db.ps1                 # Set up Postgres + migrate + create test accounts
│       └── run.ps1                     # Run Strix with mode & budget
│
├── types/                              # Global TypeScript types
├── hooks/                              # Custom React hooks (if any)
│
├── .github/
│   └── workflows/
│       └── security-scan.yml           # CI/CD: CodeQL, Semgrep, ZAP, Nuclei, build test
│
├── .kiro/
│   ├── steering/                       # Steering documents (just created)
│   │   ├── product.md                  # Product & domain architecture
│   │   ├── tech.md                     # Technology stack & patterns
│   │   └── structure.md                # Project structure & layering (this file)
│   └── settings/
│       └── mcp.json                    # MCP server config (spbe-filesystem)
│
├── .env                                # Secrets (not committed)
├── .env.example                        # Example env template
├── .gitignore
├── auth.ts                             # NextAuth configuration
├── proxy.ts                            # Middleware (CSRF, site password, login redirect)
├── next.config.ts                      # Next.js config (CSP, security headers, etc)
├── tsconfig.json                       # TypeScript config
├── eslint.config.mjs                   # ESLint config
├── components.json                     # shadcn config
├── postcss.config.mjs                  # PostCSS config
├── pnpm-workspace.yaml                 # pnpm monorepo + security overrides
├── pnpm-lock.yaml                      # Dependency lock
├── package.json                        # Scripts & dependencies
├── AGENTS.md                           # Development rules (breaking changes, design system)
├── README.md                           # Quick start guide
└── CLAUDE.md                           # Kiro/Claude-specific notes (if present)
```

---

## Layering Architecture

### **Layer 1: Routes & Pages** (`app/*/page.tsx`, `app/*/route.ts`)

**Responsibility:**
- Accept HTTP request → extract params/query
- Call Server Actions or repository directly (simple queries)
- Render component (Server Component by default)
- Return Response

**Patterns:**
```typescript
// app/cms/proses-bisnis/page.tsx
export default async function ProbisListPage() {
  const actor = await currentActor();
  if (!can.readAll(actor)) throw new Error("Unauthorized");
  
  const list = await repo.getProbisRecords(actor);
  return <ProbisListUI list={list} />;
}
```

**Key Points:**
- Server Components fetch data at render time
- No suspense boundary → streaming UI via loading.tsx
- Authorization checks required (can.*)

### **Layer 2: Server Actions** (`app/*/actions.ts`, `app/actions/*`)

**Responsibility:**
- Entry point for mutations (POST, PUT, DELETE equivalent)
- Validate arguments via Zod
- Load actor + check authorization
- Call repository layer
- Revalidate cache
- Return typed result or throw error

**Patterns:**
```typescript
// app/cms/proses-bisnis/actions.ts
'use server';
import { CreateProbisSchema } from '@/lib/probis/schema';

export async function createProbis(input: CreateProbisInput) {
  const parsed = CreateProbisSchema.parse(input);
  const actor = await currentActor();
  
  if (!can.create(actor)) throw new Error("Unauthorized");
  
  const result = await repo.createProbis(actor, parsed);
  revalidatePath('/cms/proses-bisnis');
  return result;
}
```

**Key Points:**
- Always mark with `'use server'` directive
- Zod validation → throws ZodError if invalid
- Authorization always checked
- Atomic operation (all-or-nothing)
- Cache invalidation critical

### **Layer 3: Repository** (`lib/*/repo.ts`, `lib/security/*`, `lib/pengguna/*`)

**Responsibility:**
- Encapsulate database queries + transactions
- Apply OPD/actor scoping
- Error handling + logging
- SQL injection prevention (parameterized)

**Patterns:**
```typescript
// lib/probis/repo.ts
export async function createProbis(actor: Actor, data: CreateProbisInput) {
  if (!can.create(actor)) throw new Error("Not authorized");
  
  const pool = getDb();
  const { rows } = await pool.query<ProbisRecord>(
    `INSERT INTO process_businesses (...)
     VALUES ($1, $2, ...)
     RETURNING *`,
    [data.code, data.name, actor.opdId, data.period, ...]
  );
  
  return rows[0];
}
```

**Key Points:**
- All queries parameterized ($1, $2, etc)
- OPD scope applied at query level
- Transaction support (BEGIN/COMMIT for multi-step)
- Error messages descriptive

### **Layer 4: Schema & Validation** (`lib/*/schema.ts`, `lib/security/password.ts`)

**Responsibility:**
- Define Zod schemas for validation
- Password policy, permission catalog, type definitions

**Patterns:**
```typescript
// lib/probis/schema.ts
export const CreateProbisSchema = z.object({
  name: z.string().min(1).max(255),
  opd_id: z.string().uuid(),
  rab_id: z.string().uuid(),
  status: z.enum(['draft', 'submitted', ...]),
  ...
});
```

**Key Points:**
- Zod validates at action entry
- Schema acts as contract

### **Layer 5: Components** (`components/*/`, `components/ui/`, `components/blocks/`)

**Responsibility:**
- Render UI for pages
- Accept props (data + callbacks)
- Handle user interaction (forms, filters, etc)
- Minimal state (mostly read-only)

**Patterns:**
```typescript
// components/probis/probis-list.tsx
export async function ProbisListUI({ list }: { list: ProbisRecord[] }) {
  return (
    <DataTable columns={columns} data={list} />
  );
}

// Form component (client)
'use client';
export function CreateProbisForm() {
  const [pending, setPending] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    setPending(true);
    try {
      const result = await createProbis(formData);
      toast.success('Probis created');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPending(false);
    }
  };
  return <form onSubmit={handleSubmit}>...</form>;
}
```

**Key Points:**
- Server Components fetch + pass data
- Client Components handle interactivity only
- Forms call Server Actions directly
- Error handling → toast notifications

### **Layer 6: Database** (`database/schema.sql`, `database/migrations/`, `lib/db.ts`)

**Responsibility:**
- Define schema (DDL)
- Manage migrations
- Connection pooling

**Key Points:**
- Pool size 10, idle 30s, statement timeout 30s
- SSL verification in production
- Migrations applied in order (002–031)

---

## Data Flow Diagram

```
User Request
    ↓
app/cms/proses-bisnis/page.tsx
    ↓ (Server Component)
components/probis/probis-list.tsx
    ↓ (fetches via)
lib/probis/repo.ts::getProbisRecords()
    ↓ (SQL query via)
lib/db.ts::getDb().query()
    ↓
PostgreSQL (Supabase)
    ↓ (returns rows)
lib/probis/repo.ts (formats result)
    ↓
components/probis/probis-list.tsx (renders)
    ↓
app/cms/proses-bisnis/page.tsx (HTTP response)
    ↓
Browser (renders HTML)
```

**Mutation Flow:**
```
User submits form
    ↓
components/probis/create-form.tsx (client)
    ↓ (calls)
app/cms/proses-bisnis/actions.ts::createProbis()
    ↓ (validates via)
lib/probis/schema.ts::CreateProbisSchema.parse()
    ↓ (checks auth via)
lib/access.ts::currentActor()
    ↓ (inserts via)
lib/probis/repo.ts::createProbis()
    ↓
lib/db.ts::getDb().query()
    ↓
PostgreSQL (transaction)
    ↓ (returns inserted row)
app/cms/proses-bisnis/actions.ts
    ↓ (invalidates cache)
revalidatePath('/cms/proses-bisnis')
    ↓ (returns result to client)
components/probis/create-form.tsx (toast success)
    ↓
Browser (re-renders with fresh data)
```

---

## Key Directories & Responsibilities

| Directory | Responsibility | Ownership |
|-----------|-----------------|-----------|
| `app/` | Routes & pages | Frontend engineer |
| `components/` | UI & blocks | Frontend engineer |
| `lib/*/` | Business logic per domain | Backend/feature engineer |
| `lib/security/` | Auth, session, rate-limit, audit | Security engineer |
| `lib/cms/` | Workflow, batch ops | Backend engineer |
| `database/` | Schema, migrations, seed | DBA / Backend engineer |
| `docs/` | Design system, audit, security guide | Tech lead / Product manager |
| `scripts/` | Build automation, testing | DevOps / Backend engineer |
| `public/` | Templates, static assets | Product manager / Designer |

---

## Naming Conventions

### **Files**

- **React Components:** PascalCase (`Button.tsx`, `ProbisForm.tsx`)
- **Utilities:** camelCase (`formatDate.ts`, `colorByRoot.ts`)
- **Schemas:** camelCase (`probisSchema.ts`, `userSchema.ts`)
- **Routes:** kebab-case (`proses-bisnis/`, `gap-analysis/`)

### **Functions**

- **React Components:** PascalCase (`function ProbisListUI() {}`)
- **Server Actions:** camelCase (`export async function createProbis() {}`)
- **Helpers:** camelCase (`formatSubmissionStatus()`, `calculateGap()`)
- **Queries:** `get*`, `create*`, `update*`, `delete*` prefix

### **Types**

- **Props:** `{ComponentName}Props` (e.g., `ProbisListProps`)
- **Data Models:** `{Entity}Record` (e.g., `ProbisRecord`)
- **Input Types:** `Create{Entity}Input`, `Update{Entity}Input`
- **Enums:** PascalCase (e.g., `SubmissionStatus`)

---

## Import Aliases

```typescript
// tsconfig.json
{
  "paths": {
    "@/*": ["./*"]
  }
}

// Usage
import { getProbisRecords } from '@/lib/probis/repo';
import { currentActor } from '@/lib/access';
import { Button } from '@/components/ui/button';
```

---

## Referensi Lanjut

- **Full Architecture:** `docs/AUDIT_ARSITEKTUR_SPBE.md`
- **Tech Stack Details:** `.kiro/steering/tech.md`
- **Product & Domains:** `.kiro/steering/product.md`
- **Design System:** `docs/design-system.md`
- **Development Rules:** `AGENTS.md`
