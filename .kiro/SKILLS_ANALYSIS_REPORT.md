# Laporan Analisis Skill SPBE-DISKOMINFO
**Tanggal:** 3 Desember 2026  
**Status:** Audit & Planning (Jangan dimodifikasi source code)

---

## 1. Lokasi & Struktur Skill

### Lokasi Kedua Skill

```
.kiro/skills/
├── spbe-development/           # Kosong (siap diisi)
└── supabase-workflow/          # Kosong (siap diisi)
```

**Status:** Kedua folder ada tetapi kosong. Belum ada file `SKILL.md` atau dokumentasi lainnya.

---

## 2. Ringkasan Teknologi & Arsitektur Aktual Proyek

### Stack Teknologi

| Kategori | Teknologi | Versi | Fungsi |
|----------|-----------|-------|--------|
| **Runtime** | Node.js | 24 | Via pnpm 11 |
| **Framework** | Next.js | 16.4.6 | App Router, RSC, Server Actions |
| **React** | React, React DOM | 19.2.8 | Server Components default |
| **TypeScript** | TypeScript | ^5 | Strict mode, ES2017 target |
| **Database Driver** | pg (node-postgres) | 8.23.0 | Parameterized queries, pooling |
| **Database** | PostgreSQL | Managed (Supabase) | 45 tables, 31 migrations |
| **Authentication** | NextAuth | 5.0.0-beta.32 | Credentials provider, JWT + sessions |
| **Validation** | Zod | 4.6.7 | Server-side input validation |
| **UI Framework** | shadcn/ui (Radix UI) | 1.6.7 | 20+ component types |
| **CSS** | Tailwind CSS | 4 | PostCSS, design tokens |
| **Icons** | Hugeicons React | 1.1.10 | Wrapper via `@/components/icon` |
| **Animations** | GSAP, AOS, anime.js, Swiper | 3.15.0, 2.3.4, 4.5.0, 14.3.0 | Micro-interactions, reveal, carousel |
| **Illustrations** | Lottie React | 3.1.2 | .lottie files, animations |
| **Charts** | Chart.js | 4.5.1 | BarChart, DoughnutChart, Sparkline |
| **Document** | XLSX (SheetJS), fflate | 0.20.3, 0.8.3 | Excel import/export, ZIP decompression |
| **Real-time** | Pusher | 5.3.4 (server), 8.6.0 (client) | WebSocket, collaborative updates |
| **Build Tools** | ESLint, tsx | 9, 4.23.15 | Linting, TypeScript scripts |

### Pola Arsitektur (6-Layer)

```
Routes (app/*/page.tsx, route.ts)
    ↓
Server Actions (app/*/actions.ts)
    ↓
Repository (lib/*/repo.ts, lib/security/*, lib/pengguna/*)
    ↓
Schema & Validation (lib/*/schema.ts, lib/security/schemas.ts)
    ↓
Components (UI rendering)
    ↓
Database (PostgreSQL via pg.Pool)
```

**Key Patterns:**
- **Default Server Components** (no "use client" unless needed)
- **Parameterized SQL queries** (prevent SQL injection) → `$1, $2, ...`
- **OPD-scoped filtering** at query level (authorization)
- **Atomic transactions** (BEGIN/COMMIT/ROLLBACK)
- **Zod validation** at action entry point
- **Cache invalidation** via `revalidatePath()` or `revalidateTag()`
- **Result type** standardized as `{ ok: boolean; error?: string; data?: T; fields?: Record<string, string> }`

### Struktur Domain

Enam domain SPBE + 2 yang sedang dikembangkan:

```
lib/
├── probis/           # Proses Bisnis (RAB reference)
├── layanan/          # Layanan (RAL reference)
├── data/             # Data & Informasi (RAD reference)
├── aplikasi/         # Aplikasi (RAA reference)
├── infrastruktur/    # Infrastruktur (RAI reference) + 10 jenis
├── keamanan/         # Keamanan (7 kategori)
├── peta-rencana/     # Roadmap (sedang dikembangkan)
└── gap/              # Gap Analysis (sedang dikembangkan)
```

Setiap domain memiliki:
- `repo.ts` → Database queries + transactions
- `cms-repo.ts` → CMS-specific queries
- `schema.ts` → Zod validation schemas
- `generate.ts` → Sample data generation
- `import.ts` → Excel/ZIP import logic
- `[reference].ts` → Master reference (RAB/RAL/RAD/RAA/RAI)

### Fitur Core

**Portal Publik** (`/`):
- Read-only dashboards per domain
- Filter interaktif, detail modal, export CSV/XLSX
- Status `approved` only

**CMS** (`/cms`):
- Authenticated management
- 10 menu (6 domain + settings + impor + 2 future)
- Workflow: Draf → Diajukan → Terverifikasi → Tervalidasi
- Verifikasi 2 tahap (Bagian Organisasi → Diskominfo)

