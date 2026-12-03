# Integrasi Kiro ke Codex

## Tujuan dan batas

Integrasi ini memindahkan instruksi kerja dan dua skill proyek dari Kiro agar dapat ditemukan sebagai skill lokal Codex. Ini hanya perubahan konfigurasi agent dan dokumentasi; source aplikasi, konfigurasi MCP, branch, dan database tidak diubah.

## Struktur sebelum dan sesudah

Sebelum integrasi:

```text
AGENTS.md                         # aturan proyek + design system
.kiro/steering/                   # product.md, structure.md, tech.md, README.md
.kiro/skills/spbe-development/    # SKILL.md
.kiro/skills/supabase-workflow/   # SKILL.md
.codex/hooks.json                # konfigurasi hook yang sudah ada
```

Sesudah integrasi:

```text
AGENTS.md                         # aturan yang ada dipertahankan + konteks Codex/SPBE
.agents/skills/spbe-development/SKILL.md
.agents/skills/supabase-workflow/SKILL.md
docs/CODEX-KIRO-INTEGRATION.md
.kiro/                            # sumber asli tetap utuh
.codex/hooks.json                # dipertahankan tanpa perubahan
```

Audit menemukan hanya `SKILL.md` pada masing-masing direktori skill; tidak ada `references/`, `scripts/`, atau `assets/` pendukung yang perlu disalin. `.kiro/agents/` dan `.agents/` tidak tersedia sebelum pekerjaan ini. Root `AGENTS.md` sudah ada dan memuat instruksi design system; bagian itu dipertahankan.

## File dibuat dan diubah

- **Diubah:** `AGENTS.md` — penambahan ringkas konteks proyek, arsitektur, keamanan/database, dokumentasi, validasi, aturan Git, dan rujukan steering serta skill.
- **Dibuat:** `.agents/skills/spbe-development/SKILL.md` — salinan penuh skill sumber dengan frontmatter `name`/`description` Codex; kalimat tujuan yang menyebut Kiro disesuaikan untuk Codex.
- **Dibuat:** `.agents/skills/supabase-workflow/SKILL.md` — salinan penuh dengan frontmatter Codex dan catatan bahwa angka/status database adalah snapshot bertanggal.
- **Dibuat:** `docs/CODEX-KIRO-INTEGRATION.md` — dokumen ini.

Tidak ada berkas pendukung, script, referensi, maupun aset skill di sumber untuk disalin. Tidak ada definisi Kiro agent untuk diadaptasi; karenanya `.codex/agents/` tidak dibuat. `.codex/hooks.json` merupakan konfigurasi hook yang sudah ada dan tidak termasuk definisi custom agent, sehingga dibiarkan tanpa perubahan.

## Hubungan AGENTS dan Kiro Steering

`AGENTS.md` adalah instruksi utama Codex di root. Isinya memberikan konteks yang perlu selalu diketahui dan mengarahkan Codex membaca dokumen asli berikut sebelum pekerjaan besar atau saat membutuhkan konteks arsitektur:

- `.kiro/steering/product.md`
- `.kiro/steering/structure.md`
- `.kiro/steering/tech.md`

Dokumen steering tidak dipindah atau dihapus. AGENTS hanya merangkum prinsip inti agar tidak menduplikasi steering yang panjang. Jika detail atau versi stack berbeda, periksa source/config dan dokumentasi audit terbaru; anggap catatan status database sebagai snapshot, bukan jaminan kondisi live.

## Cara Codex menemukan dan memakai skills

