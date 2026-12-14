# Product & Domain Architecture — SPBE Diskominfo

**Last Updated:** December 2, 2026 (Audit READ-ONLY)  
**Inclusion:** auto (applies to all contexts unless explicitly matched)

---

## Tujuan Aplikasi

**SPBE Diskominfo Kabupaten Gresik** adalah sistem portal + CMS untuk manajemen dan publikasi arsitektur SPBE (Sistem Pemerintahan Berbasis Elektronik) tingkat kabupaten. Sistem ini memfasilitasi dokumentasi, verifikasi, validasi, dan publikasi enam domain arsitektur SPBE sesuai panduan Kemenpan RB dan Kementerian Komunikasi & Informatika.

### Komponen Utama

**1. Portal Publik** (`/`)
- Dashboard read-only yang menampilkan proyeksi tervalidasi dari 6 domain arsitektur
- Tersedia untuk publik (tanpa login)
- Hanya menampilkan data dengan status `approved` / `tervalidasi`
- Mencakup 2 dashboard analisis (Peta Rencana, Gap Analysis) — status sebagian sedang dikembangkan

**2. CMS (Content Management System)** (`/cms`)
- Area manajemen terbatas login untuk pengguna authorized
- Memungkinkan entry data, verifikasi, validasi, impor/ekspor per domain
- Alur workflow: Draf → Ajukan → Verifikasi → Validasi → Tayang di portal

---

## Enam Domain SPBE

Setiap domain memiliki implementasi lengkap: CRUD form, verifikasi/validasi workflow, impor/ekspor template Excel, referensi berversi, dan dashboard publik.

### 1. Proses Bisnis (`probis`)

**Definisi:** Kegiatan atau serangkaian kegiatan yang terstruktur dan terukur untuk mencapai sasaran organisasi.

**Master Reference:** RAB (Rencana Arsitektur Bisnis) — 5 level hierarki
- Level 1–2: Urusan pemerintahan (otomatis saat memilih RAB L3)
- Level 3–5: Spesifikasi proses bisnis

**Data Model:**
```
process_businesses
  id: uuid
  code: GSK-PRB [RAB L3 code].[urutan]
  name: Nama proses bisnis
  opd_id: uuid → Perangkat Daerah pembuat
  period_id: uuid → Periode aktif
  status: draft | submitted | verified | approved | rejected | archived
  probis_status: "new" | "upgrade" | "as_is"
  updated_at: timestamp
  diagram: uuid (optional) → BPMN diagram
```

**Workflow:**
1. **Operator OPD** mengisi draf atau langsung submit
2. **Bagian Organisasi** (peran `organisasi`) verifikasi
3. **Diskominfo** (peran `validator_data` etc) validasi → `approved`
4. Data `approved` tampil di portal `/proses-bisnis`

**Fitur Khusus:**
- BPMN diagram support (diagram id tersimpan, tampil di detail)
- Riwayat verifikasi mencatat actor, status dari/ke, catatan
- AI suggestion (Gemini): auto-fill nama, deskripsi, SAP, IKU, RAB mapping

### 2. Layanan (`layanan`)

**Definisi:** Kegiatan atau hasil kegiatan yang diselenggarakan oleh pemerintah untuk memenuhi kebutuhan publik.

**Master Reference:** RAL (Rencana Arsitektur Layanan) — 5 level, + RAB L2 (urusan pemerintahan)

**Data Model:**
```
services
  id: uuid
  code: GSK-LYN [RAL L3 code].[urutan]
  name: Nama layanan
  opd_id: uuid → Perangkat Daerah penyelenggara
  period_id: uuid → Periode aktif
  target: "masyarakat" | "usaha" | "asn" | "pemerintah"
  metode: "elektronik" | "hybrid" | "tatap_muka"
  ral_id: uuid → RAL L3 (otomatis saat dipilih)
  rab_id: uuid → RAB L2 urusan (manual)
  status: draft | submitted | verified | approved | rejected | archived
  probis: [{ id, name }] → Proses bisnis yang dilayani (tautan M2M)
```

**Workflow:**
- Sama dengan probis: Operator → Verifikasi Bagian Organisasi → Validasi Diskominfo → Approved

**Fitur Khusus:**
- Target & metode menggunakan pilihan tetap; "Elektronik" & "Hybrid" dihitung terdigitalisasi
- RAL dipetakan otomatis saat periode RAL berubah
- Linkage ke probis (tautan M2M)
- Dashboard `/layanan` menampilkan statistik terdigitalisasi

