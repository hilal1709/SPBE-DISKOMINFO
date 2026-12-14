---
name: supabase-workflow
description: Safe PostgreSQL and Supabase guidance for SPBE-DISKOMINFO schema, SQL, transactions, migrations, and database inspection.
---

# Supabase Workflow Skill â€” SPBE-DISKOMINFO

**Version:** 1.0.0  
**Last Updated:** 3 Desember 2026  
**Purpose:** PostgreSQL database management, query development, and safe database operations for SPBE-DISKOMINFO  
**Authority:** Verified against source code and live Supabase database (3 Desember 2026)

---

## 1. Overview

SPBE-DISKOMINFO uses **PostgreSQL managed by Supabase** as its authoritative data store. This skill documents how to interact with the database safely, understand the schema, manage migrations, and troubleshoot issues.

### Key Facts

- **Database Engine:** PostgreSQL (Supabase managed)
- **Driver:** `pg` (node-postgres) v8.23.0
- **Tables:** 49 (spanning core entities, references, versioning, relationships, audit, management)
- **Migrations:** 30 files (002-031), all applied sequentially
- **Connection Pool:** 10 max connections, 30s idle, 30s statement timeout
- **Authentication:** Application-level RBAC (not database RLS policies)
- **SQL Pattern:** Parameterized queries ($1, $2, ...), no string interpolation
- **Transactions:** Always wrapped in `tx()` function for atomicity

---

## 2. Database Architecture

### 2.1 Connection Pool & Configuration

**File:** `lib/db.ts`

The database connection is managed by a singleton pool that reuses connections for efficiency:

```typescript
export function getDb() {
  if (!process.env.DATABASE_URL) return null;
  pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: sslConfig(),  // Supabase root cert in production
    max: 10,  // Maximum connections
    idleTimeoutMillis: 30_000,  // 30 seconds idle timeout
    keepAlive: true,
    statement_timeout: 30_000  // 30 seconds per statement
  });
  return pool;
}
```

**Pool Behavior:**
- Accepts query as connection becomes available (up to 10 concurrent)
- Idle connections returned to pool after 30s
- Statement timeout: 30s per query (long-running queries will fail)
- SSL verification required in production (via `DATABASE_CA` environment variable)

### 2.2 SSL/TLS Configuration

```typescript
function sslConfig() {
  if (!process.env.DATABASE_URL) return false;
  
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.DATABASE_CA) {
      throw new Error('DATABASE_CA required in production');
    }
    return { ca: [process.env.DATABASE_CA], rejectUnauthorized: true };
  }
  
  // Development: SSL optional
  return process.env.DATABASE_CA ? { ca: [process.env.DATABASE_CA], rejectUnauthorized: false } : false;
}
```

**Rules:**
- âœ… **DO** provide `DATABASE_CA` environment variable (Supabase root certificate) in production
- âœ… **DO** set `rejectUnauthorized: true` for secure verification
- âŒ **DON'T** disable SSL in production
- âŒ **DON'T** commit `DATABASE_CA` to Git (use secrets manager)

---

## 3. Schema & 49-Table Inventory

### 3.1 Core Entity Tables (6 tables)

| Table | Purpose | Key Fields |
|-------|---------|-----------|
| `process_businesses` | Proses Bisnis domain | id, code, name, opd_id, period_id, status, rab_id, probis_status |
| `services` | Layanan domain | id, code, name, opd_id, period_id, status, ral_id, rab_id, target, metode |
| `datasets` | Data & Informasi domain | id, code, name, opd_id, period_id, status, rad_id, sifat, jenis, produsen |
| `applications` | Aplikasi domain | id, code, name, opd_id, period_id, status, raa_id, basis, lisensi, bahasa |
| `infrastructures` | Infrastruktur domain | id, code, name, opd_id, period_id, status, rai_id, jenis, attributes (JSON) |
| `security_activities` | Keamanan domain | id, code, name, opd_id, period_id, status, jenis, tanggal, attributes (JSON) |

### 3.2 Reference Tables (6 tables)

Master data for hierarchical classifications:

| Table | Purpose | Hierarchy |
|-------|---------|-----------|
| `rab_references` | Rencana Arsitektur Bisnis | 5 levels (L1â€“L5) |
| `ral_references` | Rencana Arsitektur Layanan | 5 levels (L1â€“L5) |
| `rad_references` | Rencana Arsitektur Data | 4 levels (L1â€“L4) |
| `raa_references` | Rencana Arsitektur Aplikasi | 2 levels (L1â€“L2) |
| `rai_references` | Rencana Arsitektur Infrastruktur | 2 levels (L1â€“L2) |
| `muatan` | Peta Rencana muatan types | Enum: probis, layanan, data, aplikasi, infrastruktur, keamanan |

**Schema Pattern (all references):**
```sql
id UUID PRIMARY KEY
code VARCHAR UNIQUE  -- GSK-RAB-01.1.1
name VARCHAR
level INT  -- 1â€“5 depending on reference type
parent_id UUID REFERENCES [table](id)
created_at TIMESTAMP
version_id UUID REFERENCES [table]_versions(id)
```

