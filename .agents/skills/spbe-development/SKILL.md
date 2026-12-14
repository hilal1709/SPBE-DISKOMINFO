---
name: spbe-development
description: Project-specific development guidance for SPBE-DISKOMINFO features, domain workflows, architecture, validation, and security.
---

# SPBE-DISKOMINFO Development Skill

**Purpose:** Guide Codex in developing features for SPBE-DISKOMINFO, following verified patterns and best practices.

**Technology Stack:** Next.js 16.4.6, React 19.2.8, TypeScript 5, Node.js 24, PostgreSQL (Supabase), NextAuth 5.0.0-beta.32

**Last Updated:** December 3, 2026 | **Status:** âœ… Verified against source code

---

## Project Overview

**SPBE-DISKOMINFO** is a portal + CMS system for managing and publishing Indonesian government digital architecture (SPBE â€” Sistem Pemerintahan Berbasis Elektronik) documentation across six strategic domains:

1. **Proses Bisnis** (Process Businesses) â€” Business processes & workflows
2. **Layanan** (Services) â€” Government services
3. **Data & Informasi** (Data) â€” Datasets & information assets
4. **Aplikasi** (Applications) â€” Software systems
5. **Infrastruktur** (Infrastructure) â€” IT infrastructure components
6. **Keamanan** (Security) â€” Security activities & compliance

**Plus two in-progress modules:**
- **Peta Rencana** (Roadmap) â€” Implementation roadmap
- **Gap Analysis** â€” Gap analysis findings

**Two User Interfaces:**
- **Portal** (`/`) â€” Read-only public dashboards showing approved data
- **CMS** (`/cms`) â€” Authenticated management system for data entry & workflow

---

## Architecture Overview

### 6-Layer Architecture Pattern

The application follows a consistent 6-layer pattern used across all domains:

```
[Routes] (app/*/page.tsx, route.ts)
    â†“ HTTP request â†’ extract params
[Server Actions] (app/*/actions.ts)
    â†“ Validate input, check auth, call repo
[Repository] (lib/*/repo.ts)
    â†“ Database queries, transactions, business logic
[Schema & Validation] (lib/*/schema.ts)
    â†“ Zod schemas for type safety
[Components] (components/*)
    â†“ UI rendering (Server + Client components)
[Database] (PostgreSQL via lib/db.ts)
    â†“ 49 tables, managed via 30 migrations
```

### Key Principles

- **Server Components by Default** â€” No "use client" unless absolutely needed (forms, filters, animations)
- **Server Actions as Entry Points** â€” All mutations go through Server Actions, not API routes
- **Parameterized Queries** â€” All SQL uses `$1, $2, ...` placeholders; never string interpolation
- **Transaction Wrapper** â€” Multi-step DB operations wrapped in `tx()` for atomicity
- **Authorization at Application Level** â€” `lib/access.ts` loads actor context; `lib/permissions.ts` enforces RBAC
- **OPD Scoping** â€” Query-level filtering limits users to their organization's data
- **Cache Invalidation** â€” `refresh()` invalidates related pages after mutations

---

## Project Structure

```
app/
â”œâ”€â”€ (public)/              # Route group: public read-only
â”‚   â”œâ”€â”€ proses-bisnis/
â”‚   â”œâ”€â”€ layanan/
â”‚   â”œâ”€â”€ data/, aplikasi/, infrastruktur/, keamanan/
â”‚   â””â”€â”€ peta-rencana/, integrasi/, katalog/
â”œâ”€â”€ cms/                   # Route group: authenticated management
â”‚   â”œâ”€â”€ proses-bisnis/
â”‚   â”œâ”€â”€ layanan/
â”‚   â”œâ”€â”€ data/, aplikasi/, infrastruktur/, keamanan/
â”‚   â”œâ”€â”€ pengaturan/        # Period, reference, user management
â”‚   â”œâ”€â”€ impor/             # Import wizard
â”‚   â”œâ”€â”€ gap-analysis/, peta-rencana/  # In development
â”‚   â”œâ”€â”€ actions.ts         # Global CMS actions
â”‚   â””â”€â”€ layout.tsx         # CMS shell (auth check, theme)
â”œâ”€â”€ akun/                  # Account management
â”‚   â”œâ”€â”€ sandi/             # Change password
â”‚   â””â”€â”€ sesi/              # Manage sessions
â”œâ”€â”€ api/                   # API endpoints
â”‚   â”œâ”€â”€ auth/              # NextAuth routes
â”‚   â”œâ”€â”€ export/            # Export endpoints
â”‚   â””â”€â”€ proses-bisnis/     # Domain-specific API
â””â”€â”€ actions/               # Root-level actions
    â”œâ”€â”€ auth.ts            # Login, logout
    â””â”€â”€ akun.ts            # Account operations

lib/
â”œâ”€â”€ probis/, layanan/, data/, aplikasi/, infrastruktur/, keamanan/
â”‚   â”œâ”€â”€ repo.ts            # Database queries
â”‚   â”œâ”€â”€ schema.ts          # Zod validation
â”‚   â”œâ”€â”€ generate.ts        # Sample data
â”‚   â”œâ”€â”€ import.ts          # Excel import logic
â”‚   â”œâ”€â”€ [reference].ts     # RAB/RAL/RAD/RAA/RAI masters
â”‚   â””â”€â”€ ...
â”œâ”€â”€ peta-rencana/, gap/    # Roadmap & gap analysis
â”œâ”€â”€ access.ts              # Actor context loading
â”œâ”€â”€ permissions.ts         # RBAC predicates
â”œâ”€â”€ db.ts                  # PostgreSQL pool
â”œâ”€â”€ security/              # Auth, session, rate-limit
â””â”€â”€ cms/                   # Workflow, batch operations

components/
â”œâ”€â”€ ui/                    # shadcn/ui components
â”œâ”€â”€ blocks/                # Application patterns (data-table, filters, etc.)
â”œâ”€â”€ [domain]/              # Domain-specific components
â””â”€â”€ ...
```