### 3. Data & Informasi (`data`)

**Definisi:** Informasi hasil pengumpulan, pengolahan, analisis, dan/atau sintesis atas data yang dihasilkan oleh organisasi.

**Master Reference:** RAD (Rencana Arsitektur Data) — 4 level (L1–L3 biasanya, L4 rare)

**Data Model:**
```
datasets
  id: uuid
  code: GSK-DAT [RAD code].[urutan]
  name: Nama data
  opd_id: uuid → Wali data (Perangkat Daerah penanggung jawab)
  period_id: uuid → Periode aktif
  produsen: string | null → Penanggung jawab/produsen data
  sifat: "terbuka" | "terbatas" | "tertutup"
  jenis: "statistik" | "geopasial" | "keuangan" | "lainnya"
  rad_id: uuid → RAD L2/L3
  status: draft | submitted | verified | approved | rejected | archived
  security: { [key: string]: string[] } → Dependensi keamanan (array kode kegiatan)
  probis: [{ id, name }] → Proses bisnis penghasil data
  layanan: [{ id, name }] → Layanan pengguna data
```

**Workflow:**
- Operator OPD → Verifikasi Diskominfo (**validator_data**) → Validasi Diskominfo → Approved

**Fitur Khusus:**
- Verifikator khusus role `validator_data`
- Linkage ke probis (master) dan layanan (dependent)
- Tautan keamanan: array kode kegiatan keamanan tervalidasi pada periode yang sama
- Dashboard `/data` menampilkan sifat/jenis/interoperabilitas

### 4. Aplikasi (`aplikasi`)

**Definisi:** Perangkat lunak atau sistem yang mendukung proses bisnis organisasi.

**Master Reference:** RAA (Rencana Arsitektur Aplikasi) — 2 level (L1–L2; L3+ belum ada di template)

**Data Model:**
```
applications
  id: uuid
  code: GSK-APL [RAA L2 code].[urutan]
  name: Nama aplikasi
  opd_id: uuid → Unit operasional teknologi (pemilik)
  period_id: uuid → Periode aktif
  basis: "web" | "desktop" | "mobile" | "cloud"
  lisensi: "open_source" | "proprietary"
  bahasa: string
  kerangka: string | null → Framework/platform
  raa_id: uuid → RAA L2 (otomatis saat dipilih)
  status: draft | submitted | verified | approved | rejected | archived
  probis: [{ id, name, status }] → Proses bisnis (minimum 1 tervalidasi)
  inputData / outputData: array → Tautan dataset
  security: { [key: string]: string[] } → Dependensi keamanan
  aplikasi: [{ id, name }] → Layanan yang didukung
```

**Workflow:**
- Operator OPD (unit operasional) → Verifikasi Diskominfo (**validator_aplikasi**) → Validasi → Approved

**Fitur Khusus:**
- Aplikasi wajib selaras probis tervalidasi (minimum 1)
- Verifikator khusus role `validator_aplikasi`
- 32 kolom template (import/export)
- AI suggestion: auto-fill fungsi, RAA, basis, linkage probis/layanan/data terbaik
- Form detail + kolom ringkas di tabel

### 5. Infrastruktur (`infrastruktur`)

**Definisi:** Komponen teknologi yang mendukung operasi aplikasi dan layanan (hardware, cloud, jaringan, server, keamanan, storage, periferal, platform, JIP, SPLP).

**Master Reference:** RAI (Rencana Arsitektur Infrastruktur) — 2 level + 10 jenis komponen

**10 Jenis Komponen:**
1. **Fasilitas Komputasi** (data center, server room)
2. **Komputasi Awan** (cloud provider, instance type)
3. **Perangkat Keras Server** (processor, memory, storage)
4. **Jaringan** (firewall, router, switch, link)
5. **Perangkat Keamanan** (DLP, IDS/IPS, WAF)
6. **Media Penyimpanan** (SAN, NAS, backup)
7. **Periferal** (printer, scanner, terminal)
8. **Perangkat Lunak Platform** (OS, middleware, database)
9. **Jaringan Intra Pemerintah (JIP)** (connectivity tier pemerintah)
10. **Sistem Penghubung Layanan Pemerintah (SPLP)** (integration hub)