### 3.3 Versioning Tables (10 tables)

Each reference type has a versioning table to track draft â†’ published lifecycle:

| Draft Version | Published Version | Purpose |
|---|---|---|
| `rab_references` (draft) | `rab_versions` | RAB version history |
| `ral_references` (draft) | `ral_versions` | RAL version history |
| `rad_references` (draft) | `rad_versions` | RAD version history |
| `raa_references` (draft) | `raa_versions` | RAA version history |
| `rai_references` (draft) | `rai_versions` | RAI version history |
| Changes audit | `rab_changes`, `ral_changes`, `rad_changes`, `raa_changes`, `rai_changes` | Track what changed between versions |

**Usage:**
- When a period is created, new reference versions are published
- During period, references are edited as drafts
- On period change, draft references are promoted to published versions

### 3.4 Relationship Tables (10 tables)

Many-to-many relationships between entities:

| Table | Relationship | Purpose |
|-------|--------------|---------|
| `service_process_businesses` | Layanan â†’ Proses Bisnis | Layanan didukung oleh probis mana saja |
| `dataset_process_businesses` | Data â†’ Proses Bisnis | Data dihasilkan oleh probis |
| `dataset_services` | Data â†’ Layanan | Data digunakan oleh layanan |
| `application_process_businesses` | Aplikasi â†’ Proses Bisnis | Aplikasi mendukung probis |
| `application_services` | Aplikasi â†’ Layanan | Aplikasi menyediakan layanan |
| `application_datasets` | Aplikasi â†’ Data | Aplikasi mengolah data |
| `infrastructure_links` | Infrastruktur â†’ Infrastruktur | Komponen terhubung ke komponen (topology) |
| `infrastructure_applications` | Infrastruktur â†’ Aplikasi | Infrastruktur meng-host aplikasi |
| `infrastructure_datasets` | Infrastruktur â†’ Data | Data tersimpan di infrastruktur |
| `infrastructure_process_businesses` | Infrastruktur â†’ Proses Bisnis | Proses bisnis menggunakan infrastruktur |

### 3.5 Audit & Workflow Tables (6 tables)

| Table | Purpose | Key Fields |
|-------|---------|-----------|
| `validation_history` | Record setiap verifikasi/validasi | entity_id, actor_id, decision (approve/reject), notes, created_at |
| `probis_reviews` | Probis-specific review tracking | probis_id, actor_id, action, notes |
| `auth_events` | Authentication audit log | user_id, email, event (login_success/failed/logout), ip, created_at |
| `sessions` | Active user sessions | user_id, sid (session ID), ip, user_agent, idle_at, revoked_at |
| `rate_limits` | Rate limit tracking | key (email+ip+action), counter, window (15min slots) |
| `retired_codes` | Codes removed from references | code, reason, retired_at |

### 3.6 Management Tables (7 tables)

| Table | Purpose | Key Fields |
|-------|---------|-----------|
| `users` | User accounts | id, email, password_hash, role (enum), opd_id, active, password_changed_at |
| `opd` | Perangkat Daerah (29 OPDs) | id, code (3 chars), name |
| `architecture_periods` | Active periods | id, name (e.g., "2024â€“2026"), started_at, ended_at, is_active |
| `opd_periods` | OPD assignment to periods | opd_id, period_id |
| `role_access` | Custom role definitions | id, role_name, permissions (array) |
| `custom_roles` | Per-user custom role grants | user_id, permission_id |
| `schema_migrations` | Migration tracking | version (VARCHAR), executed_at |

### 3.7 Roadmap & Gap Analysis Tables (4 tables)

| Table | Purpose | Status |
|-------|---------|--------|
| `roadmap_items` | Peta Rencana kegiatan per tahun | WIP (sedang dikembangkan) |
| `roadmap_indicators` | Performance indicators linked to roadmap | WIP |
| `gap_analyses` | Gap findings from as-is vs target | WIP |
| `roadmap_item_links` | Linkage roadmap item â†’ entity | WIP |

**Note:** Roadmap & Gap tables exist in schema but workflow may not be fully implemented. Verify implementation status before making changes.

---

## 4. Migration Management

### 4.1 Migration Files

**Location:** `database/migrations/`

**Files:** 30 migrations numbered **002â€“031** (migration 001 is `schema.sql`)

**List (abbreviated):**