**Security**:
- NextAuth Credentials provider
- 9 built-in roles + custom roles
- 24 permission catalog
- 12h absolute session, 30m idle
- Password policy (≥12 chars, letters+numbers)
- Rate limiting (5 login/15m account+IP)
- CSRF protection (Origin header validation)
- CSP, HSTS, X-Frame-Options headers

**Real-time**:
- Pusher WebSocket channel broadcast
- `router.refresh()` on client update

**AI Optional**:
- Google Gemini API (if `GEMINI_API_KEY` set)
- 30 sugesti/user/hour quota
- Domain-specific suggest functions

---

## 3. Materi untuk Skill `spbe-development`

### Fokus Utama: Writing Production Code for SPBE-DISKOMINFO

Skill ini seharusnya berisi panduan praktis untuk **membuat fitur baru, memperbaiki bug, dan mengimplementasikan requirement** dalam proyek SPBE-DISKOMINFO.

#### **A. Pola Server Action (Most Common)**

**Format:**
```typescript
'use server';
import { fail, refresh, type ActionResult } from '@/lib/cms/result';
import { currentActor, can, assertPeriodWritable } from '@/lib/access';
import { arg, idSchema, saveOptions, isValid } from '@/lib/security/schemas';
import * as repo from '@/lib/[domain]/repo';
import type { [Domain]Input } from '@/lib/[domain]/schema';

export async function create[Domain](input: [Domain]Input, options: { submit: boolean }): Promise<ActionResult<{ id: string }>> {
  if (!isValid(saveOptions, options)) return { ok: false, error: 'Data tidak valid.' };
  try {
    const actor = await currentActor();
    if (!can.create(actor)) throw new Error('Peran Anda tidak dapat menambah [domain].');
    assertPeriodWritable(actor, input.period);
    const id = await repo.create[Domain](input, actor, options.submit);
    refresh();
    return { ok: true, data: { id } };
  } catch (error) {
    return fail(error);
  }
}
```

**Key Points:**
- Always mark `'use server'`
- Validate input via `isValid()` first
- Call `currentActor()` for authorization
- Check `can.*()` predicates before operation
- Repository layer handles DB transactions
- `refresh()` invalidates related caches
- `fail(error)` formats error response

#### **B. Pola Repository Query**

**Format:**
```typescript
export async function create[Domain](values: [Domain]Values, actor: Actor, submit: boolean) {
  return tx(async (client) => {
    // Lookup references
    const { rows: refs } = await client.query('SELECT ... WHERE code = $1', [values.refCode]);
    if (!refs[0]) throw new Error('Referensi tidak ditemukan.');
    const refId = refs[0].id;

    // Insert main record
    const { rows: inserted } = await client.query(
      'INSERT INTO [table] (code, name, opd_id, status, ...) VALUES ($1, $2, $3, $4, ...) RETURNING id',
      [code, values.name, actor.lockedOpd || values.opd, submit ? 'submitted' : 'draft', ...]
    );
    
    // Link deep references if needed
    await linkDeep(client, [inserted[0].id]);
    
    // Record audit
    await audit(client, [Domain], inserted[0].id, actor, null, submit ? 'submitted' : 'draft');
    
    return inserted[0].id;
  });
}
```

**Key Points:**
- Use `tx()` wrapper for transactions
- **All queries must be parameterized** ($1, $2, ...)
- Apply OPD scoping at query level
- Look up references first (fail fast)
- Insert main record
- Update related records (linkDeep)
- Record audit trail

#### **C. Zod Schema Pattern**

**Format:**
```typescript
export const Create[Domain]Schema = z.object({
  name: z.string().min(1, 'Nama harus diisi.').max(255, 'Nama terlalu panjang.'),
  opd: z.string().uuid('Perangkat Daerah tidak valid.'),
  period: z.string().min(1, 'Periode harus dipilih.'),
  [refKind]: z.string().regex(/^[A-Z0-9]+$/, 'Kode tidak valid.'),
  status: z.enum(['new', 'upgrade', 'as_is']),
  // Optional fields
  description: z.string().max(500).optional(),
  metadata: z.record(z.string(), z.string()).optional(),
});

export type Create[Domain]Input = z.infer<typeof Create[Domain]Schema>;

export function make[Domain]Input(ref: ReferenceResolver) {
  return (period: string) => Create[Domain]Schema.refine(
    (data) => ref(data.period) !== null,
    { message: 'Periode tidak valid', path: ['period'] }
  );
}
```

**Key Points:**
- One schema per input type (Create, Update, Validate)
- Use `.min()`, `.max()`, `.regex()` for validation
- `.refine()` for cross-field validation
- `.optional()` for conditionally required fields
- Export as `type` for use in action signatures

#### **D. Workflow & Decision Handling**