**Data Model:**
```
infrastructures
  id: uuid
  code: GSK-INF [RAI code].[urutan]
  name: Nama komponen
  jenis: "fasilitas" | "cloud" | "server" | ... | "splp"
  opd_id: uuid → Instansi pemilik/pengelola
  period_id: uuid → Periode aktif
  attributes: { [key: string]: string } → Kolom khusus per jenis (JSON)
  relasi: [{ id, name, jenis }] → Komponen downstream (satu komponen → banyak komponen)
  terhubung: [{ id, name, jenis }] → Komponen upstream
  aplikasi: [{ id, name }] → Aplikasi yang bergantung
  probis: [{ id, name }] → Proses bisnis terkait
  status: draft | submitted | verified | approved | rejected | archived
  security: { [key: string]: string[] } → Dependensi keamanan
```

**Workflow:**
- Operator OPD → Verifikasi Diskominfo (**validator_infrastruktur**) → Validasi → Approved

**Fitur Khusus:**
- 10 jenis, setiap jenis punya kolom khusus (attributes JSON)
- Relasi antar-komponen (server → platform → fasilitas)
- Dashboard `/infrastruktur` menampilkan topology, utilization per jenis
- Import/export per jenis atau bundel (10 sheet workbook)

### 6. Keamanan (`keamanan`)

**Definisi:** Kegiatan teknis dan prosedural untuk melindungi data, aplikasi, dan infrastruktur SPBE.

**Master Reference:** 7 Kategori Kegiatan Keamanan (tidak berversi, nama tetap)

**7 Kategori:**
1. **Standar Teknis & Prosedur** (policy, guideline)
2. **Penerapan Edukasi** (awareness training)
3. **Identifikasi Kerentanan** (scanning, audit)
4. **Peningkatan Kapabilitas** (remediation, hardening)
5. **Penanganan Insiden** (incident response, forensics)
6. **Audit & Compliance** (internal/external audit)
7. **Kelaikan** (certification, maturity assessment)

**Data Model:**
```
security_activities
  id: uuid
  code: GSK-KAM [STD|EDU|KRT|PNK|INS|AUD|KLK].[urutan]
  name: Nama kegiatan
  jenis: enum (7 kategori)
  opd_id: uuid → Instansi pelaksana
  period_id: uuid → Periode aktif
  tanggal: date | null → Tanggal kegiatan / mulai penerapan
  attributes: { [key: string]: string } → Kolom khusus per jenis (JSON)
  status: draft | submitted | verified | approved | rejected | archived
```

**Workflow:**
- Operator OPD → Verifikasi Diskominfo (**validator_keamanan**) → Validasi → Approved

**Dashboard Keamanan (`/keamanan`):**
- **Login wajib** (redirect ke `/login?callbackUrl=/keamanan`)
- **Hanya untuk** `can.viewKeamanan` (Diskominfo, pimpinan)
- **Isi:** Siklus 7 kegiatan per tahun, standar berlaku, cakupan dependensi (% data/aplikasi/infrastruktur tervalidasi yang mencantumkan kegiatan)
- **Restricted:** Dashboard tidak tampil di portal publik (hanya agregat internal)

**Tautan Dependensi Keamanan:**
- Form Data, Aplikasi, Infrastruktur dapat menautkan kegiatan keamanan tervalidasi
- Kolom `security` menyimpan kode kegiatan (array string)
- Import mencocokkan kode, fallback ke nama; isian teks lama tetap literal

---

## Portal Publik (Read-Only Dashboard)

**Routes:** `/`, `/(public)/proses-bisnis`, `/layanan`, `/data`, `/aplikasi`, `/infrastruktur`, `/keamanan`, `/integrasi`, `/katalog`, `/peta-rencana`

**Data Source:** Tabel domain dengan filter `status = 'approved'` (tervalidasi)

**Fitur:**
- Dashboard statistik per domain (5 widget statistik, grafik komposisi)
- Filter interaktif (OPD, RAB/RAL/RAD/RAA/RAI, sifat, basis, jenis, etc)
- Detail view: modal/dialog menampilkan rincian entri (tautannya, historis, metadata)
- Export: CSV, XLSX download per domain
- Responsive mobile-first design (Tailwind CSS)
- Animasi & micro-interaction (GSAP, AOS, anime.js, Swiper)

**Halaman Spesial:**
- `/integrasi` — placeholder, belum ada isi fungsional
- `/katalog` — placeholder, menampilkan contoh atau redirect
- `/peta-rencana` — Roadmap publik, status pelaksanaan kegiatan
- `/keamanan` — Internal Diskominfo (login wajib + permission check)

---

## CMS (Authenticated Content Management)