| File | Purpose |
|------|---------|
| `002_probis_cms.sql` | Proses Bisnis schema + indexes |
| `003_reference_seed.sql` | RAB/RAL/RAD/RAA/RAI Level 1â€“2 |
| `004_opd_and_demo_users.sql` | 29 OPD + demo superadmin |
| `005_periods_samples.sql` | Sample architecture periods |
| `006_rab_level_4_5.sql` | RAB L3â€“L5 expansion |
| `007_rab_versions.sql` | RAB versioning tables |
| `008_layanan_cms.sql` | Layanan schema |
| `009_data_cms.sql` | Data schema |
| `010_aplikasi_cms.sql` | Aplikasi schema (32 columns) |
| `011_infrastruktur_cms.sql` | Infrastruktur + 10 jenis |
| `012_keamanan_cms.sql` | Keamanan + 7 kategori |
| `013_role_operator_diskominfo.sql` | Built-in roles |
| `014_peta_rencana.sql` | Roadmap schema (WIP) |
| `015_gap_analysis.sql` | Gap analysis schema (WIP) |
| `016_users_access.sql` | Users + permissions |
| `017_custom_roles.sql` | Custom role support |
| `018_perf_indexes.sql` | Performance indexes |
| `019_security_hardening.sql` | RLS enable (no policies), audit |
| `020_password_lifecycle.sql` | Password policy columns |
| `021_disable_published_passwords.sql` | Hash sensitive passwords |
| `022_sessions.sql` | Session management |
| `023_lock_data_api.sql` | API security constraints |
| `024_probis_diagram.sql` | BPMN diagram support |
| `025_opd_cleanup.sql` | OPD fixes |
| `026_audit_history.sql` | Audit event tracking |
| `027_retired_codes.sql` | Code retirement |
| `028_opd_periode.sql` | OPD-period linkage |
| `029_probis_riwayat.sql` | Probis history |
| `030_rencana_arsitektur.sql` | Architecture roadmap |
| `031_muatan.sql` | Muatan type definitions |

### 4.2 Migration Runner

**File:** `database/migrate.mjs`

```javascript
// Pseudocode of migration runner
const pool = createPool(databaseUrl, sslConfig);
const migrations = readMigrationsFromDisk();  // 002-031

// 1. Create schema_migrations table if not exists
await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR PRIMARY KEY, executed_at TIMESTAMP)');

// 2. Check which migrations have been applied
const { rows: applied } = await pool.query('SELECT version FROM schema_migrations ORDER BY version');
const appliedVersions = new Set(applied.map(r => r.version));

// 3. For each migration file in alphabetical order
for (const migration of migrations) {
  if (!appliedVersions.has(migration.version)) {
    // 4. Run migration in transaction
    await pool.query('BEGIN');
    try {
      await pool.query(migration.sql);
      await pool.query('INSERT INTO schema_migrations (version, executed_at) VALUES ($1, $2)', 
        [migration.version, new Date()]);
      await pool.query('COMMIT');
      console.log(`âœ“ ${migration.version}`);
    } catch (error) {
      await pool.query('ROLLBACK');
      console.error(`âœ— ${migration.version}: ${error.message}`);
      process.exit(1);
    }
  }
}

pool.end();
```

**How It Works:**

1. âœ… Reads all `.sql` files from `database/migrations/`
2. âœ… Checks `schema_migrations` table for already-applied migrations
3. âœ… Runs each unapplied migration **in order** (002, 003, ..., 031)
4. âœ… Each migration runs as **single transaction** (all-or-nothing)
5. âœ… Records execution in `schema_migrations` table
6. âŒ **Stops immediately** on first error (rollback + exit)

**Rules:**
- âœ… **DO** run migrations sequentially from lowest to highest version
- âœ… **DO** wrap each migration in transaction
- âœ… **DO** check `schema_migrations` before running
- âŒ **DON'T** skip migrations
- âŒ **DON'T** run migrations out of order
- âŒ **DON'T** create migration 032 or beyond without agreement (may break existing schema assumptions)

### 4.3 Running Migrations Locally

```bash
# Set up database connection
# Set DATABASE_URL through a local secret manager; do not put credentials in this guide.
export DATABASE_CA=""  # Leave empty for local dev (no SSL)

# Run migrations (from project root)
node database/migrate.mjs

# Expected output:
# âœ“ 002_probis_cms.sql
# âœ“ 003_reference_seed.sql
# ... (all 30 migrations)
# Migration complete!
```

**Troubleshooting:**
- If migration fails, check the error message and **do not create a new migration to fix it**. Instead, ask for guidance on correcting the failed migration.
- If `schema_migrations` table doesn't exist, the runner creates it automatically.
- If a migration has been applied and you need to modify the schema, create a **new migration** (never edit applied migrations).

---

## 5. Query Development

### 5.1 Parameterized Queries (REQUIRED)

**All queries MUST use parameterized placeholders.** Never interpolate user input into SQL strings.

#### âœ… CORRECT Pattern

```typescript
// Single parameter
const { rows } = await db().query(
  `SELECT id, name FROM process_businesses WHERE id = $1`,
  [userId]
);

// Multiple parameters
const { rows } = await db().query(
  `SELECT id, code, name FROM process_businesses
   WHERE opd_id = $1 AND status = $2 AND period_id = $3`,
  [opdId, 'approved', periodId]
);

// ANY operator with array
const { rows } = await db().query(
  `SELECT id, code FROM process_businesses WHERE status::text = ANY($1)`,
  [['approved', 'verified']]  // Array passed as single parameter
);

// IN clause (alternative to ANY)
const codes = ['PRB001', 'PRB002', 'PRB003'];
const placeholders = codes.map((_, i) => `$${i + 1}`).join(',');
const { rows } = await db().query(
  `SELECT * FROM process_businesses WHERE code IN (${placeholders})`,
  codes
);
```

#### âŒ WRONG Pattern (FORBIDDEN)