---

## Six SPBE Domains

### Domain Pattern (Common to All)

Each domain follows the same structure:

**Repository** (`lib/[domain]/repo.ts`):
```typescript
export async function create[Domain](values: [Domain]Values, actor: Actor) {
  return tx(async (client) => {
    // 1. Lookup references (fail fast if missing)
    const { rows: refs } = await client.query('SELECT id FROM ref WHERE code = $1', [values.refCode]);
    if (!refs[0]) throw new Error('Reference not found');
    
    // 2. Insert main record
    const { rows } = await client.query(
      'INSERT INTO [table] (...) VALUES ($1, ..., $N) RETURNING id',
      [finalCode, values.name, actor.lockedOpd || values.opd, ...]
    );
    
    // 3. Link related records if needed (e.g., RAB L4/L5)
    await linkDeep(client, [rows[0].id]);
    
    // 4. Record audit trail
    await review(client, rows[0].id, actor, null, 'submitted', '...');
    
    return rows[0].id;
  });
}
```

**Server Action** (`app/cms/[domain]/actions.ts`):
```typescript
'use server';
export async function create[Domain](input: [Domain]Input): Promise<ActionResult<{ id: string }>> {
  const parsed = [Domain]Schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Periksa isian yang ditandai", fields: {...} };
  }
  
  try {
    const actor = await currentActor();
    if (!can.create(actor)) throw new Error("Peran tidak dapat membuat data");
    
    const id = await repo.create[Domain](parsed.data, actor);
    refresh();
    return { ok: true, data: { id } };
  } catch (error) {
    return fail(error);
  }
}
```

**Schema** (`lib/[domain]/schema.ts`):
```typescript
export const Create[Domain]Schema = z.object({
  name: z.string().min(1).max(255),
  opd: z.string().min(1),
  period: z.string().min(1),
  refCode: z.string().regex(/^[A-Z0-9]+$/, "Invalid format"),
  description: z.string().optional(),
});
```

### 1. Proses Bisnis (Process Businesses)

**Reference:** RAB (Rencana Arsitektur Bisnis) â€” 5 levels of business process hierarchy

**Key Tables:**
- `process_businesses` â€” Main records
- `rab_references` â€” RAB master (5-level hierarchy)
- `probis_reviews` â€” Verification history

**Special Features:**
- BPMN diagram support (XML + SVG stored)
- RAB L4/L5 as text if not registered as reference
- `probis_status`: "new", "upgrade", "as_is"
- Linked to services, data, applications, infrastructure via M2M tables

**Common Operations:**
- Create, update, delete process business
- Verify & validate (workflow stages)
- Import from Excel (`lib/probis/import.ts`)
- Export to Excel
- Link to BPMN diagram

### 2. Layanan (Services)

**Reference:** RAL (Rencana Arsitektur Layanan) â€” 5 levels + link to RAB L2 (government function)

**Key Tables:**
- `services` â€” Main records
- `ral_references` â€” RAL master
- `service_process_businesses` â€” M2M: Services â†’ Proses Bisnis

**Key Fields:**
- `target`: "masyarakat" (public), "usaha" (business), "asn" (employees), "pemerintah" (government)
- `metode`: "elektronik" (electronic), "hybrid", "tatap_muka" (in-person)
- Linked to process businesses (must be approved)

### 3. Data & Informasi (Data)

**Reference:** RAD (Rencana Arsitektur Data) â€” 3â€“4 levels

**Key Tables:**
- `datasets` â€” Main records
- `rad_references` â€” RAD master
- `dataset_process_businesses`, `dataset_services` â€” M2M links

**Key Fields:**
- `sifat`: "terbuka" (open), "terbatas" (restricted), "tertutup" (closed)
- `jenis`: "statistik" (statistics), "geopasial" (geospatial), "keuangan" (financial), "lainnya" (other)
- Linked to process businesses (producer) and services (consumer)