**Route:** `/cms`

**Access:** Requires authentication + role with appropriate permissions

**Menu:**
1. **Proses Bisnis** → List, detail, form, verifikasi/validasi queue, impor/ekspor
2. **Layanan** → List, detail, form, verifikasi/validasi queue, impor/ekspor
3. **Data & Informasi** → List, detail, form, verifikasi/validasi queue, impor/ekspor
4. **Aplikasi** → List, detail, form, verifikasi/validasi queue, impor/ekspor
5. **Infrastruktur** → List, detail, form, verifikasi/validasi queue, impor/ekspor
6. **Keamanan** → List, detail, form, verifikasi/validasi queue, impor/ekspor
7. **Peta Rencana** — sedang dikembangkan
8. **Gap Analysis** — sedang dikembangkan
9. **Pengaturan**
   - Periode Arsitektur (create, set active, manage RAB/RAL/RAD/RAA/RAI version per period)
   - Referensi RAB/RAL/RAD/RAA/RAI (draft → publish workflow, version history)
   - Pengguna & Hak Akses (Superadmin hanya)
   - Custom Roles (Superadmin hanya)
10. **Impor** — Wizard untuk upload XLSX/ZIP paket arsitektur

---

## Workflow & Status Alur

**Standard Workflow (5 domain: Probis, Layanan, Data, Aplikasi, Infrastruktur):**

```
[Draf]
  ↓ (Operator OPD submit)
[Diajukan] → Verifikasi queue (Bagian Organisasi untuk Probis/Layanan; Diskominfo verifikator untuk Data/Aplikasi/Infrastruktur)
  ↓ (Verifikator tolak) → [Dikembalikan] → Operator edit & submit ulang
  ↓ (Verifikator setujui)
[Terverifikasi] → Validasi queue (Diskominfo)
  ↓ (Validator tolak) → [Dikembalikan] → Operator edit & submit ulang
  ↓ (Validator setujui)
[Tervalidasi (Approved)] → Tampil di portal `/[domain]`
  ↓ (Withdraw by Superadmin/Validator)
[Draf] → Edit & resubmit
```

**Status Enum:**
- `draft` — Belum diajukan
- `submitted` — Diajukan, menunggu verifikasi
- `verified` — Terverifikasi, menunggu validasi final
- `approved` — Tervalidasi, tampil di portal
- `rejected` — Dikembalikan (dengan catatan, bisa di setiap tahap)
- `archived` — Tersimpan (tidak aktif)

**Keamanan Workflow:**
- Hanya status `draft` atau `rejected` dapat diedit; `submitted`, `verified`, `approved` read-only (kecuali Superadmin)
- Withdraw hanya Superadmin atau validator akhir
- Tidak ada bypass: satu tahap harus complete sebelum ke tahap berikutnya
- Riwayat tercatat di tabel `validation_history` (actor, waktu, keputusan, catatan)

---

## Peran & Hak Akses (Roles & Permissions)

**9 Peran Bawaan:**

| Peran | Deskripsi | Akses Utama |
|------|-----------|-----------|
| `operator_opd` | Staf OPD pengisi data | Create, edit draf/dikembalikan, submit, impor, ekspor |
| `organisasi` | Bagian Organisasi (Setda) | Verifikasi Probis & Layanan, readAll OPD, ekspor |
| `validator_data` | Diskominfo verifikator Data | Verifikasi Data, readAll OPD, referensi RAD, view gap, view keamanan, ekspor |
| `validator_aplikasi` | Diskominfo verifikator Aplikasi | Verifikasi Aplikasi, readAll OPD, referensi RAA, view gap, view keamanan, ekspor |
| `validator_infrastruktur` | Diskominfo verifikator Infrastruktur | Verifikasi Infrastruktur, readAll OPD, referensi RAI, view gap, view keamanan, ekspor |
| `validator_keamanan` | Diskominfo verifikator Keamanan | Verifikasi Keamanan, readAll OPD, view gap, view keamanan, ekspor |
| `operator_diskominfo` | Operator Diskominfo (non-verifikator) | readAll OPD, manage gap & peta rencana, view gap, view keamanan, ekspor |
| `admin` | Administrator | Semua operasi kecuali manage users & verifikasi tunggal |
| `pimpinan` | Pimpinan/Direktur | readAll OPD, view gap, view keamanan (laporan saja) |
| `superadmin` | Super Administrator | **Semua permission** |

