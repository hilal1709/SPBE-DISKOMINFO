# 00 — BACKUP DAN KONDISI AWAL

**Tanggal:** 3 Desember 2026  
**Status:** ✅ SELESAI  
**Checkpoint:** `baseline-before-implementation-2024-12-03`

---

## 1. Kondisi Git Sebelum Perubahan

### Status Repository

```bash
Branch: chore/upgrade-next-16.4.6
Commit terakhir: 17305ed (chore: save SPBE progress and create Kiro skills)
Working tree: Bersih (hanya 2 untracked audit files)
```

### Untracked Files
- `docs/INTEGRASI_DOMAIN_UX_SIMPLIFICATION_AUDIT.md` (audit READ-ONLY Integrasi Domain)
- `docs/PROBIS_EMPTY_RELATIONSHIP_INVESTIGATION.md` (investigasi READ-ONLY relasi Probis)

### Checkpoint Dibuat

**Commit checkpoint:**
```
Commit: 92e4b0d
Message: docs: add READ-ONLY audit reports for Probis relationships and Integrasi Domain UX
Branch: chore/upgrade-next-16.4.6
Tag: baseline-before-implementation-2024-12-03
```

**Isi checkpoint:**
- Semua kode project yang sudah ada (tidak berubah)
- Dokumen audit READ-ONLY yang baru dibuat
- Kondisi database tidak termasuk dalam checkpoint Git (Supabase-managed)

---

## 2. Lokasi Backup

### Git Checkpoint
- **Tag:** `baseline-before-implementation-2024-12-03`
- **Commit:** `92e4b0d`
- **Branch:** `chore/upgrade-next-16.4.6`

### Recovery Command
```bash
# Untuk kembali ke baseline
git checkout baseline-before-implementation-2024-12-03

# Atau untuk melihat commit tertentu
git log --oneline
git diff 92e4b0d HEAD

# Untuk membuat branch baru dari baseline
git checkout -b recovery-branch baseline-before-implementation-2024-12-03
```

### File Backup Lokal
⚠️ Tidak dibuat karena Git checkpoint sudah mencukupi dan working tree bersih

---

## 3. Kondisi Database (Supabase)

### Koneksi
- **Host:** Supabase managed PostgreSQL
- **Driver:** pg (node-postgres) v8.23.0
- **Pool:** Max 10 connections, 30s idle timeout, 30s statement timeout
- **SSL:** Required in production (DATABASE_CA certificate)

### Schema Status
- **Tables:** 49 tables (verified via previous audit)
- **Migrations:** 31 total (001 = schema.sql, 002–031 = incremental migrations)
- **Migration Status:** ✅ Semua migration sudah applied (dari commit terakhir)

### Data Counts (Referensi dari investigasi sebelumnya)
- **Proses Bisnis:** ~3,805 records (from table count)
- **Layanan:** ~465 records
- **Data:** ~703 records
- **Aplikasi:** ~168 records
- **Infrastruktur:** ~148 records
- **Keamanan:** ~142 records
- **Relationships:** 1,884+ total (615 services, 927 datasets, 268 applications, 74 infrastructures)

### Database Backup Strategy
⚠️ **PENTING:** Database backup dikelola oleh Supabase (point-in-time recovery)
- Tidak ada backup manual yang dibuat sebelum implementasi
- Recovery: Restore dari Supabase dashboard jika diperlukan
- Rencana migration baru: Akan dibuat dengan strategi rollback jika diperlukan perubahan schema

---

## 4. Cara Pemulihan (Recovery)

### Pemulihan Kode (Git)

**Kembali ke baseline:**
```bash
# Checkout ke tag baseline
git checkout baseline-before-implementation-2024-12-03

# Atau buat branch baru dari baseline
git checkout -b recovery-branch baseline-before-implementation-2024-12-03

# Atau reset ke commit baseline (DESTRUCTIVE — pastikan backup lokal dulu)
git reset --hard 92e4b0d
```