**Format:**
```typescript
export async function review[Domain](id: string, decision: Decision, note?: string): Promise<ActionResult<{ status: SubmissionStatus }>> {
  try {
    // Validate inputs
    const actor = await currentActor();
    const current = await repo.get[Domain](id);
    if (!current) throw new Error('[Domain] tidak ditemukan.');
    
    // Apply workflow decision
    const { to, note: text } = await decide({
      actor,
      domain: '[domain]',
      noun: '[Domain Name]',
      record: current,
      decision,
      note,
    });
    
    // Transition status
    await repo.transition(id, current.status, to, actor, text);
    refresh();
    return { ok: true, data: { status: to } };
  } catch (error) {
    return fail(error);
  }
}
```

**Decision Types:**
- `'submit'` → draft → submitted
- `'verify'` → submitted → verified
- `'validate'` → verified → approved
- `'reject'` → any → rejected
- `'return'` → any → draft

**Key Points:**
- `decide()` handles decision logic per role
- Checks are done by `decide()`, not by action
- Always record transition with `repo.transition()`

#### **E. Component Pattern (Server Component by default)**

**Format:**
```typescript
// app/cms/[domain]/page.tsx (Server Component by default)
import { DataTable } from '@/components/blocks/data-table';
import { FilterBar } from '@/components/blocks/filter-bar';
import { EmptyState } from '@/components/blocks/empty-state';
import { currentActor, can } from '@/lib/access';
import * as repo from '@/lib/[domain]/repo';

export default async function [Domain]Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentActor();
  if (!can.read(actor)) throw new Error('Unauthorized');
  
  const params = await searchParams;
  const query = { 
    opdId: can.readAll(actor) ? (params.opd as string | null) : actor.lockedOpd,
    status: (params.status as string) || 'all',
    page: Number(params.page || 0),
    pageSize: 25,
  };
  
  const { rows, counts } = await repo.[domain]Page(query);
  
  if (!rows.length) return <EmptyState title="Belum ada data" />;
  
  return (
    <div className="space-y-4">
      <FilterBar query={query} />
      <DataTable columns={COLUMNS} data={rows} counts={counts} />
    </div>
  );
}
```

**Key Points:**
- Server Component by default (no "use client")
- Fetch data at render time (via repo layer)
- Check permissions before render
- Use `Promise<>` for searchParams (async)
- Return UI immediately (streaming with loading.tsx)

#### **F. Client Component Pattern (Minimal State)**

**Format:**
```typescript
'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Form, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { save[Domain], type ActionResult } from '@/app/cms/[domain]/actions';

export function Create[Domain]Form({ periodOptions }: Props) {
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPending(true);
    try {
      const result = await save[Domain](formData, { submit: true });
      if (!result.ok) {
        if (result.fields) setFields(result.fields);
        toast.error(result.error);
      } else {
        toast.success('[Domain] berhasil dibuat');
        // redirect or trigger parent refresh
      }
    } catch (error) {
      toast.error('Terjadi kesalahan');
    } finally {
      setPending(false);
    }
  };
  
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField>
        <FormLabel>Nama</FormLabel>
        <Input 
          name="name" 
          error={fields.name}
          disabled={pending}
        />
      </FormField>
      {/* Other fields */}
      <Button type="submit" loading={pending}>
        Simpan & Ajukan
      </Button>
    </form>
  );
}
```

**Key Points:**
- Client component only for forms + interactivity
- Call Server Action directly from form
- Use `toast` for feedback (Sonner)
- Track field-level validation errors
- Disable submit while pending

#### **G. Import/Export Pattern**

**Format untuk Import:**
```typescript
// lib/[domain]/import.ts
import { validateRows, type ImportRow } from '@/lib/probis/import';
import * as repo from '@/lib/[domain]/repo';

export async function importRows(
  rows: ImportRow[],
  actor: Actor,
  status: SubmissionStatus,
  update: boolean
) {
  return tx(async (client) => {
    let created = 0, updated = 0, skipped = 0;
    
    // Batch lookup references
    const refOf = await lookupReferences(client, rows);
    
    for (const row of rows) {
      const ref = refOf(row);
      const existing = await checkExists(client, row.code, row.period);
      
      if (existing && !update) {
        skipped++;
        continue;
      }
      
      if (existing) {
        await client.query('UPDATE [table] SET ... WHERE id = $1', [...values, existing.id]);
        updated++;
      } else {
        await client.query('INSERT INTO [table] (...) VALUES ($1, ...)', [...values]);
        created++;
      }
    }
    
    return { created, updated, skipped };
  });
}
```