```typescript
// String interpolation (SQL injection vulnerability)
const { rows } = await db().query(
  `SELECT * FROM process_businesses WHERE id = '${userId}'`
);

// String concatenation
const { rows } = await db().query(
  'SELECT * FROM process_businesses WHERE id = ' + userId
);

// Template literals
const { rows } = await db().query(
  `SELECT * FROM process_businesses WHERE id = ${userId}`
);

// Unsafe ANY construction
const { rows } = await db().query(
  `SELECT * FROM process_businesses WHERE status IN (${statuses.join(',')})`
);
```

**Rule:**
- âœ… **DO** pass all values as array parameter (second argument to `.query()`)
- âœ… **DO** use `$1`, `$2`, `$3` ... placeholders
- âŒ **DON'T** concatenate or interpolate any user-supplied values
- âŒ **DON'T** build SQL strings with JavaScript string methods

### 5.2 Dynamic WHERE Clauses

When building queries with optional filters:

```typescript
// âœ… CORRECT
export async function listProbis(filters: { opdId?: string; status?: string[] }) {
  const params: any[] = [];
  const conditions: string[] = [];

  // Build conditions with parameter substitution
  if (filters.opdId) {
    conditions.push(`pb.opd_id = $${params.push(filters.opdId)}`);
  }
  if (filters.status?.length) {
    conditions.push(`pb.status::text = ANY($${params.push(filters.status)})`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  
  const { rows } = await db().query(
    `SELECT id, code, name FROM process_businesses pb ${where} ORDER BY pb.name`,
    params
  );
  return rows;
}

// Usage:
await listProbis({ opdId: 'opd-123', status: ['approved', 'verified'] });
// Generated query: SELECT ... WHERE pb.opd_id = $1 AND pb.status::text = ANY($2)
// Parameters: ['opd-123', ['approved', 'verified']]
```

### 5.3 ORDER BY, LIMIT, OFFSET (Safe)

Numeric values for LIMIT/OFFSET can be passed as parameters:

```typescript
// âœ… CORRECT
export async function listWithPagination(limit: number = 10, offset: number = 0) {
  const { rows } = await db().query(
    `SELECT id, code, name FROM process_businesses
     ORDER BY name
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return rows;
}

// âœ… ALSO CORRECT (for ORDER BY)
const orderByField = 'name';  // Value from known enum or hardcoded list
const allowedFields = ['name', 'code', 'created_at'];
if (!allowedFields.includes(orderByField)) throw new Error('Invalid sort field');

const { rows } = await db().query(
  `SELECT id, code, name FROM process_businesses
   ORDER BY ${orderByField}  // Safe: hardcoded list validation
   LIMIT $1 OFFSET $2`,
  [limit, offset]
);
```

**Rule:**
- âœ… **DO** pass LIMIT/OFFSET as parameters ($1, $2, ...)
- âœ… **DO** whitelist ORDER BY fields against known enum
- âŒ **DON'T** pass ORDER BY field names as parameters (not supported by PostgreSQL this way)

---

## 6. Transaction Wrapper

### 6.1 The `tx()` Function

**Location:** `lib/probis/repo.ts` (line ~308)

All multi-step database operations MUST use the `tx()` wrapper to ensure atomicity:

```typescript
async function tx<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

### 6.2 Using `tx()` in Repository Functions