### 4. Aplikasi (Applications)

**Reference:** RAA (Rencana Arsitektur Aplikasi) â€” 2 levels

**Key Tables:**
- `applications` â€” Main records
- `raa_references` â€” RAA master
- `application_process_businesses`, `application_services`, `application_datasets` â€” M2M links

**Key Fields:**
- `basis`: "web", "desktop", "mobile", "cloud"
- `lisensi`: "open_source", "proprietary"
- `bahasa`, `kerangka` (framework/platform)

**Requirement:** Must link to at least one approved process business

### 5. Infrastruktur (Infrastructure)

**Reference:** RAI (Rencana Arsitektur Infrastruktur) â€” 2 levels + 10 component types

**10 Component Types:**
1. Fasilitas Komputasi (Computing Facilities)
2. Komputasi Awan (Cloud Computing)
3. Perangkat Keras Server (Server Hardware)
4. Jaringan (Networking)
5. Perangkat Keamanan (Security Devices)
6. Media Penyimpanan (Storage Media)
7. Periferal (Peripherals)
8. Perangkat Lunak Platform (Platform Software)
9. Jaringan Intra Pemerintah (JIP)
10. Sistem Penghubung Layanan Pemerintah (SPLP)

**Key Tables:**
- `infrastructures` â€” Main records
- `rai_references` â€” RAI master
- `infrastructure_links` â€” Component hierarchy
- `infrastructure_applications`, `infrastructure_datasets`, `infrastructure_process_businesses` â€” M2M links

**Hierarchical:** Infrastructure components can link to other components (e.g., Platform â†’ Facility â†’ Cloud)

### 6. Keamanan (Security)

**Reference:** 7 Fixed Categories (not versioned)

**7 Categories (Fixed):**
1. STD â€” Standar Teknis & Prosedur (Standards & Procedures)
2. EDU â€” Penerapan Edukasi (Education & Awareness)
3. KRT â€” Identifikasi Kerentanan (Vulnerability Identification)
4. PNK â€” Peningkatan Kapabilitas (Capability Improvement)
5. INS â€” Penanganan Insiden (Incident Response)
6. AUD â€” Audit & Compliance
7. KLK â€” Kelaikan (Certification & Assessment)

**Key Tables:**
- `security_activities` â€” Main records
- `attributes` (JSON) â€” Component-type-specific fields

**Data/Aplikasi/Infrastruktur Linkage:** These domains can reference security activities via `security` column (array of activity codes)

---

## Next.js 16.4.6 Specifics

### Breaking Changes from Earlier Versions

**Always read:** `node_modules/next/dist/docs/` for current API documentation

Key changes:
- **App Router** (not Pages Router) â€” `/app` structure, not `/pages`
- **Server Components by Default** â€” RSC architecture
- **Server Actions** â€” `'use server'` directive for mutations
- **Static/Dynamic Rendering** â€” Automatic optimization, control via `export const dynamic = 'force-dynamic'` if needed
- **Streaming** â€” `loading.tsx` per segment for better UX

### Server Components (Default)

```typescript
// app/cms/proses-bisnis/page.tsx â€” Server Component by default
import { currentActor, can } from '@/lib/access';
import * as repo from '@/lib/probis/repo';

export default async function Page() {
  const actor = await currentActor();
  if (!can.read(actor)) throw new Error('Unauthorized');
  
  const list = await repo.listProbis({ opdId: can.lockedOpd(actor) });
  
  return <ProbisListUI data={list} />;  // â† Render immediately
}
```

**Benefits:**
- No `useState` needed for data
- Direct database access
- Secure (credentials never exposed to client)
- Automatic caching by Next.js

**When to use Server Components:**
- Fetching data
- Accessing secrets (DB credentials, API keys)
- Heavy computations
- Rendering read-only UI

### Client Components (Minimal)

```typescript
'use client';  // â† Mark as client
import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import { saveProbis } from '@/app/cms/proses-bisnis/actions';
import { toast } from 'sonner';

export function CreateForm() {
  const [pending, setPending] = useState(false);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      const result = await saveProbis(new FormData(e.currentTarget));
      if (!result.ok) {
        toast.error(result.error);
      } else {
        toast.success('Probis created');
      }
    } finally {
      setPending(false);
    }
  };
  
  return <form onSubmit={handleSubmit}>...</form>;
}
```

**When to use Client Components:**
- Interactive forms & inputs
- Real-time filters & search
- Animations (GSAP, AOS)
- State management (useState, useReducer)
- Event handlers (onClick, onChange)

**Rule:** Keep client components small and focused on interactivity only. Fetch data server-side.

---

## Server Actions Pattern

Server Actions are the **primary entry point** for all mutations. They handle validation, authorization, database operations, and cache invalidation.

### Template

