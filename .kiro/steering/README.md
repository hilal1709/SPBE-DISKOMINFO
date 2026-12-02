# Agent Steering Documents — SPBE-DISKOMINFO

**Last Updated:** December 2, 2026  
**Status:** ✅ All 3 documents complete and auto-loaded

---

## Overview

Three comprehensive steering documents automatically loaded into every Kiro context, providing unified guidance for SPBE-DISKOMINFO development.

**Inclusion:** `auto` — These files are always available in agent conversations without explicit reference.

---

## The Three Documents

### 1. 📦 **product.md** — Product & Domain Architecture

**What It Contains:**
- Tujuan aplikasi (purpose: portal + CMS for SPBE architecture management)
- Enam domain SPBE (Probis, Layanan, Data, Aplikasi, Infrastruktur, Keamanan)
  * Data models for each domain
  * Master references (RAB/RAL/RAD/RAA/RAI)
  * Workflow and status lifecycle
  * Features and special capabilities
- Portal publik (read-only dashboards, data filtering, export)
- CMS (authenticated management, 10-menu structure)
- Workflow & status alur (5-stage verification/validation process)
- Peran & hak akses (9 built-in roles, 24 permissions, OPD scoping)
- Peta Rencana & Gap Analysis (status: sedang dikembangkan)

**Length:** ~3,500 lines

**Use When:**
- Understanding what features to build
- Designing domain data models
- Planning user workflows
- Defining permissions and roles
- Clarifying product requirements

**Example Sections:**
```
## Enam Domain SPBE
### 1. Proses Bisnis (`probis`)
- Definisi, master reference (RAB), data model, workflow, fitur khusus
### 2. Layanan (`layanan`)
- Definisi, master reference (RAL), data model, workflow, linkage
### 3. Data & Informasi (`data`)
- Definisi, master reference (RAD), data model, security dependencies
[... and 3 more domains ...]

## Portal Publik
- Routes, data source, features, halaman spesial
- Peta Rencana, Gap Analysis (sedang dikembangkan)
```

---

### 2. 🏗️ **structure.md** — Project Structure & Layering

**What It Contains:**
- Folder struktur lengkap (33 main directories)
  * Purpose dan isi setiap direktori
  * Subdirectories per domain
  * Asset organization
- 6-layer architecture (Routes → Server Actions → Repository → Schema → Components → Database)
  * Responsibility setiap layer
  * Code patterns dan contoh
  * Data flow dari request ke database