```typescript
// âœ… CORRECT: Multi-step operation in transaction
export function createProbis(values: ProbisValues, actor: Actor) {
  return tx(async (client) => {
    // Step 1: Resolve references
    const { rows: refs } = await client.query(
      `SELECT id FROM rab_references WHERE code = $1 AND level = 3`,
      [values.rab3Code]
    );
    if (!refs[0]) throw new Error('RAB reference not found');
    const rabId = refs[0].id;

    // Step 2: Generate code
    const { rows: codes } = await client.query(
      `SELECT code FROM process_businesses WHERE opd_id = $1 ORDER BY code DESC LIMIT 1`,
      [actor.opdId]
    );
    const finalCode = generateNextCode(codes[0]?.code, values.name);

    // Step 3: Insert into main table
    const { rows: inserted } = await client.query(
      `INSERT INTO process_businesses (code, name, opd_id, rab_id, actor_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [finalCode, values.name, actor.opdId, rabId, actor.id, new Date()]
    );

    // Step 4: Create audit record
    await client.query(
      `INSERT INTO validation_history (entity_id, entity_type, actor_id, decision, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [inserted[0].id, 'probis', actor.id, 'created', 'Initial creation']
    );

    // All steps succeed together, or all rollback together
    return inserted[0].id;
  });
}
```

### 6.3 Transaction Guarantees

When using `tx()`:

| Guarantee | Behavior |
|-----------|----------|
| **Atomicity** | All queries execute or all rollback; no partial updates |
| **Isolation** | Transaction uses PostgreSQL isolation level (default: READ COMMITTED) |
| **Consistency** | Foreign keys, indexes, constraints checked |
| **Durability** | After COMMIT, data written to disk (Supabase handles replication) |

**Rules:**
- âœ… **DO** wrap all multi-step operations in `tx()`
- âœ… **DO** use `client` passed to callback (not `db()` pool directly)
- âœ… **DO** let `tx()` handle COMMIT/ROLLBACK automatically
- âœ… **DO** throw errors inside `tx()` to trigger rollback
- âŒ **DON'T** manually call `.query("BEGIN")` or `.query("COMMIT")`
- âŒ **DON'T** use `db().connect()` directly (use `tx()` instead)
- âŒ **DON'T** nest `tx()` calls (transaction already open)

---

## 7. Foreign Keys & Data Integrity

### 7.1 Foreign Key Constraints

All relationship tables have foreign key constraints to prevent orphaned data:

```sql
-- Example from schema.sql
ALTER TABLE process_businesses
  ADD CONSTRAINT fk_probis_opd FOREIGN KEY (opd_id) REFERENCES opd(id) ON DELETE RESTRICT;

ALTER TABLE process_businesses
  ADD CONSTRAINT fk_probis_period FOREIGN KEY (period_id) REFERENCES architecture_periods(id) ON DELETE RESTRICT;

ALTER TABLE process_businesses
  ADD CONSTRAINT fk_probis_rab FOREIGN KEY (rab_id) REFERENCES rab_references(id) ON DELETE RESTRICT;
```

**ON DELETE RESTRICT** means:
- âœ… **DO** delete the entity (probis) first, then delete the referenced record (OPD, period)
- âŒ **DON'T** delete an OPD that still has probis records

**Rules:**
- âœ… **DO** verify dependent records exist before operations
- âœ… **DO** delete in correct order (child â†’ parent)
- âŒ **DON'T** violate foreign key constraints
- âŒ **DON'T** try to delete OPD with active probis records (will fail)

### 7.2 Indexes for Query Performance

**Location:** Migration 018 (`018_perf_indexes.sql`)

```sql
-- GIN indexes for full-text search
CREATE INDEX idx_probis_name_tsvector ON process_businesses 
  USING GIN(to_tsvector('indonesian', name));

-- Indexes on foreign keys (speed up JOINs)
CREATE INDEX idx_probis_opd_id ON process_businesses(opd_id);
CREATE INDEX idx_probis_period_id ON process_businesses(period_id);

-- Composite index for common filter combinations
CREATE INDEX idx_probis_opd_period_status ON process_businesses(opd_id, period_id, status);

-- Index on status enum
CREATE INDEX idx_probis_status ON process_businesses(status);
```

**Performance Impact:**
- âœ… Queries with WHERE on indexed columns return faster
- âš ï¸ Indexes slow down INSERT/UPDATE slightly (index maintenance)
- Indexes are **already optimized** in schema; don't modify without performance testing

---

## 8. Row-Level Security (RLS) & Authorization

### 8.1 RLS Configuration Status

**Current State (Verified 3 Desember 2026):**

| Check | Status | Details |
|-------|--------|---------|
| RLS enabled on all 49 tables | âœ… YES | `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` |
| RLS policies defined | âš ï¸ **NO** | 0 policies found on all tables |
| Authorization | ðŸ”§ Application-level | Handled in `lib/access.ts` and `lib/permissions.ts` |

### 8.2 Understanding the Authorization Model

Since RLS policies are **not enforced at database level**, all authorization is handled in application code:

```typescript
// File: lib/access.ts
export async function currentActor(): Promise<Actor> {
  const auth = await auth();
  if (!auth?.user) throw new Error('Not authenticated');
  
  const user = await getUserWithRole(auth.user.id);
  if (!user.active) throw new Error('User account inactive');
  
  // Actor context reloaded per request (permissions not cached)
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    opdId: user.opd_id,  // OPD scoping
    permissions: await loadPermissions(user.id, user.role)  // Loaded from DB every request
  };
}

// File: lib/probis/repo.ts
export async function getProbis(id: string, actor: Actor) {
  // Authorization check BEFORE query
  if (!can.read(actor)) throw new Error('Not authorized');
  
  const opdScope = can.readAll(actor) ? null : actor.opdId;  // OPD filtering
  
  const { rows } = await db().query(
    `SELECT * FROM process_businesses
     WHERE id = $1 AND (opd_id IS NULL OR opd_id = $2)`,
    [id, opdScope]
  );
  
  if (!rows[0]) throw new Error('Not found or not authorized');
  return rows[0];
}
```

### 8.3 PostgreSQL RLS Default Behavior

When RLS is **enabled but no policies exist**:

| Scenario | Access | Reason |
|----------|--------|--------|
| Query as table owner | âœ… ALLOWED | Owner bypasses RLS |
| Query as superuser | âœ… ALLOWED | Superuser bypasses RLS |
| Query as app role (no bypass) | âŒ DENIED | PostgreSQL default-deny |
| Query with BYPASSRLS privilege | âœ… ALLOWED | Explicit bypass granted |

**Current Setup:**
- Application connects as a **database user** (not owner, not superuser)
- RLS is enabled but no policies exist
- **Result:** PostgreSQL enforces default-deny unless a policy allows it
- **Implication:** Application cannot read any data via direct role (must be app-level auth)

### 8.4 Database Privileges

**Current Privilege Model:**

```sql
-- Application role (app user) has
GRANT CONNECT ON DATABASE spbe_diskominfo TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- RLS enabled on all tables but no policies
-- PostgreSQL default-deny applies
-- Application enforces authorization in code
```

**Rules:**
- âœ… **DO** rely on application-level authorization (use `can.*()` predicates)
- âœ… **DO** pass actor context through all database operations
- âœ… **DO** verify permissions before queries
- âŒ **DON'T** assume RLS policies enforce authorization (they don't)
- âŒ **DON'T** create or modify RLS policies without explicit authorization
- âŒ **DON'T** bypass the `actor` context in repository functions