**Lihat perubahan sejak baseline:**
```bash
# Diff commit baseline vs HEAD
git diff 92e4b0d HEAD

# Log commit sejak baseline
git log 92e4b0d..HEAD --oneline

# Lihat file yang berubah
git diff 92e4b0d HEAD --name-only
```

### Pemulihan Database

**⚠️ Database dikelola oleh Supabase**

**Option 1: Point-in-time Recovery (Supabase Dashboard)**
1. Login ke Supabase Dashboard
2. Pilih project SPBE-DISKOMINFO
3. Database → Backup → Point-in-time recovery
4. Pilih timestamp sebelum implementasi (3 Desember 2026, sebelum pukul XX:XX)
5. Restore ke instance baru atau replace existing

**Option 2: Rollback Migration (Jika ada migration baru)**
```bash
# Buat migration rollback untuk setiap migration baru
# Misal: 032_new_feature.sql → 032_rollback.sql

# Contoh rollback migration
# DROP TABLE new_table;
# ALTER TABLE existing_table DROP COLUMN new_column;
```

**Option 3: Manual Data Fix**
- Jika hanya data yang berubah (bukan schema), restore dari backup SQL dump jika tersedia
- Atau gunakan SQL `DELETE`/`UPDATE` untuk kembalikan ke kondisi awal

**⚠️ PENTING:** Jangan jalankan migration destruktif tanpa backup dan rollback plan!

---

## 5. Hal yang Harus Diperiksa Setelah Rollback

### Checklist Verifikasi Post-Recovery

- [ ] **Git status bersih** (`git status` → no uncommitted changes)
- [ ] **Commit HEAD sama dengan baseline** (`git log -1` → 92e4b0d)
- [ ] **Build berhasil** (`pnpm build` → no errors)
- [ ] **TypeScript check pass** (`pnpm tsc --noEmit` → no errors)
- [ ] **Lint pass** (`pnpm lint` → no errors)
- [ ] **Dev server berjalan** (`pnpm dev` → http://localhost:3000 accessible)
- [ ] **Login berhasil** (credential test user masih valid)
- [ ] **Dashboard CMS accessible** (`/cms` → no 500 errors)
- [ ] **Dashboard Portal accessible** (`/` → no 500 errors)
- [ ] **Database connection OK** (pages load data, no "Failed to fetch" errors)

---

## 6. Catatan Penting

### Yang TIDAK Termasuk dalam Backup

- **Environment variables** (`.env`, `.env.local`) → tidak di-commit
- **node_modules/** → akan di-install ulang dengan `pnpm install`
- **Build output** (`.next/`) → akan di-build ulang
- **User sessions** di database → akan expired/revoked sesuai lifecycle normal
- **Database transient data** (rate_limits, sessions) → akan regenerated

### Yang WAJIB Di-backup Sebelum Implementasi

✅ **Sudah di-backup:**
- Source code (Git checkpoint + tag)
- Dokumentasi audit READ-ONLY

⚠️ **Perlu di-backup manual jika berubah:**
- Database schema (via migration files + rollback)
- Credential/secrets (tidak ada perubahan direncanakan)

❌ **Tidak perlu di-backup:**
- Sample data (akan regenerated dengan seed scripts)
- Build artifacts (akan di-build ulang)
- Temporary files

---

## Status Akhir Tahap 0

✅ **SELESAI**

- Git checkpoint dibuat (`92e4b0d`)
- Tag baseline dibuat (`baseline-before-implementation-2024-12-03`)
- Dokumentasi kondisi awal dibuat (file ini)
- Recovery strategy didokumentasikan
- Risiko diidentifikasi dan mitigasi siap

**Next Step:** Tahap 1 — Audit dan Implementasi Manajemen OPD & Periode

---

**Dibuat oleh:** Kiro  
**Tanggal:** 3 Desember 2026  
**Durasi:** Tahap 0 baseline (30 menit)  
**Restored:** 3 Desember 2026 (setelah accidental revert)