```typescript
'use server';
import { isValid, fail, refresh } from '@/lib/cms/result';
import { currentActor, can } from '@/lib/access';
import { [Domain]Input, [Domain]Schema } from '@/lib/[domain]/schema';
import * as repo from '@/lib/[domain]/repo';

export async function create[Domain](
  input: [Domain]Input,
  options: { submit: boolean }
): Promise<ActionResult<{ id: string }>> {
  // 1. Validate input options first
  if (!isValid(saveOptions, options)) {
    return { ok: false, error: 'Invalid options' };
  }
  
  // 2. Validate input data via Zod
  const parsed = [Domain]Schema.safeParse(input);
  if (!parsed.success) {
    const fields = Object.fromEntries(
      parsed.error.issues.map(issue => [
        String(issue.path[0]), 
        issue.message
      ])
    );
    return { ok: false, error: 'Periksa isian', fields };
  }
  
  try {
    // 3. Load actor & check permissions
    const actor = await currentActor();
    if (!can.create(actor)) {
      throw new Error('Peran Anda tidak dapat membuat data');
    }
    
    // 4. Additional domain-specific checks
    if (parsed.data.opd && can.lockedOpd(actor)) {
      // Operator OPD hanya untuk OPD sendiri
      if (can.lockedOpd(actor) !== parsed.data.opd) {
        throw new Error('Hanya untuk OPD Anda');
      }
    }
    
    // 5. Call repository
    const id = await repo.create[Domain](parsed.data, actor, options.submit);
    
    // 6. Invalidate cache
    refresh();
    
    return { ok: true, data: { id } };
  } catch (error) {
    return fail(error);  // Format error response
  }
}
```

### Result Type

```typescript
// lib/cms/result.ts (reference only)
export type ActionResult<T = undefined> = 
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Record<string, string> };

export function fail(error: unknown): ActionResult {
  if (error instanceof ZodError) {
    return {
      ok: false,
      error: 'Periksa isian yang ditandai',
      fields: Object.fromEntries(error.issues.map(i => [String(i.path[0]), i.message]))
    };
  }
  if (error instanceof Error) return { ok: false, error: error.message };
  return { ok: false, error: 'Terjadi kesalahan' };
}

export function refresh(options?: { reference?: boolean }) {
  revalidatePath('/(public)');
  revalidatePath('/cms');
  if (options?.reference) revalidatePath('/cms/pengaturan');
}
```

### Calling from Client Component

```typescript
'use client';
const result = await saveProbis(parsedData, { submit: true });

if (!result.ok) {
  if (result.fields) {
    // Field-level validation errors
    setFieldErrors(result.fields);
  }
  toast.error(result.error);
} else {
  toast.success('Data created');
}
```

---

## Repository Pattern

The repository layer encapsulates all database access. All queries must be parameterized.

### Query Construction

```typescript
// lib/probis/repo.ts
export async function getProbis(id: string) {
  const { rows } = await db().query<Row>(
    `SELECT ... FROM process_businesses WHERE id = $1`,
    [id]  // â† Parameter array, never interpolated
  );
  return rows[0] ? toRecord(rows[0]) : null;
}
```

### Dynamic WHERE Clauses

```typescript
export async function listProbis({ opdId, statuses }: Filters) {
  const where: string[] = [];
  const params: unknown[] = [];
  
  if (opdId) {
    where.push(`opd_id = $${params.push(opdId)}`);
  }
  if (statuses?.length) {
    where.push(`status = any($${params.push(statuses)})`);
  }
  
  const sql = `
    SELECT ... FROM process_businesses
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY updated_at DESC
  `;
  
  const { rows } = await db().query<Row>(sql, params);
  return rows.map(toRecord);
}
```

### Transaction Wrapper

```typescript
// Use tx() for multi-step operations
export function createProbis(values: ProbisValues, actor: Actor) {
  return tx((client) => insert(client, values, actor));
}

async function insert(client: PoolClient, v: ProbisValues, actor: Actor) {
  // All queries use same client
  const ref = await ids(client, v);
  const { rows } = await client.query(
    'INSERT INTO process_businesses (...) VALUES ($1, ..., $N) RETURNING id',
    [v.name, v.opd, ref.opd_id, ...]
  );
  await linkDeep(client, [rows[0].id]);
  return rows[0].id;
}

// tx() wrapper (in lib/probis/repo.ts):
async function tx<T>(run: (client: PoolClient) => Promise<T>) {
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
```

### âœ… DO

- âœ… Use `$1, $2, ...` for all parameters
- âœ… Pass array of values to query
- âœ… Use `tx()` for multi-step operations
- âœ… Build WHERE clauses dynamically
- âœ… Throw descriptive errors for invalid input
- âœ… Apply OPD scoping at query level
- âœ… Use connection pooling via `db()`

### âŒ DON'T