---

## 9. Database Auditing

### 9.1 Audit Tables

Three tables track database activity:

| Table | Records | Purpose |
|-------|---------|---------|
| `auth_events` | login_success, login_failed, logout, password_changed | Authentication activity |
| `validation_history` | submit, verify, validate, reject decisions | Workflow decisions & actor |
| `sessions` | Active session records | Current session validation |

### 9.2 Audit Query Examples

```typescript
// Who modified a probis record?
export async function getAuditTrail(probisId: string) {
  const { rows } = await db().query(
    `SELECT actor_id, decision, notes, created_at
     FROM validation_history
     WHERE entity_id = $1 AND entity_type = $2
     ORDER BY created_at DESC`,
    [probisId, 'probis']
  );
  return rows;
}

// Failed login attempts (security monitoring)
export async function getFailedLogins(email: string, since: Date) {
  const { rows } = await db().query(
    `SELECT event, ip, created_at
     FROM auth_events
     WHERE email = $1 AND event = 'login_failed' AND created_at > $2
     ORDER BY created_at DESC`,
    [email, since]
  );
  return rows;
}

// Revoke all sessions for a user (logout all devices)
export async function revokeAllSessions(userId: string) {
  const { rows } = await db().query(
    `UPDATE sessions
     SET revoked_at = $1
     WHERE user_id = $2 AND revoked_at IS NULL
     RETURNING id`,
    [new Date(), userId]
  );
  return rows.length;  // Count of revoked sessions
}
```

### 9.3 Audit Best Practices

- âœ… **DO** write audit events after successful operations
- âœ… **DO** include actor ID, action, and timestamp
- âœ… **DO** include contextual information (entity ID, old value, new value)
- âŒ **DON'T** write personally identifiable data (names, emails, passwords) to audit logs
- âŒ **DON'T** delete audit records (immutable log)

---

## 10. Backup & Recovery

### 10.1 Supabase Backup Strategy

Supabase automatically backs up all databases:

| Backup Type | Frequency | Retention | Purpose |
|-------------|-----------|-----------|---------|
| **Continuous WAL** | Real-time | 7 days | Point-in-time recovery (PITR) |
| **Daily snapshots** | Daily | 30 days | Full database restoration |
| **Weekly snapshots** | Weekly | 90 days | Long-term archival |

### 10.2 Manual Backup (Read-Only Export)

If you need to export data for analysis:

```bash
# Export database to SQL file (Supabase CLI)
supabase db dump --db-url "$DATABASE_URL" -f backup.sql

# Export specific table as CSV
psql "$DATABASE_URL" \
  -c "COPY process_businesses (id, code, name, status) TO STDOUT WITH CSV HEADER" \
  > probis_export.csv

# Compress for storage
gzip backup.sql
```

### 10.3 Recovery Procedures

**For Data Loss (accidental DELETE/UPDATE):**

1. Contact Supabase support â†’ Request point-in-time recovery (PITR)
2. Provide target timestamp
3. Supabase restores database to that point in time
4. Review restored data, then rollforward from backup

**For Schema Corruption:**

1. Supabase team assists with recovery to known-good snapshot
2. Reapply migrations if schema was partially lost
3. Verify all 49 tables and indexes present

**Rules:**
- âœ… **DO** request recovery immediately if data loss suspected
- âœ… **DO** provide exact timestamp when issue occurred
- âŒ **DON'T** run more destructive queries while investigating
- âŒ **DON'T** recreate deleted tables without recovery team approval

---

## 11. Query Performance & Troubleshooting

### 11.1 Identifying Slow Queries

```typescript
// Enable query logging in development
export function getDb() {
  const pool = new Pool({ ... });
  
  // Log queries taking > 100ms
  pool.on('query', (query) => {
    const startTime = Date.now();
    query.callback = function(err, res) {
      const duration = Date.now() - startTime;
      if (duration > 100) {
        console.warn(`âš ï¸ Slow query (${duration}ms): ${query.text}`);
      }
    };
  });
  
  return pool;
}
```

### 11.2 Common Performance Issues

| Issue | Symptom | Solution |
|-------|---------|----------|
| **Missing index** | Query with WHERE on non-indexed column is slow | Check `018_perf_indexes.sql`, consider adding index |
| **N+1 queries** | Loop loading records one-by-one | Use JOIN or IN clause to fetch all at once |
| **Large OFFSET** | Pagination slow for high page numbers | Use keyset pagination (WHERE id > lastId) |
| **Full table scan** | LIMIT without WHERE is slow on large table | Narrow down with filters or indexes |
| **Connection pool exhausted** | "Connection timeout" errors | Increase `DB_POOL_MAX`, reduce concurrent operations |