**Export Pattern:**
```typescript
// lib/[domain]/export.ts
export async function exportXLSX(actor: Actor) {
  const workbook = XLSX.utils.book_new();
  
  // Query data
  const rows = await repo.list[Domain]({ approved: true });
  
  // Build worksheet
  const ws = XLSX.utils.json_to_sheet(rows.map(r => ({
    'Kode': r.code,
    'Nama': r.name,
    'OPD': r.opdName,
    // ... columns
  })));
  
  XLSX.utils.book_append_sheet(workbook, ws, '[Domain]');
  
  // Return Response
  return new Response(XLSX.write(workbook, { type: 'buffer' }), {
    headers: {
      'Content-Type': 'application/vnd.ms-excel',
      'Content-Disposition': `attachment; filename="[domain]-export.xlsx"`,
    },
  });
}
```

#### **H. Error Handling & Result Type**

**Standardized Result Type:**
```typescript
export type ActionResult<T = undefined> = 
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Record<string, string> };
```

**Error Formatting:**
```typescript
export function fail(error: unknown): ActionResult {
  if (error instanceof ZodError) {
    return {
      ok: false,
      error: 'Periksa kembali isian yang ditandai.',
      fields: Object.fromEntries(
        error.issues.map(issue => [String(issue.path[0]), issue.message])
      ),
    };
  }
  if (error instanceof Error) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: 'Terjadi kesalahan tidak terduga.' };
}

export function refresh(options?: { reference?: boolean }) {
  revalidatePath('/(public)');
  revalidatePath('/cms');
  if (options?.reference) revalidatePath('/cms/pengaturan');
}
```

#### **I. Permission Checks (Critical)**

**Location:** `lib/permissions.ts`, `lib/access.ts`

**Common Checks:**
```typescript
// From lib/access.ts
export async function currentActor(): Promise<Actor> {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Belum login');
  
  // Reload permissions from DB (not from JWT)
  const actor = await loadActor(session.user.id);
  return actor;
}

// From lib/permissions.ts
export const can = {
  create(actor: Actor) {
    return ['operator_opd', 'operator_diskominfo', 'admin', 'superadmin'].includes(actor.role);
  },
  
  verify(actor: Actor) {
    return ['organisasi', 'validator_*', 'admin', 'superadmin'].includes(actor.role);
  },
  
  readAll(actor: Actor) {
    return !['operator_opd'].includes(actor.role);
  },
  
  lockedOpd(actor: Actor) {
    return actor.role === 'operator_opd' ? actor.opdId : null;
  },
};
```

**Key Points:**
- Always call `currentActor()` at action start
- Check `can.*()` predicates for authorization
- OPD-scoped users cannot see other OPDs
- Permission checks are **not cached** (reloaded per request)

---

### **B. Command Reference**

Panduan menjalankan operasi umum:

```bash
# Development
pnpm dev                           # Start dev server
pnpm build                        # Build production
pnpm lint                         # Check linting

# Database
pnpm migrate                      # Apply migrations (run once)
pnpm admin:buat                   # Create superadmin

# Seed Data
pnpm seed:contoh                  # 3,500 probis examples
pnpm seed:layanan                 # ±460 layanan examples
pnpm seed:[domain]                # Seed per domain

# References
pnpm referensi                    # Extract RAB from template
pnpm referensi:ral / :rad / :raa / :rai  # Extract other references

# Build
pnpm illustrations                # Build Lottie animations from scripts/lottie/
pnpm template:infrastruktur       # Build multi-sheet workbook

# Testing Security
./scripts/strix/test-db.ps1       # Set up test DB (Windows)
./scripts/strix/run.ps1           # Run Strix security tests
```

---

### **C. Checklist untuk Fitur Baru**

Ketika membuat fitur baru:

1. **Database** (jika tabel baru):
   - [ ] Add migration di `database/migrations/`
   - [ ] Update `lib/types.ts` dengan type definitions
   - [ ] Test dengan `pnpm migrate`

2. **Repository** (business logic):
   - [ ] Create `lib/[domain]/repo.ts` dengan queries
   - [ ] Use parameterized queries (`$1`, `$2`, ...)
   - [ ] Test lookup + insert + update + delete

3. **Schema** (validation):
   - [ ] Create `lib/[domain]/schema.ts` dengan Zod schemas
   - [ ] Test dengan invalid inputs

4. **Server Actions** (API entry points):
   - [ ] Create `app/cms/[domain]/actions.ts`
   - [ ] Add `'use server'` directive
   - [ ] Validate input + check permissions
   - [ ] Call repo layer
   - [ ] Handle errors with `fail()`
   - [ ] Call `refresh()` on success

5. **Components** (UI):
   - [ ] Server Component untuk data fetching
   - [ ] Client Component untuk interactivity (forms, filters)
   - [ ] Follow design system (shadcn/ui, Tailwind, Hugeicons)

6. **Testing**:
   - [ ] Test Server Action dengan valid + invalid inputs
   - [ ] Test permissions per role
   - [ ] Check OPD scoping
   - [ ] Verify cache invalidation