Codex dapat menemukan skill proyek melalui `.agents/skills/<nama-skill>/SKILL.md`, sesuai dokumentasi instalasi Codex. Metadata YAML `name` dan `description` membantu Codex memilih skill yang sesuai. Skill ini dapat dipertimbangkan otomatis ketika tugasnya relevan; instruksi lengkap dimuat saat skill digunakan. Lihat [dokumentasi instalasi Codex](https://developers.openai.com/api/reference/cli) untuk lokasi skill proyek yang berlaku.

- `spbe-development`: gunakan untuk fitur, workflow, relasi domain, validasi, dan pola aplikasi SPBE.
- `supabase-workflow`: gunakan untuk query PostgreSQL, transaksi, schema, migration, atau inspeksi Supabase. Verifikasi angka dan keadaan live karena sumber menyimpan snapshot.

Untuk pemanggilan eksplisit di klien Codex yang mendukung pemanggilan skill, gunakan `$spbe-development` atau `$supabase-workflow`. Jika UI/versi yang digunakan tidak menyediakan sintaks itu, sebut nama skill dan minta Codex membaca path `SKILL.md` secara langsung.

## Audit instruksi dan informasi yang perlu dibaca hati-hati

- `AGENTS.md` sebelumnya sudah memuat aturan Next.js lokal dan design system Diskominfo. Keduanya dipertahankan; aturan baru tidak menggantikannya.
- Steering menjelaskan produk, struktur, dan stack, tetapi memiliki label tanggal serta detail struktur yang dapat berubah. Periksa repo aktif sebelum menerapkan contoh.
- Catatan database berisi angka berbeda: skill dan laporan live 3 Desember 2026 menyebut 49 tabel, sedangkan audit arsitektur statis bertanggal 30 Oktober 2026 mencatat 45 tabel berdasarkan cakupan inventaris source. Cakupan kedua audit berbeda; angka tersebut bukan dasar untuk mengubah database. Keadaan saat ini tidak diperiksa selama integrasi.
- Beberapa dokumen implementasi adalah rencana/progress historis dan `docs/implementation/GIT-WORKFLOW.md` memuat contoh push/merge. Batas Git di `AGENTS.md` berlaku untuk Codex dan mengesampingkan contoh lama tersebut.
- Skills Kiro tidak memiliki YAML frontmatter Codex. Frontmatter ditambahkan; isi teknis dipertahankan. Tidak ada tautan relatif ke berkas pendukung yang berubah.
- `docs/LIVE_SUPABASE_DATABASE_AUDIT.md` mencatat pemeriksaan live bertanggal, tetapi integrasi ini tidak mengulang koneksi atau query database.

## Custom agents

Tidak ada `.kiro/agents/` pada repo saat audit. Tidak ada definisi agent Kiro untuk dinilai kompatibilitasnya, sehingga tidak ada custom agent Codex yang dibuat atau diklaim berhasil diadaptasi.

## Verifikasi

Pemeriksaan yang dilakukan selama audit:

1. Membaca `AGENTS.md`, tiga steering, kedua skill, inventaris dokumen audit/implementasi, dan konfigurasi `.codex/hooks.json`.
2. Mencatat bahwa sumber masing-masing skill hanya berisi `SKILL.md`; frontmatter Codex ditambahkan pada hasil integrasi.
3. Tidak membuka `.env` atau menghubungi database. Contoh URL lokal berkredensial semu pada skill Supabase diganti dengan instruksi memakai secret manager.
4. Perubahan yang dibuat dibatasi ke `AGENTS.md`, `.agents/skills/`, dan dokumen integrasi. Pemeriksaan diff/status final belum dapat diulang karena shell workspace gagal membuat proses pada tahap penyiapan.
5. Parser skill/frontmatter belum dijalankan; validasi sintaks YAML akhir dan pengecekan otomatis seluruh tautan relatif masih perlu dikonfirmasi saat shell tersedia.

Agar daftar skill termuat di sesi Codex yang sudah aktif, buka sesi baru/restart Codex setelah perubahan ini. Sesi kerja ini tidak dapat me-restart host Codex sendiri; karena itu deteksi runtime setelah restart perlu dikonfirmasi di sesi berikutnya. Dokumentasi resmi menyebut path proyek `.agents/skills/*/SKILL.md` dan menyarankan sesi baru setelah instalasi.

## Keamanan dan batasan

- Tidak ada isi `.env` yang dibaca atau disalin. File hasil integrasi tidak dimaksudkan memuat credential, token, API key, atau data koneksi.
- Tidak ada query atau operasi tulis pada Supabase/PostgreSQL, migrasi, atau seed.
- Tidak ada source code aplikasi, konfigurasi MCP, atau konfigurasi hook yang diedit.
- Branch tidak diganti; tidak ada reset, commit, push, atau merge.
- Verifikasi runtime deteksi skills menunggu restart sesi Codex oleh pengguna/host.