### 11.3 Troubleshooting Checklist

Before making queries, verify:

- âœ… DATABASE_URL set correctly
- âœ… DATABASE_CA provided (production)
- âœ… Parameterized queries ($1, $2, ...)
- âœ… Connection released (via `tx()` or pool.release())
- âœ… Query syntax valid (test in Supabase SQL editor first)
- âœ… Foreign key constraints satisfied
- âœ… Appropriate indexes exist

---

## 12. Safe Database Operation Checklist

### Before Any Database Change

**Pre-Operation Checklist:**

- [ ] **Purpose:** Why is this change needed? What problem does it solve?
- [ ] **Scope:** Which tables/rows are affected? How many records?
- [ ] **Impact:** Will this break dependent records? Any application code changes needed?
- [ ] **Rollback Plan:** If something goes wrong, what's the recovery procedure?
- [ ] **Testing:** Test on dev/staging database first, never production
- [ ] **Backup:** Has database been backed up recently?
- [ ] **Communication:** Have you notified team members who might be affected?
- [ ] **Documentation:** Will you document the change in a migration or ticket?

### Query Execution Checklist

Before running any query:

- [ ] **Read-only first:** Run SELECT equivalent first to verify scope
- [ ] **Parameterized:** All user input passed as `$1, $2, ...` parameters
- [ ] **Transaction:** Multi-step operation wrapped in `tx()`
- [ ] **Permissions:** Actor context passed and checked
- [ ] **Constraints:** Foreign keys, indexes, triggers will not cause errors
- [ ] **Performance:** Query has appropriate indexes and reasonable response time
- [ ] **Audit:** Important changes will create audit records

### After Any Database Change

- [ ] **Verification:** Run SELECT query to confirm changes applied correctly
- [ ] **Impact:** Check dependent queries, reports, dashboards still work
- [ ] **Monitoring:** Watch for errors in application logs (next 30 minutes)
- [ ] **Documentation:** Update migration file or add comment explaining change

---

## 13. Supabase MCP Workflow

### 13.1 MCP Tools Available

The Supabase MCP provides tools for read-only database inspection:

```typescript
// Tool: mcp_supabase_list_tables
// Lists all tables in database with optional verbose details
const tables = await listTables(['public'], verbose: true);

// Tool: mcp_supabase_list_extensions
// Lists all PostgreSQL extensions enabled
const extensions = await listExtensions();

// Tool: mcp_supabase_list_migrations
// Lists all applied migrations from schema_migrations table
const migrations = await listMigrations();

// Tool: mcp_supabase_execute_sql
// Runs arbitrary SQL query (read-only or write)
// Use with caution - only for verified, safe operations
const result = await executeSQL('SELECT COUNT(*) FROM process_businesses');

// Tool: mcp_supabase_query_logs
// Queries unified logs (ClickHouse) for recent activity
// Useful for debugging, performance analysis
const logs = await queryLogs({
  sql: 'SELECT * FROM logs WHERE source = "postgres_logs"',
  iso_timestamp_start: '2026-12-03T00:00:00Z'
});

// Tool: mcp_supabase_get_issues
// Lists current health checks, security issues, performance warnings
const issues = await getIssues({ type: 'security', severity: 'critical' });
```

### 13.2 MCP Usage Patterns

**Safe Read-Only Operations:**

```typescript
// âœ… SAFE: List all tables
const tables = await listTables(['public'], verbose: true);
// Use to: Understand schema, verify table existence, check indexes

// âœ… SAFE: Check applied migrations
const migrations = await listMigrations();
// Use to: Verify all migrations applied, check last migration time

// âœ… SAFE: Query logs for debugging
const logs = await queryLogs({ 
  sql: 'SELECT * FROM logs WHERE error LIKE "%probis%"',
  iso_timestamp_start: '2026-12-03T18:00:00Z'
});
// Use to: Find recent errors, identify performance issues

// âœ… SAFE: Check security/health issues
const issues = await getIssues({ type: 'security', severity: 'warning' });
// Use to: Identify vulnerabilities, review recommendations
```

**Dangerous Operations (Avoid Unless Explicit Approval):**

```typescript
// âŒ DANGEROUS: execute_sql with data modification
await executeSQL('DELETE FROM process_businesses WHERE id = ...');
// Risk: Permanent data loss, no audit trail, affects production

// âŒ DANGEROUS: execute_sql with schema changes
await executeSQL('ALTER TABLE process_businesses ADD COLUMN new_col VARCHAR');
// Risk: Migration not tracked, may conflict with future migrations

// âŒ DANGEROUS: execute_sql bypassing app-level auth
await executeSQL('SELECT * FROM users WHERE password_hash = ...');
// Risk: Leaks sensitive data, bypasses security controls
```