7. **Documentation**:
   - [ ] Add JSDoc comments
   - [ ] Document error cases
   - [ ] Update design system if new UI patterns

---

### **D. Common Gotchas**

1. **SQL Injection Prevention:**
   - ❌ JANGAN: `query('SELECT ... WHERE code = \'' + code + '\'', [])`
   - ✅ GUNAKAN: `query('SELECT ... WHERE code = $1', [code])`

2. **Permission Checks:**
   - ❌ JANGAN: Assume actor is authorized from JWT
   - ✅ GUNAKAN: `await currentActor()` to reload permissions from DB

3. **Caching:**
   - ❌ JANGAN: Lupa call `refresh()` setelah mutasi
   - ✅ GUNAKAN: `refresh()` untuk invalidate `/(public)` dan `/cms`

4. **OPD Scoping:**
   - ❌ JANGAN: Tampilkan semua OPD ke operator_opd
   - ✅ GUNAKAN: `can.lockedOpd(actor)` untuk limit ke OPD-nya

5. **Error Messages:**
   - ❌ JANGAN: Leak database errors ("Duplicate key...")
   - ✅ GUNAKAN: User-friendly messages ("Kode sudah digunakan")

6. **UI State:**
   - ❌ JANGAN: Store server state di client useState()
   - ✅ GUNAKAN: Server Components untuk data, Client Components untuk interactivity

---

## 4. Materi untuk Skill `supabase-workflow`

### Fokus Utama: Database Operations & Supabase Specifics

Skill ini berisi panduan untuk **setup, migration, queries, dan operational tasks** di Supabase PostgreSQL.

#### **A. Connection & Pool Config**

**File:** `lib/db.ts`

```typescript
import { Pool, type PoolClient } from 'pg';

export function getDb(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL env var missing');
  
  // SSL config for Supabase
  const ssl = process.env.NODE_ENV === 'production'
    ? { ca: process.env.DATABASE_CA, rejectUnauthorized: true }
    : process.env.ALLOW_HTTP ? false : { rejectUnauthorized: false };
  
  return new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: ssl as any,
    max: 10,
    idleTimeoutMillis: 30_000,
    keepAlive: true,
    statement_timeout: 30_000,
  });
}
```

**Key Settings:**
- Max 10 connections (Supabase free tier limit)
- 30s idle timeout (close long-lived connections)
- 30s statement timeout (prevent hanging queries)
- SSL required in production (verify certificate)
- `DATABASE_CA` = Supabase root cert (PEM format)

#### **B. Migrations**

**Location:** `database/`

```
database/
├── schema.sql          # Initial DDL (13 enum, 20+ tables, GIN indexes)
├── seed.sql            # Base seed data (OPD, referensi awal)
├── migrate.mjs         # Migration runner (Node.js)
└── migrations/         # Versioned SQL files (002–031)
    ├── 002_probis_cms.sql
    ├── 003_reference_seed.sql
    ├── 004_opd_and_demo_users.sql
    ├── 005_periods_samples.sql
    ├── 006_rab_level_4_5.sql
    ├── 007_rab_versions.sql
    ├── 008_layanan_cms.sql
    ├── 009_data_cms.sql
    ├── 010_aplikasi_cms.sql
    ├── 011_infrastruktur_cms.sql
    ├── 012_keamanan_cms.sql
    ├── 013_role_operator_diskominfo.sql
    ├── 014_peta_rencana.sql
    ├── 015_gap_analysis.sql
    ├── 016_users_access.sql
    ├── 017_custom_roles.sql
    ├── 018_perf_indexes.sql
    ├── 019_security_hardening.sql
    ├── 020_password_lifecycle.sql
    ├── 021_disable_published_passwords.sql
    ├── 022_sessions.sql
    ├── 023_lock_data_api.sql
    ├── 024_probis_diagram.sql
    ├── 025_opd_cleanup.sql
    ├── 026_audit_history.sql
    ├── 027_retired_codes.sql
    ├── 028_opd_periode.sql
    ├── 029_probis_riwayat.sql
    ├── 030_rencana_arsitektur.sql
    └── 031_muatan.sql
```

**How to Run:**
```bash
# Initial setup (run once after DATABASE_URL set)
pnpm migrate

# Check applied migrations
# → Looks at schema_migrations table (auto-created)

# To add new migration:
1. Create database/migrations/NNN_description.sql
2. Write migration SQL (single transaction)
3. Run pnpm migrate (auto-applies in order)
```

**Migration Template:**
```sql
-- Migration: Description of changes
-- database/migrations/NNN_description.sql

BEGIN;

-- Step 1: Create table or alter schema
CREATE TABLE new_table (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT now()
);

-- Step 2: Seed data or update existing
INSERT INTO new_table (code, name) VALUES ('...', '...');

-- Step 3: Create indexes if needed
CREATE INDEX idx_new_table_code ON new_table (code);

COMMIT;
```