- Key directories & responsibilities (tabel owner)
- Naming conventions (files, functions, types, routes)
- Import aliases (@/* from repo root)
- Reference ke tech.md dan product.md

**Length:** ~2,800 lines

**Use When:**
- Finding where to put new code
- Understanding layer responsibilities
- Following consistent naming conventions
- Reading existing code
- Planning component/function structure

**Example Sections:**
```
## Folder Structure Overview
app/
  ├── (public)/           # Public route group
  ├── cms/               # CMS route group (auth required)
  ├── akun/              # Account management
  ├── api/               # API endpoints
  ├── actions/           # Root-level server actions
  └── [other routes]

components/
  ├── ui/                # shadcn/ui (auto-generated)
  ├── blocks/            # Application patterns
  ├── charts/            # Data visualization
  ├── motion/            # Animations
  ├── dashboards/        # Domain dashboards
  ├── cms/               # CMS patterns
  └── [domain folders]

lib/
  ├── probis/            # Proses Bisnis domain logic
  ├── layanan/           # Layanan domain logic
  ├── [4 more domains]
  ├── security/          # Auth, session, rate-limit, audit
  ├── cms/               # Workflow, batch ops
  ├── [other modules]
  └── [utilities]

database/
  ├── schema.sql         # Initial DDL
  ├── seed.sql           # Base seed data
  ├── migrate.mjs        # Migration runner
  └── migrations/        # 31 versioned migrations

## 6-Layer Architecture
Routes (page.tsx, route.ts)
  ↓
Server Actions (actions.ts)
  ↓
Repository (repo.ts)
  ↓
Schema & Validation (schema.ts)
  ↓
Components (UI rendering)
  ↓
Database (PostgreSQL)
```

---

### 3. ⚙️ **tech.md** — Technology Stack & Implementation Patterns

**What It Contains:**
- Stack teknologi per kategori
  * Runtime & Framework (Node.js 24, Next.js 16.4.6, React 19)
  * Backend & Database (pg 8.23.0, PostgreSQL, NextAuth 5)
  * Frontend & UI (shadcn/ui, Tailwind CSS 4, Hugeicons)
  * Animation & Motion (GSAP, AOS, anime.js, Swiper)
  * Data Visualization (Chart.js, react-chartjs-2)
  * Document Processing (XLSX SheetJS, fflate)
  * Real-time & External (Pusher, Google Gemini API)
  * Build & Development (ESLint 9, tsx, Tailwind, shadcn CLI)
- Architecture patterns
  * App Router & Routing
  * Server Components & Server Actions
  * Repository & Database Access (parameterized queries)
  * Authentication & Authorization (RBAC, 9 roles, 24 permissions)
  * Validation & Error Handling (Zod)
  * Caching & Invalidation (revalidatePath, revalidateTag)
  * Import/Export (XLSX templates, ZIP archives)
  * Realtime Collaboration (Pusher WebSocket)
  * Reference Versioning (Draft → Publish workflow)
- Security & Access Control (19 controls identified)
  * Authentication (Credentials provider, JWT + sessions)
  * Password Security (bcryptjs, lifecycle, rate limiting)
  * Session Management (12h absolute, 30m idle)
  * Authorization (RBAC, OPD scoping, permission re-fetch)
  * CSRF Protection (Origin header validation)
  * Content Security Policy (CSP header)
  * Other security headers (HSTS, X-Frame-Options, etc.)
  * Data Upload Security (magic bytes, ZIP limits)
  * Rate Limiting (5/15m account+IP login attempts)
  * Audit & Logging (audit_events table)
- Database & Migration Strategy
  * Connection pool (10 connections, 30s idle, 30s statement timeout)
  * SSL/TLS (certificate verification, Supabase root cert)
  * Migration runner (schema.sql → migrations/002–031 in order)
  * 31 versioned migrations (probis, referensi, roles, security, etc.)
  * Seed data (base referensi, example generation scripts)
  * Reference extraction (RAB/RAL/RAD/RAA/RAI from Excel)
- Code Quality & Testing
  * Linting (ESLint 9)
  * TypeScript (strict mode, ES2017 target)
  * Testing (security scan via GitHub Actions)
  * Dependency Management (pnpm, security patches)
- Deployment & Environment
  * Build output (.next or NEXT_DIST_DIR)
  * Environment variables (required, optional, feature toggles)
  * Hosting (Supabase DB, Vercel app, Pusher service)

**Length:** ~2,600 lines

**Use When:**
- Choosing libraries and frameworks
- Writing SQL queries (parameterization required)
- Implementing authentication or permissions
- Setting up new features
- Configuring deployment
- Understanding security patterns
- Working with animations or charts
- Troubleshooting dependency issues

**Example Sections:**
```
## Stack Teknologi

### Runtime & Framework
- JavaScript Runtime: Node.js 24
- Framework: Next.js 16.4.6 (breaking changes from earlier versions)
- React: 19.2.8 (Server Components + Server Actions)
- TypeScript: ^5 (strict mode)
- Package Manager: pnpm 11

### Backend & Database
- Database Driver: pg (node-postgres) 8.23.0
- Database Server: PostgreSQL (Supabase managed)
- Authentication: NextAuth 5.0.0-beta.32
- Password Hashing: bcryptjs 3.0.3
- Schema Validation: Zod 4.6.7

### Frontend & UI
- UI Components: shadcn/ui (Radix UI 1.6.7)
- CSS Framework: Tailwind CSS 4
- Icons: Hugeicons React 1.1.10
- Form State: React Hook Form
- Notifications: Sonner 2.0.8
[... and more ...]

## Architecture Patterns

### 1. App Router & Routing
- Route groups: (public), cms, akun, api, login
- Loading & error boundaries: loading.tsx, error.tsx
- Key routes: 10+ public dashboards, 6+ CMS domains

### 2. Server Components & Server Actions
- Default: Server Components (no "use client" unless needed)
- Client Components: Forms, filters, modals, animations
- Server Actions: Entry points for all mutations
- Pattern: Validate → Check auth → Call repo → Revalidate cache

### 3. Repository & Database Access
- Pattern: Hand-written parameterized queries (no ORM)
- Files: lib/[domain]/repo.ts
- Key: Parameterized queries ($1, $2), OPD scoping, error handling

### 4. Authentication & Authorization
- Authentication: Credentials provider (email/password)
- Authorization: RBAC with 9 built-in roles, 24 permissions
- Session: JWT + server-side session table
- Cookie: __Host-spbe.sid (secure, httpOnly, sameSite=lax)

### 5. Validation & Error Handling
- Input Validation: Zod schemas per domain
- Error Handling: Try-catch in actions, toast notifications

### 6. Caching & Invalidation
- Next.js Caching: revalidatePath(), revalidateTag()
- Real-time: Pusher broadcast → router.refresh()

### 7. Import/Export
- Export: Domain-specific XLSX templates with query mapping
- Import: XLSX/ZIP parsing, row validation, atomic transaction
- Limitations: ZIP max 1000 entries, 100 MB

### 8. Realtime Collaboration (Pusher)
- Server: Pusher.trigger() after mutations
- Client: Pusher.subscribe() channel, router.refresh() on update

## Security & Access Control

### 1. Authentication
- Method: NextAuth 5.0.0-beta.32 Credentials provider
- Credentials: Email + Password + Period

### 2. Password Security
- Hashing: bcryptjs, cost 12
- Policy: ≥12 chars, letters+numbers, not name/email/common
- Lifecycle: Temporary → Force change on first login

### 3. Session Management
- Strategy: JWT + server-side session table
- Lifetime: 12h absolute, 30m idle
- Revocation: Logout or password change

### 4. Authorization & RBAC
- Roles: 9 built-in + custom
- Permissions: 24 catalog
- OPD Scoping: User without readAll → locked to own OPD

### 5-10. [CSRF, CSP, Headers, Upload Security, Rate Limiting, Audit]
```

---

## How to Use These Documents

### For Quick Answers

**"Where do I put this new API endpoint?"**
→ Read `structure.md` → Folder Structure → `app/api/`

**"How should I structure a domain module?"**
→ Read `structure.md` → Layering Architecture → 6-layer pattern

**"What permission does this feature need?"**
→ Read `product.md` → Peran & Hak Akses → Permission catalog

**"How do I write a database query?"**
→ Read `tech.md` → Repository & Database Access

**"How do I implement user authentication?"**
→ Read `tech.md` → Authentication & Authorization

**"What's the workflow for Probis?"**
→ Read `product.md` → Proses Bisnis → Workflow

### For Deep Dives

**Understanding data flow:**
1. `structure.md` → Data Flow Diagram (request to DB)
2. `tech.md` → Server Components & Server Actions
3. `product.md` → Specific domain data model

**Implementing a new feature:**
1. `product.md` → Understand what feature does
2. `structure.md` → Find where to put code
3. `tech.md` → Choose libraries and patterns
4. Write code following established patterns

**Security hardening:**
1. `tech.md` → Security & Access Control section (19 controls)
2. `docs/security-testing.md` → Testing procedures
3. `docs/laporan-keamanan.md` → Security findings

### For Onboarding New Developers

**Day 1:** Read `README.md` + `AGENTS.md` (design system)

**Day 2:** Read `.kiro/steering/product.md` (what app does)

**Day 3:** Read `.kiro/steering/structure.md` (how code is organized)

**Day 4:** Read `.kiro/steering/tech.md` (technologies used)

**Day 5:** Read `docs/AUDIT_ARSITEKTUR_SPBE.md` (comprehensive reference)

---

## Document Statistics

| Document | Lines | Sections | Topics |
|----------|-------|----------|--------|
| **product.md** | ~3,500 | 10+ | 6 domains, portal, CMS, roles, workflows, Peta Rencana/Gap Analysis |
| **structure.md** | ~2,800 | 8+ | Folder structure, 6-layer architecture, naming conventions, data flow |
| **tech.md** | ~2,600 | 10+ | Technology stack (8 categories), architecture patterns (8 areas), security (10 controls) |
| **TOTAL** | ~8,900 | 28+ | Complete product, structure, and technology guidance |

---

## Related Documentation

**Deep Dives:**
- `docs/AUDIT_ARSITEKTUR_SPBE.md` — Comprehensive architecture analysis (30+ sections)
- `docs/design-system.md` — UI patterns, colors, tokens, animations
- `docs/security-testing.md` — Security testing procedures
- `docs/laporan-keamanan.md` — Security findings and risk levels

**Quick Reference:**
- `AGENTS.md` — Development rules (wajib) and design system
- `README.md` — Quick start guide
- `.env.example` — Environment variables template

**For Code:**
- `app/cms/proses-bisnis/actions.ts` — Server Actions pattern example
- `lib/probis/repo.ts` — Repository/queries pattern example
- `lib/probis/schema.ts` — Zod validation pattern example

---

## Status

✅ **All 3 documents complete and ready**

- Automatically loaded in every Kiro context (inclusion: auto)
- 100% based on audit findings (not speculation)
- Cross-referenced for easy navigation
- Comprehensive coverage of product, structure, and technology
- Maintained in Git for team access

---

**Created:** December 2, 2026  
**Agent:** Kiro (Claude Haiku 4.5)  
**Status:** Ready for use in development