- âŒ NEVER: `SELECT * FROM table WHERE id = '${id}'` (SQL injection!)
- âŒ NEVER: String interpolation with user input
- âŒ NEVER: Assume actor permission at DB level (application-level auth only)
- âŒ NEVER: Run multi-step operations without transaction
- âŒ NEVER: Connect directly without pool
- âŒ NEVER: Hardcode connection limits

---

## Zod Validation Schema

Schemas define the shape and validation rules for domain inputs. They are located in `lib/[domain]/schema.ts`.

### Template

```typescript
import { z } from 'zod';
import type { RabIndex } from './rab-index';

// Optional text helper: trims, converts empty to null
const optionalText = z.string().trim().max(2000).optional().transform(v => v || null);

// Factory function: creates schema per RAB version
export function make[Domain]Input(rab: RabIndex) {
  return z.object({
    opd: z.string().trim().min(1, 'Pilih OPD').max(40),
    name: z.string().trim().min(3, 'Minimal 3 karakter').max(200),
    description: optionalText,
    
    // Enum field
    status: z.enum(['new', 'upgrade', 'as_is']),
    
    // Reference code with cross-validation
    rab3: z.string()
      .refine(
        (v) => rab.byCode.get(v)?.level === 3,
        'Pilih RAB Level 3'
      )
      .refine(
        (v) => !rab.children(rab.byCode.get(v)?.id).length || rab.active(rab.byCode.get(v)),
        'RAB L3 sudah tidak berlaku'
      ),
    
    // Optional with cross-field validation
    rabL4: optionalText,
    rabL5: optionalText,
  })
  .superRefine((v, ctx) => {
    // Cross-field validation
    if (v.rabL4) {
      const known = rab.byCode.get(v.rabL4);
      if ((known && known.parent !== v.rab3) || (!known && rab.children(v.rab3).length)) {
        ctx.addIssue({
          code: 'custom',
          path: ['rabL4'],
          message: `Pilih RAB Level 4 di bawah ${v.rab3}`
        });
      }
    }
  });
}

export type [Domain]Input = z.input<ReturnType<typeof make[Domain]Input>>;
export type [Domain]Values = z.output<ReturnType<typeof make[Domain]Input>>;
```

### Usage in Server Action

```typescript
const rab = (await rabFor())(input.period);
const schema = make[Domain]Input(rab);
const parsed = schema.safeParse(input);

if (!parsed.success) {
  const fields = Object.fromEntries(
    parsed.error.issues.map(issue => [
      String(issue.path[0]),
      issue.message
    ])
  );
  return { ok: false, error: 'Periksa isian', fields };
}
```

---

## Authentication & Actor Context

### Actor Loading

Actor context is loaded **per request** via `lib/access.ts`:

```typescript
import { currentActor } from '@/lib/access';

export async function saveProbis(input: ProbisInput): Promise<ActionResult> {
  try {
    const actor = await currentActor();  // â† Loaded fresh each request
    
    if (!can.create(actor)) {
      throw new Error('Peran Anda tidak dapat membuat data');
    }
    
    // ... rest of action ...
  } catch (error) {
    return fail(error);
  }
}
```

**Key Points:**
- `currentActor()` returns the **current authenticated user**
- Permissions are **reloaded from database**, not cached from JWT
- Session validity is checked against `sessions` table
- `mustChangePassword` flag triggers redirect to password change page
- Returns `null` if session is invalid or revoked

### RBAC: 9 Built-in Roles

| Role | Purpose | Key Permissions |
|------|---------|-----------------|
| `operator_opd` | OPD staff data entry | Create, edit (own OPD only), import, export |
| `organisasi` | Government affairs bureau | Verify probis & layanan |
| `validator_data` | Diskominfo data validator | Verify data, manage RAD/RAL/RAB/RAA/RAI references |
| `validator_aplikasi` | Diskominfo applications validator | Verify aplikasi, manage RAA |
| `validator_infrastruktur` | Diskominfo infrastructure validator | Verify infrastruktur, manage RAI |
| `validator_keamanan` | Diskominfo security validator | Verify keamanan |
| `operator_diskominfo` | Diskominfo operations | View all OPD, manage gap/roadmap, no verify |
| `admin` | Administrator | All except verify & user management |
| `superadmin` | Super Administrator | All permissions |

### RBAC: 24 Permissions