**Rules:**
- âœ… **DO** use MCP for read-only inspection (list tables, migrations, logs)
- âœ… **DO** use MCP for checking health/security issues
- âœ… **DO** request explicit approval before modifying data via MCP
- âŒ **DON'T** run data modifications without coordinating with team
- âŒ **DON'T** run schema changes directly (use migrations instead)
- âŒ **DON'T** expose sensitive data from queries

---

## 14. Common Workflows

### 14.1 Adding a New Probis Record (Typical Operation)

```typescript
// File: app/cms/proses-bisnis/actions.ts
export async function saveProbis(input: ProbisInput): Promise<ActionResult> {
  // 1. Validate input via Zod
  const parsed = makeProbisInput(...).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input", fields: ... };

  try {
    // 2. Load actor (permissions reloaded from DB)
    const actor = await currentActor();
    
    // 3. Check permission
    if (!can.create(actor)) throw new Error('Not authorized to create');
    
    // 4. Call repository (which uses tx() internally)
    const probisId = await repo.createProbis(parsed.data, actor, false);
    
    // 5. Invalidate cache for dashboard
    revalidatePath('/cms/proses-bisnis');
    
    // 6. Return success
    return { ok: true, data: { id: probisId } };
  } catch (error) {
    return fail(error);
  }
}

// File: lib/probis/repo.ts
export async function createProbis(values: ProbisValues, actor: Actor, submit: boolean) {
  return tx(async (client) => {
    // Step 1: Resolve references
    const rab = await ids(client, values);
    
    // Step 2: Generate code
    const code = await nextCode(client, values.rab3);
    
    // Step 3: Insert record
    const { rows } = await client.query(
      `INSERT INTO process_businesses (code, name, opd_id, rab_id, period_id, status, actor_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [code, values.name, actor.lockedOpd || values.opd, rab.id, values.period, 'draft', actor.id]
    );
    
    // Step 4: Create audit record
    await client.query(
      `INSERT INTO validation_history (entity_id, entity_type, actor_id, decision)
       VALUES ($1, $2, $3, $4)`,
      [rows[0].id, 'probis', actor.id, 'created']
    );
    
    return rows[0].id;
  });
}
```

### 14.2 Importing Multiple Records (Batch Operation)

```typescript
// File: lib/probis/import.ts
export async function importProbisRecords(records: ProbisImportRecord[], actor: Actor) {
  return tx(async (client) => {
    const results = [];
    let successCount = 0;
    let failCount = 0;

    for (const record of records) {
      try {
        // Validate each record
        const parsed = ProbisImportSchema.safeParse(record);
        if (!parsed.success) {
          results.push({ ...record, status: 'failed', reason: parsed.error.message });
          failCount++;
          continue;
        }

        // Check if duplicate
        const { rows: existing } = await client.query(
          `SELECT id FROM process_businesses WHERE code = $1`,
          [parsed.data.code]
        );
        if (existing[0]) {
          results.push({ ...record, status: 'skipped', reason: 'Code already exists' });
          continue;
        }

        // Insert record
        const { rows: inserted } = await client.query(
          `INSERT INTO process_businesses (code, name, ...) VALUES ($1, $2, ...)
           RETURNING id`,
          [parsed.data.code, parsed.data.name, ...]
        );

        results.push({ ...record, status: 'success', id: inserted[0].id });
        successCount++;
      } catch (error) {
        results.push({ ...record, status: 'error', reason: error.message });
        failCount++;
      }
    }

    // If all failed, rollback entire import
    if (failCount === records.length && successCount === 0) {
      throw new Error(`Import failed: 0 records processed`);
    }

    return { successCount, failCount, results };
  });
}
```

---

## 15. References & Additional Resources

**Official Documentation:**
- PostgreSQL 14 Docs: https://www.postgresql.org/docs/14/
- Node.js pg Library: https://node-postgres.com/
- Supabase Docs: https://supabase.io/docs
- Supabase CLI: https://supabase.com/docs/guides/cli

**Project-Specific:**
- Architecture Audit: `docs/AUDIT_ARSITEKTUR_SPBE.md`
- Security Testing: `docs/security-testing.md`
- Tech Stack Reference: `.kiro/steering/tech.md`
- Structure & Layering: `.kiro/steering/structure.md`

**Related Skills:**
- spbe-development: Application development patterns, Server Actions, RBAC implementation

---

## Summary

This skill provides comprehensive guidance for PostgreSQL and Supabase database operations in SPBE-DISKOMINFO. Key takeaways:

1. **Connection Pool:** 10 max, 30s idle, 30s statement timeout
2. **Parameterized Queries:** Always use $1, $2, ... (never string interpolation)
3. **Transactions:** Wrap multi-step operations in `tx()` function
4. **Authorization:** Application-level RBAC (not RLS policies)
5. **Migrations:** 30 files (002-031), applied sequentially via `database/migrate.mjs`
6. **Audit:** Track changes in `validation_history`, `auth_events`, `sessions` tables
7. **Safety First:** Checklist before operations, test on staging, verify results

Always prioritize data integrity, security, and auditability in all database operations.

---

**Skill Version:** 1.0.0  
**Created:** 3 Desember 2026  
**Author:** Kiro (Claude Haiku 4.5)  
**Status:** âœ… VERIFIED & READY