**Key Points:**
- One transaction per migration (all-or-nothing)
- Always use `BEGIN; ... COMMIT;`
- Track in `schema_migrations` table (auto)
- Order: 002, 003, ... 031 (applied sequentially)
- Cannot undo applied migrations (new migration to revert)

#### **C. Query Patterns**

**Parameterized Queries:**
```typescript
// ✅ SAFE
const { rows } = await db.query(
  'SELECT * FROM users WHERE email = $1 AND active = $2',
  [email, true]
);

// ❌ UNSAFE (SQL injection risk)
const rows = await db.query(`SELECT * FROM users WHERE email = '${email}'`);
```

**Transactions:**
```typescript
async function transferData(from: string, to: string, amount: number) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    
    // Deduct from source
    await client.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [amount, from]);
    
    // Add to destination
    await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [amount, to]);
    
    // Record transaction
    await client.query('INSERT INTO transactions (from, to, amount) VALUES ($1, $2, $3)', [from, to, amount]);
    
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
```

**Common Query Patterns:**

1. **Lookup + Insert (Fail Fast):**
```typescript
export async function createRecord(values: Values, actor: Actor) {
  return tx(async (client) => {
    // 1. Lookup references (fail if not found)
    const { rows: refs } = await client.query('SELECT id FROM references WHERE code = $1', [values.refCode]);
    if (!refs[0]) throw new Error('Reference tidak ditemukan.');
    
    // 2. Insert main record
    const { rows: inserted } = await client.query('INSERT INTO [table] (...) VALUES (...) RETURNING id', [...]);
    
    return inserted[0].id;
  });
}
```

2. **Batch Operations:**
```typescript
// Batch insert many rows
const rows = [/* ... */];
const values = [];
const placeholders = rows.map((r, i) => {
  values.push(r.col1, r.col2, r.col3);
  const idx = i * 3;
  return `($${idx + 1}, $${idx + 2}, $${idx + 3})`;
}).join(', ');

await client.query(`INSERT INTO [table] (col1, col2, col3) VALUES ${placeholders}`, values);
```

3. **Conditional Filtering:**
```typescript
export async function listRecords({ opd, status }: Filters) {
  const where: string[] = [];
  const params: unknown[] = [];
  
  if (opd) where.push(`opd_id = $${params.push(opd)}`);
  if (status) where.push(`status = $${params.push(status)}`);
  
  const sql = `SELECT * FROM [table] ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY updated_at DESC`;
  
  return (await db.query(sql, params)).rows;
}
```

#### **D. Schema Overview**

**Core Tables:**

| Table | Purpose | Key Columns |
|-------|---------|------------|
| `users` | Authentication | id, email, password_hash, role, opd_id |
| `architecture_periods` | Time periods for SPBE | id, name, start_year, end_year, active |
| `opd` | Organizational units (29 units) | id, code, name |
| `process_businesses` | Proses Bisnis domain | id, code, name, status, opd_id, period_id, rab_id |
| `services` | Layanan domain | id, code, name, status, opd_id, period_id, ral_id |
| `datasets` | Data domain | id, code, name, status, opd_id, period_id, rad_id |
| `applications` | Aplikasi domain | id, code, name, status, opd_id, period_id, raa_id |
| `infrastructures` | Infrastruktur domain | id, code, name, jenis, status, opd_id, period_id |
| `security_activities` | Keamanan domain | id, code, name, jenis, status, opd_id, period_id |
| `rab_references` | RAB master (hierarchical) | id, code, name, level, parent_id, version_id |
| `ral_references` | RAL master (hierarchical) | id, code, name, level, parent_id, version_id |
| `rad_references` | RAD master (hierarchical) | id, code, name, level, parent_id, version_id |
| `raa_references` | RAA master (hierarchical) | id, code, name, level, parent_id, version_id |
| `rai_references` | RAI master (hierarchical) | id, code, name, level, parent_id, version_id |
| `[domain]_reviews` | Workflow history | id, actor_id, from_status, to_status, note, created_at |
| `audit_events` | Audit trail | id, event, actor_id, ip, created_at |
| `rate_limits` | Rate limiting | key, counter, window |
| `sessions` | Active sessions | id, user_id, sid, ip, user_agent, idle_at |

**Reference Tables (Hierarchical):**
- RAB (Rencana Arsitektur Bisnis): 5 levels
- RAL (Rencana Arsitektur Layanan): 5 levels + RAB L2 link
- RAD (Rencana Arsitektur Data): 3–4 levels
- RAA (Rencana Arsitektur Aplikasi): 2 levels
- RAI (Rencana Arsitektur Infrastruktur): 2 levels + 10 component types