```typescript
// From lib/permissions.ts (reference)
const permissionCatalog = [
  // Data submission
  { group: 'Data', key: 'readAll', label: 'Lihat data semua OPD' },
  { group: 'Data', key: 'create', label: 'Tambah data' },
  { group: 'Data', key: 'edit', label: 'Ubah draf/dikembalikan' },
  { group: 'Data', key: 'editAny', label: 'Ubah data status apa pun' },
  { group: 'Data', key: 'import', label: 'Impor Excel' },
  { group: 'Data', key: 'export', label: 'Ekspor data' },
  
  // Verification
  { group: 'Verification', key: 'verify.probis', label: 'Verifikasi Probis' },
  { group: 'Verification', key: 'verify.layanan', label: 'Verifikasi Layanan' },
  { group: 'Verification', key: 'verify.data', label: 'Verifikasi Data' },
  { group: 'Verification', key: 'verify.aplikasi', label: 'Verifikasi Aplikasi' },
  { group: 'Verification', key: 'verify.infrastruktur', label: 'Verifikasi Infrastruktur' },
  { group: 'Verification', key: 'verify.keamanan', label: 'Verifikasi Keamanan' },
  { group: 'Verification', key: 'validate', label: 'Validasi final (tayang portal)' },
  
  // Reference management
  { group: 'Reference', key: 'ref.rab', label: 'Kelola RAB' },
  { group: 'Reference', key: 'ref.ral', label: 'Kelola RAL' },
  { group: 'Reference', key: 'ref.rad', label: 'Kelola RAD' },
  { group: 'Reference', key: 'ref.raa', label: 'Kelola RAA' },
  { group: 'Reference', key: 'ref.rai', label: 'Kelola RAI' },
  
  // Planning
  { group: 'Planning', key: 'rencana', label: 'Kelola gap & roadmap' },
  { group: 'Planning', key: 'view.gap', label: 'Lihat gap analysis' },
  { group: 'Planning', key: 'view.keamanan', label: 'Lihat dashboard keamanan' },
  
  // Administration
  { group: 'Admin', key: 'periods', label: 'Kelola periode' },
  { group: 'Admin', key: 'users', label: 'Kelola akun & hak akses' },
];
```

### Permission Checks

Use `can.*()` predicates before operations:

```typescript
import { can, currentActor } from '@/lib/access';

const actor = await currentActor();

if (!can.create(actor)) throw new Error('Unauthorized');
if (!can.verify(actor, 'probis')) throw new Error('Cannot verify this domain');
if (!can.manageReference(actor, 'rab')) throw new Error('Cannot manage RAB');
if (!can.readAll(actor)) {
  // User can only see own OPD
  const opdId = can.lockedOpd(actor);  // Returns actor.opdId or null if readAll
}
```

### OPD Scoping

Users without `readAll` permission are **scoped to their organization (OPD)**:

```typescript
// In repository
const opdScope = can.lockedOpd(actor);  // null if readAll, else actor.opdId

const { rows } = await db().query(
  `SELECT * FROM process_businesses 
   WHERE opd_id = $1`,
  [opdScope]
);
```

---

## Workflow: Draft â†’ Submitted â†’ Verified â†’ Approved

The 4-stage workflow applies to all 6 domains.

### Status Enum

```typescript
type SubmissionStatus = 'draft' | 'submitted' | 'verified' | 'approved' | 'rejected' | 'archived';
```

### Stage Diagram

```
Operator OPD               Bagian Organisasi          Diskominfo
     â†“                           â†“                         â†“
[Draft] â”€â†’ [Submitted] â”€â†’ [Verified] â”€â†’ [Approved] â”€â†’ [Tayang Portal]
   â†‘              â†“               â†“              â†“
   â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
              [Rejected] (dengan catatan)
```

### Role â†’ Stage Mapping

| Role | Can Create | Can Submit | Can Verify | Can Validate |
|------|-----------|-----------|-----------|-------------|
| `operator_opd` | âœ… | âœ… | âŒ | âŒ |
| `organisasi` | âŒ | âŒ | âœ… (probis/layanan only) | âŒ |
| `validator_*` | âŒ | âŒ | âœ… (own domain) | âŒ |
| `admin` | âœ… | âœ… | âŒ | âŒ |
| `superadmin` | âœ… | âœ… | âœ… | âœ… |

### Implementation

```typescript
// Server action for workflow decision
export async function reviewProbis(
  id: string,
  decision: 'verify' | 'validate' | 'reject',
  note?: string
): Promise<ActionResult<{ status: SubmissionStatus }>> {
  try {
    const actor = await currentActor();
    const current = await repo.getProbis(id);
    if (!current) throw new Error('Probis not found');
    
    // Determine target status based on current stage
    let to: SubmissionStatus;
    if (decision === 'verify' && current.status === 'submitted') {
      to = 'verified';
    } else if (decision === 'validate' && current.status === 'verified') {
      to = 'approved';
    } else if (decision === 'reject') {
      to = 'rejected';
    } else {
      throw new Error('Invalid decision for current status');
    }
    
    // Check permission for this stage
    if (to === 'verified' && !can.verify(actor, 'probis')) {
      throw new Error('Cannot verify');
    }
    if (to === 'approved' && !can.validate(actor)) {
      throw new Error('Cannot validate');
    }
    
    // Transition
    await repo.transition(id, current.status, to, actor, note);
    refresh();
    return { ok: true, data: { status: to } };
  } catch (error) {
    return fail(error);
  }
}
```

---

## UI/UX Conventions & Design System

### shadcn/ui Components