**24 Permission Catalog:**
- `create`, `edit`, `editAny`, `import`, `export`
- `verify.probis`, `verify.layanan`, `verify.data`, `verify.aplikasi`, `verify.infrastruktur`, `verify.keamanan`
- `validate`
- `ref.rab`, `ref.ral`, `ref.rad`, `ref.raa`, `ref.rai`
- `rencana`, `view.gap`, `view.keamanan`
- `periods`, `users`

**Custom Roles:**
- Superadmin dapat define peran kustom + grant individual permissions
- Stored di `tabel users_access` (custom grants)
- Default grants di `lib/permissions.ts` untuk built-in roles

**OPD Scoping:**
- User tanpa `readAll` permission → hanya lihat OPD sendiri (dari `users.opd_id`)
- User dengan `readAll` → lihat semua OPD
- Query-level filtering: `WHERE opd_id = actor.opdId OR can.readAll(actor)`

---

## Peta Rencana & Gap Analysis (Sedang Dikembangkan)

**Status:** Implementasi file/route ada; fungsionalitas sedang dikembangkan.

### Peta Rencana (`/peta-rencana`, `/cms/peta-rencana`)

**Definisi:** Kegiatan target arsitektur per tahun untuk mewujudkan situasi sasaran (target architecture).

**Data Model (inferred):**
```
roadmap_items
  id: uuid
  code: GSK-PRN [muatan].[urutan]
  name: Nama kegiatan
  opd_id: uuid
  period_id: uuid
  year: int
  muatan: "probis" | "layanan" | "data" | "aplikasi" | "infrastruktur" | "keamanan"
  status: "direncanakan" | "berjalan" | "terlaksana" | "ditunda" | "batal"
  tautan: [{ domain, code, name }] → Entri arsitektur yang ditunjuk kegiatan
  target: int | null
  realisasi: string | null
  evaluasi: string | null
```

**Workflow:** ⚠️ **Belum diverifikasi** — Tidak ada workflow approval (tayang langsung ke portal?) atau masih dalam desain.

### Gap Analysis (`/gap-analysis`, `/cms/gap-analysis`)

**Definisi:** Temuan perbedaan antara situasi as-is dan target architecture, beserta prioritas remediation.

**Data Model (inferred):**
```
gap_analyses
  id: uuid
  code: GSK-GAP [muatan].[urutan]
  period_id: uuid
  domain: "probis" | "layanan" | ... | "keamanan"
  rule: string | null → Gap rule identifier (auto-generated atau manual)
  subjectCode: string | null → Kode entri arsitektur
  asIs: string → Situasi current state
  target: string → Situasi target
  rekomendasi: string
  priority: "tinggi" | "sedang" | "rendah"
  status: "terbuka" | "diusulkan" | "ditindaklanjuti" | "diabaikan"
  roadmapId: uuid | null → Link ke roadmap item
```

**Generasi:** ⚠️ **Belum diverifikasi** — Rule engine dapat auto-generate gap berdasarkan data approved? Atau entry manual?

---

## Catatan Penting

1. **Semua domain hanya menampilkan data `status = 'approved'`** di portal publik; CMS menampilkan semua status per OPD/permission.
2. **Verifikasi & Validasi adalah tahap terpisah:** Verifikator (Bagian Organisasi atau Diskominfo spesifik) → Validator akhir (Diskominfo) → Approved.
3. **Riwayat tercatat:** Setiap perubahan status, catatan, actor, waktu disimpan di `validation_history`.
4. **Keamanan linked tapi tidak enforced di DB:** Kolom `security` menyimpan kode (array string), bukan FK. Jika kegiatan direname/deleted, link tidak otomatis updated (design consideration).
5. **Peta Rencana & Gap Analysis:** Status implementasi sedang dikembangkan; detail workflow belum final.
6. **Template referensi berversi:** RAB/RAL/RAD/RAA/RAI dapat diupdate (draft → publish); saat periode berubah, mapping otomatis ke versi baru periode.

---

## Referensi Lanjut

- **Design System & UI:** `docs/design-system.md` (token, palet warna, animasi, komponen)
- **Audit Arsitektur Lengkap:** `docs/AUDIT_ARSITEKTUR_SPBE.md` (30+ section, inventory lengkap)
- **Keamanan & Testing:** `docs/security-testing.md`, `docs/laporan-keamanan.md`
- **Panduan Input & Integrasi:** `docs/PANDUAN_RINGKASAN_INPUT_DAN_INTEGRASI_SPBE.md`