#### **E. Seed Data & Reference Management**

**Base Seed:**
```bash
pnpm migrate    # Runs database/seed.sql (OPD, initial RAB/RAL/RAD/RAA/RAI)
```

**Example Data:**
```bash
pnpm seed:contoh              # 3,501 probis examples
pnpm seed:layanan             # 460 layanan examples
pnpm seed:[domain]            # Domain-specific examples
```

**Reference Extraction:**
```bash
# Update references from Excel templates in public/templates/
pnpm referensi                # Extract RAB
pnpm referensi:ral            # Extract RAL
pnpm referensi:rad            # Extract RAD
pnpm referensi:raa            # Extract RAA
pnpm referensi:rai            # Extract RAI
```

#### **F. Performance & Monitoring**

**Indexes:**
- GIN indexes on JSON fields (security dependencies)
- B-tree on frequently filtered columns (status, opd_id)
- Check via: `\d [table]` in psql

**Connection Health:**
```bash
# Monitor active connections (Supabase Dashboard)
# → Check if max 10 is approaching
# → If so, reduce idle timeout or add connection pooler

# Check slow queries (Supabase Logs)
# → Filter by `query_time > 1000` (1s threshold)
```

**Cache Invalidation (application-level):**
```typescript
// From lib/cache.ts
export function refresh(options?: { reference?: boolean }) {
  revalidatePath('/(public)');      // All public pages
  revalidatePath('/cms');           // All CMS pages
  if (options?.reference) {
    revalidatePath('/cms/pengaturan');  // Settings (reference management)
  }
}
```

#### **G. Backup & Restore**

**Manual Backup:**
```bash
# From Supabase Dashboard
1. Project Settings → Backups
2. Click "Take backup" (or auto-daily)
3. Download if needed

# Or via pg_dump
pg_dump -h db.supabase.co -U postgres -d [db_name] > backup.sql
```

**Restore:**
```bash
psql -h db.supabase.co -U postgres -d [db_name] < backup.sql
```

#### **H. Common Errors & Troubleshooting**

| Error | Cause | Fix |
|-------|-------|-----|
| `ECONNREFUSED` | DATABASE_URL missing or invalid | Set `DATABASE_URL` env var |
| `SSL Error: self signed cert` | SSL config wrong | Provide `DATABASE_CA` in production |
| `Max connections exceeded` | Pool size too high | Reduce `max: 10` or use Supabase pooler |
| `Query timeout` | Long-running query | Optimize query or increase `statement_timeout` |
| `Duplicate key value` | Unique constraint violation | Check for duplicates before insert |
| `Foreign key violation` | Referenced record missing | Lookup reference before insert |
| `SERIALIZATION_FAILURE` | Transaction conflict | Retry transaction (implements auto-retry) |

#### **I. Supabase-Specific Notes**

1. **Supabase Pooler (Optional):**
   - Use if too many connections needed
   - Docs: https://supabase.com/docs/guides/database/connecting-to-postgres#connection-pooling-setup

2. **Row-Level Security (RLS):**
   - Not currently implemented in SPBE
   - If needed, add via migrations:
   ```sql
   ALTER TABLE process_businesses ENABLE ROW LEVEL SECURITY;
   CREATE POLICY probis_access ON process_businesses
     FOR SELECT USING (
       opd_id = auth.uid() OR current_setting('app.actor_opd')::uuid = opd_id
     );
   ```

3. **Supabase Auth (Not Used):**
   - Project uses NextAuth Credentials provider instead
   - Supabase Auth can be integrated later if needed

4. **Webhooks (Optional):**
   - Supabase can trigger functions on INSERT/UPDATE/DELETE
   - Not currently implemented
   - Could be used for real-time notifications (instead of Pusher)

---

## 5. Potensi Konflik dengan Steering Files

### **Tidak Ada Konflik Signifikan**

Steering files (tech.md, structure.md, product.md) sudah **comprehensive dan akurat** berdasarkan audit proyek. 

**Alignment Check:**

| Steering File | Bagian | Status |
|---------------|--------|--------|
| **tech.md** | Stack teknologi | ✅ Akurat (Node 24, Next 16.4.6, React 19.2.8, Supabase) |
| **tech.md** | Architecture patterns (6-layer) | ✅ Akurat (Routes → Actions → Repo → Schema → Components → DB) |
| **tech.md** | Server Actions entry point | ✅ Akurat (Zod validation, `can.*()` checks, `refresh()`) |
| **tech.md** | Parameterized queries | ✅ Akurat ($1, $2, ... pattern implemented) |
| **tech.md** | RBAC & 9 built-in roles | ✅ Akurat (checked in lib/permissions.ts) |
| **tech.md** | 31 migrations | ✅ Akurat (002–031 implemented) |
| **structure.md** | Folder structure | ✅ Akurat (matches actual tree) |
| **structure.md** | 6-layer architecture | ✅ Akurat (matches implementation) |
| **structure.md** | Naming conventions | ✅ Akurat (PascalCase components, camelCase utils, kebab-case routes) |
| **product.md** | 6 domains + 2 future | ✅ Akurat (probis, layanan, data, aplikasi, infrastruktur, keamanan, peta-rencana, gap) |
| **product.md** | Workflow 5 stages | ✅ Akurat (draft → submitted → verified → approved) |
| **AGENTS.md** | Design system | ✅ Akurat (shadcn/ui, GSAP, Tailwind, Hugeicons, Lottie) |