The UI uses shadcn/ui (Radix UI) components. Add new components with:

```bash
pnpm dlx shadcn@latest add <component-name>
```

Common components:
- `Button` â€” All buttons
- `Dialog` / `DetailDialog` â€” Modals
- `Form` / `FormField` â€” Form controls
- `Table` â€” Data tables
- `Badge` â€” Status badges
- `Input`, `Select`, `Textarea` â€” Form inputs

### Tailwind CSS & Design Tokens

All colors defined as CSS tokens in `app/globals.css`:

```css
/* From design system */
--brand-teal: #00A6A6;
--brand-aqua: #BBDEF0;
--brand-gold: #EFCA08;
--primary: #2D2D2F;
```

**Usage:**
```jsx
<Button className="bg-brand-teal text-white">Save</Button>
<Badge className="bg-brand-gold text-primary">Approved</Badge>
```

**Don't** write hex colors directly in components.

### Animations

For client components, use:

**GSAP** â€” Complex animations:
```typescript
'use client';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

export function AnimatedList() {
  const container = useRef(null);
  useGSAP(() => {
    gsap.from('.item', { opacity: 0, y: 20, stagger: 0.1 });
  }, { scope: container });
  
  return <ul ref={container}>...</ul>;
}
```

**AOS** â€” Scroll reveal (declarative):
```jsx
<div data-aos="fade-blur" data-aos-duration="800">
  Content revealed on scroll
</div>
```

**Sonner** â€” Toast notifications:
```typescript
import { toast } from 'sonner';

toast.success('Data saved');
toast.error(error.message);
toast.promise(promise, { loading: 'Saving...', success: 'Saved!' });
```

**Icons** â€” Hugeicons only:
```jsx
import { Icon } from '@/components/icon';

<Icon icon={CheckCircle} className="w-5 h-5" />
```

**Don't** import lucide-react or use inline SVGs without wrapping.

---

## Data Import/Export

### Export to Excel

Export returns XLSX file with query results:

```typescript
// GET /api/export/[domain]?period=...
export async function GET(req, { params }) {
  const { domain } = params;
  const period = req.nextUrl.searchParams.get('period');
  
  const actor = await currentActor();
  if (!can.export(actor)) throw new Error('Cannot export');
  
  const rows = await repo.list[Domain]({ approved: true, period });
  
  // Build XLSX
  const workbook = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows.map(r => ({
    'Kode': r.code,
    'Nama': r.name,
    // ... columns ...
  })));
  XLSX.utils.book_append_sheet(workbook, ws, domain);
  
  return new Response(XLSX.write(workbook, { type: 'buffer' }), {
    headers: {
      'Content-Type': 'application/vnd.ms-excel',
      'Content-Disposition': `attachment; filename="${domain}-export.xlsx"`,
    },
  });
}
```

### Import from Excel

Import wizard in `/cms/impor/`:

1. **User uploads file** (`previewImport` action)
   - Reads XLSX / ZIP
   - Validates rows via Zod
   - Returns preview with error/warning counts

2. **User confirms import** (`commitImport` action)
   - Validates again
   - Inserts via `importRows()` in transaction
   - Returns counts: created, updated, skipped

```typescript
export async function previewImport(form: FormData): Promise<ActionResult<ImportResult>> {
  const actor = await currentActor();
  if (!can.import(actor)) throw new Error('Cannot import');
  
  const file = form.get('file');
  const upload = readUpload(file.name, await file.arrayBuffer());
  
  const existing = await repo.existingCodes(upload.rows.map(r => r.code));
  const validated = validateRows(upload.rows, { existing, ... });
  
  return { ok: true, data: { rows: validated, ... } };
}
```

---

## Cache Invalidation

After any mutation, call `refresh()` to invalidate related pages:

```typescript
// In Server Action, after successful DB operation:
refresh();  // Clears /(public) and /cms caches

// Or with options:
refresh({ reference: true });  // Also clears /cms/pengaturan (references)
```

---

## Testing, Debugging & Regression Checks

### Before Committing a Feature

**Checklist:**

- [ ] Database migrations applied (`pnpm migrate`)
- [ ] TypeScript compiles without errors (`pnpm build`)
- [ ] ESLint passes (`pnpm lint`)
- [ ] No unsafe SQL patterns (all `$1, $2, ...`)
- [ ] All permissions checked via `can.*()` before DB operations
- [ ] Server Action has Zod validation
- [ ] Error handling via `fail()` function
- [ ] `refresh()` called after mutations
- [ ] Manual test: Create, update, delete, verify, validate (full workflow)
- [ ] Manual test: Permission checks (try with different roles)
- [ ] Manual test: OPD scoping (operator sees only own OPD)
- [ ] Manual test: Import & export
- [ ] No credential/secret leaks in code or logs

### Testing in Development

```bash
pnpm dev      # Start dev server (http://localhost:3000)
pnpm build    # Test production build
pnpm lint     # Check linting
```

**Test Accounts:** Contact team for credentials or use demo mode (if `AUTH_REQUIRED=false`)

### Debugging Tips

1. **Database queries slow?** Check indexes in `database/schema.sql`
2. **Permission denied unexpectedly?** Verify `can.*()` predicates in `lib/permissions.ts`
3. **Cache not invalidating?** Ensure `refresh()` is called after mutation
4. **Actor is null?** Session may be invalid; check `lib/access.ts` and `sessions` table
5. **TypeScript errors?** Ensure imports match source files exactly

---

## Feature Development Checklist

### Starting a New Feature

1. **Plan:**
   - [ ] Understand business requirement (read steering docs)
   - [ ] Identify affected domains & tables
   - [ ] Check if reference (RAB/RAL/RAD/RAA/RAI) exists
   - [ ] Determine RBAC requirements (which roles can do this?)
   - [ ] Plan workflow stages if applicable

2. **Database:**
   - [ ] No new tables/migrations needed? Skip this.
   - [ ] Review `database/schema.sql` and existing migrations
   - [ ] Design migration file (`database/migrations/NNN_description.sql`)
   - [ ] Test migration locally: `pnpm migrate`

3. **Backend (Repository & Schema):**
   - [ ] Create `lib/[domain]/schema.ts` with Zod schema
   - [ ] Extend `lib/[domain]/repo.ts` with queries
   - [ ] Use `tx()` wrapper for multi-step operations
   - [ ] All queries parameterized (`$1, $2, ...`)
   - [ ] Add error messages for user-facing errors

4. **Server Action:**
   - [ ] Create `app/cms/[domain]/actions.ts`
   - [ ] Add `'use server'` directive
   - [ ] Validate input via `isValid()` first, then Zod
   - [ ] Load actor & check permissions via `can.*()` predicates
   - [ ] Call repo layer
   - [ ] Call `refresh()` on success
   - [ ] Return `ActionResult` via `fail()` on error

5. **UI Components:**
   - [ ] Create Server Component page (fetch data)
   - [ ] Create Client Component form (interactivity)
   - [ ] Import `saveProbis` and other actions
   - [ ] Handle success/error via `toast` notifications
   - [ ] Use design system (shadcn/ui, Tailwind, Hugeicons)

6. **Testing:**
   - [ ] Manual: Test create, read, update, delete
   - [ ] Manual: Test with different roles & permissions
   - [ ] Manual: Test import/export if applicable
   - [ ] Manual: Test workflow stages (draft â†’ submitted â†’ verified â†’ approved)
   - [ ] Manual: Verify cache invalidation (page refreshes after mutation)
   - [ ] TypeScript: `pnpm build` without errors
   - [ ] Lint: `pnpm lint` passes

7. **Code Review:**
   - [ ] No hardcoded credentials or secrets
   - [ ] No unsafe SQL patterns
   - [ ] Permission checks are present
   - [ ] Error messages are user-friendly
   - [ ] Code follows project conventions

---

## Bug Fixing Checklist

### Investigating a Bug

1. **Reproduce:**
   - [ ] Can you reproduce the bug consistently?
   - [ ] What are the exact steps?
   - [ ] Which role/OPD is affected?
   - [ ] Is it specific to one domain or all?

2. **Isolate:**
   - [ ] Read error message in logs or console
   - [ ] Check database for expected data
   - [ ] Review Server Action code path
   - [ ] Check permissions: does actor have required `can.*()` permission?
   - [ ] Check OPD scoping: is data filtered correctly?

3. **Fix:**
   - [ ] Is it a database issue? Check migration, indexes, schema
   - [ ] Is it a permission issue? Fix `lib/permissions.ts`
   - [ ] Is it a validation issue? Fix Zod schema
   - [ ] Is it a cache issue? Ensure `refresh()` is called
   - [ ] Is it a type issue? Check TypeScript types

4. **Test:**
   - [ ] Reproduce the original bug â€” is it fixed?
   - [ ] Test related features â€” did you break anything?
   - [ ] Test with different roles â€” does permission fix work?
   - [ ] Run `pnpm build && pnpm lint` â€” no new errors?

5. **Document:**
   - [ ] Why did the bug occur?
   - [ ] Why does the fix work?
   - [ ] Add comment in code if non-obvious

---

## When in Doubt

1. **Read the source code first** before making assumptions about behavior
2. **Check the steering documents** for architecture & patterns
3. **Review existing implementations** in the same domain
4. **Ask for permission checks** â€” if unsure, add `can.*()` predicate
5. **Test manually** with different roles & data before committing
6. **Never skip validation** â€” always use Zod schemas
7. **Never hardcode SQL** â€” always parameterize queries
8. **Never assume actor permission** â€” always check auth

---

**Last Verified:** December 3, 2026 âœ…  
**Source Code:** Verified against actual implementation  
**Database:** Verified against live 49-table schema