**Minor Gaps (Not Conflicts):**
- Peta Rencana & Gap Analysis: Steering says "sedang dikembangkan", actual implementation is partial but present
- AI suggestions: Steering mentions "optional", actual implementation is in lib/ai/* (complete)
- Supabase-specific details: Steering mentions briefly, skill should expand

---

## 6. Rekomendasi Implementasi Skill

### **Phase 1: spbe-development SKILL.md** (Priority: High)

**Konten:**
- Pola Server Action (copy dari bagian A di atas)
- Repository Query Patterns
- Zod Schema Pattern
- Component Patterns (Server + Client)
- Permission Checks
- Error Handling & Result Type
- Workflow & Decision Handling
- Command Reference
- Checklist untuk Fitur Baru
- Common Gotchas (5 items)

**Struktur File:**
```
.kiro/skills/spbe-development/
└── SKILL.md   (~800-1000 lines)
    ├── Pola Server Action (dengan contoh kode)
    ├── Pola Repository Query
    ├── Zod Schema Pattern
    ├── Component Patterns
    ├── Permission Checks
    ├── Error Handling
    ├── Workflow Decisions
    ├── Command Reference
    ├── Checklist
    └── Common Gotchas
```

**Usage:**
- Kiro reads this saat membuat fitur baru di app/cms/
- Referensi saat menulis Server Actions
- Panduan saat implementasi domain logic

### **Phase 2: supabase-workflow SKILL.md** (Priority: High)

**Konten:**
- Connection & Pool Config
- Migrations (how-to)
- Query Patterns (5 types)
- Schema Overview (tabel penting)
- Seed Data & Reference Management
- Performance & Monitoring
- Backup & Restore
- Common Errors
- Supabase-Specific Notes

**Struktur File:**
```
.kiro/skills/supabase-workflow/
└── SKILL.md   (~700-900 lines)
    ├── Connection & Pool Config
    ├── Migrations (how-to + template)
    ├── Query Patterns (5 contoh)
    ├── Schema Overview (tabel penting)
    ├── Seed Data & References
    ├── Performance & Monitoring
    ├── Backup & Restore
    ├── Common Errors
    └── Supabase-Specific Notes
```

**Usage:**
- Kiro reads saat perlu query database
- Referensi saat membuat migration baru
- Panduan saat troubleshoot connection issues

---

## 7. Ringkasan Eksekutif

### **Status Audit**

✅ **Penelitian Lengkap:**
- Struktur skill: 2 folder kosong, siap untuk SKILL.md
- Teknologi: 15+ libraries, Next.js 16.4.6 + React 19 + Supabase
- Arsitektur: 6-layer (Routes → Actions → Repo → Schema → Components → DB)
- Domains: 6 aktif + 2 sedang dikembangkan
- Database: 45 tables, 31 migrations, parameterized queries
- Security: NextAuth, 9 roles, 24 permissions, rate limiting, CSRF protection
- Pola: Konsisten di semua 6 domain (probis, layanan, data, aplikasi, infrastruktur, keamanan)

✅ **Steering Files Valid:**
- tech.md, structure.md, product.md sudah akurat dan comprehensive
- Tidak ada konflik dengan implementasi aktual
- Ready untuk dijadikan referensi permanen

✅ **Siap untuk Skill Creation:**
- Materi spbe-development: 800-1000 lines (pola kode, checklist, gotchas)
- Materi supabase-workflow: 700-900 lines (migrations, queries, monitoring)
- Kedua skill akan menjadi panduan Kiro permanen untuk development

---

## Catatan Penting

### **Jangan Diubah Dulu:**
- ❌ Source code aplikasi
- ❌ Database schema atau migrations
- ❌ Steering files (sudah akurat)

### **Fokus Skill Creation:**
- ✅ Buat 2 SKILL.md file dengan panduan praktis
- ✅ Buat referensi standar untuk pola kode SPBE
- ✅ Dokumentasikan common patterns & gotchas
- ✅ Siapkan Kiro untuk autonomous development tasks

---

**Laporan Dibuat Oleh:** Kiro (Claude Haiku 4.5)  
**Tanggal:** 3 Desember 2026  
**Status:** Ready for SKILL.md Implementation
