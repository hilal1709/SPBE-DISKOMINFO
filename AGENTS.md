<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Design system (wajib)

Semua UI mengikuti `docs/design-system.md` (versi interaktif: `/design-system`). Ringkasnya:

- Komponen: **shadcn/ui** di `components/ui` + pola aplikasi di `components/blocks`. Tambah dengan `pnpm dlx shadcn@latest add <nama>`.
- Animasi & micro-interaction: **GSAP** lewat `@/components/motion/gsap` (`useGSAP`, `MOTION_OK`). Hormati `prefers-reduced-motion`. Pelengkap: **AOS** (`data-aos="fade-blur"`, reveal deklaratif), **anime.js** lewat `@/components/motion/anime` (SVG & teks, `WordStagger`), **Swiper** (`StatRow` untuk deretan `StatCard`). Referensi pola dari **21st.dev**.
- Ikon: **Hugeicons** lewat `<Icon icon={...}/>` (`@/components/icon`). Jangan overuse: hanya untuk navigasi, aksi, dan input. Jangan pakai lucide-react.
- Ilustrasi: **Lottie** lewat `<Illustration/>` / `<EmptyState/>`. Untuk keadaan kosong, sukses, error, 404, dan sambutan pakai ilustrasi, bukan ikon besar. Ilustrasi baru dibuat di `scripts/lottie/build.mjs`, lalu jalankan `pnpm illustrations`.
- Grafik: **Chart.js** lewat `@/components/charts` (`BarChart`, `DoughnutChart`, `Sparkline`), warna seri pakai token (`"--brand-teal"`).
- Loading: `loading.tsx` per segmen, `Button loading`, `<Loader/>`, `<Skeleton/>`.
- Warna: palet Diskominfo (`#BBDEF0 #00A6A6 #EFCA08 #F49F0A #F08700 #2D2D2F`) hanya lewat token di `app/globals.css` (`bg-brand-*`, `bg-primary`, â€¦). Jangan menulis hex di komponen.
- Modal (`DetailDialog`), toast (`toast`, `toast.promise`, aksi Urungkan), dan banner (`<Banner/>`) memakai gaya design system. Jangan membuat varian sendiri.
- Logo: `<Logo/>` / `<LogoMark/>` dari `@/components/brand/logo`.
- Tulis seringkas mungkin: jangan mengulang judul header, periode, atau deskripsi yang sudah tersirat.
## Konteks proyek SPBE-DISKOMINFO

- Proyek ini adalah portal publik dan CMS untuk arsitektur SPBE Kabupaten Gresik. Enam domainnya: Proses Bisnis, Layanan, Data & Informasi, Aplikasi, Infrastruktur, dan Keamanan. Peta Rencana serta Gap Analysis adalah modul perencanaan terpisah; verifikasi status implementasinya dari source terkini.
- Stack yang terverifikasi dari konfigurasi proyek: Next.js 16.4.6 App Router, React 19.2.8, TypeScript 5, NextAuth 5 beta, Zod 4, PostgreSQL melalui `pg`, Tailwind CSS 4, dan komponen shadcn/ui. Supabase digunakan sebagai hosting PostgreSQL menurut dokumentasi proyek; jangan menganggap Supabase Auth atau SDK menjadi jalur aplikasi tanpa bukti source.
- Hubungan domain merupakan bagian arsitektur: Proses Bisnis menjadi acuan utama; Layanan, Data, Aplikasi, dan Infrastruktur menghubungkan kebutuhan serta dukungan ke proses bisnis dan/atau satu sama lain. Data, Aplikasi, dan Infrastruktur juga mencatat dependensi kegiatan Keamanan. Pertahankan relasi, periode, dan aturan validasi domain yang ada.
- Pola umum: Routes/App Router menyajikan halaman dan endpoint; Server Actions menjadi pintu mutasi, memuat actor, memeriksa izin/cakupan OPD, memvalidasi input; schema Zod mendefinisikan validasi; repository menangani query/transaksi; Components menyajikan UI; PostgreSQL menjadi penyimpanan. Ikuti pola aktual modul terkait dan panduan Next.js lokal sebelum perubahan kode.
- Gunakan query PostgreSQL berparameter (`$1`, `$2`, …), transaksi repository yang sudah ada, dan pemeriksaan permission/RBAC serta cakupan OPD pada jalur server. Jangan mengasumsikan RLS atau keadaan role/policy Supabase terkini hanya dari dokumen lama. Jangan membaca atau menampilkan isi `.env` maupun secret.
- Dokumentasi dan komunikasi proyek ditulis dalam Bahasa Indonesia, kecuali nama API, kode, atau istilah teknis yang lebih tepat dipertahankan.
- Lakukan validasi yang sesuai cakupan perubahan dan laporkan yang dijalankan. Jangan menjalankan migrasi, seed, atau operasi tulis database tanpa instruksi/otorisasi eksplisit.
- Git: jangan push, merge ke `main`, mengubah remote, mengganti branch, atau membuat commit tanpa izin eksplisit. Pertahankan perubahan lokal yang sudah ada.

## Referensi kerja

Untuk pekerjaan besar atau saat konteks produk/arsitektur dibutuhkan, baca ketiga sumber steering Kiro berikut; jangan menyalin seluruh isinya ke instruksi ini:

- `.kiro/steering/product.md` — tujuan, domain SPBE, workflow, dan akses.
- `.kiro/steering/structure.md` — struktur repo dan batas tanggung jawab layer.
- `.kiro/steering/tech.md` — stack dan pola implementasi; utamakan source/config saat ini jika ada perbedaan versi.

## Penggunaan skill otomatis

Pada setiap tugas di proyek ini, pilih dan gunakan semua skill yang relevan tanpa menunggu pengguna menyebut namanya. Baca `SKILL.md` masing-masing sebelum menerapkannya. Gabungkan beberapa skill bila tugas mencakup lebih dari satu bidang.

Jika pengguna mengetik `/graphify`, baca dan ikuti instruksi Graphify sebelum melakukan hal lain.

- `~/.codex/skills/graphify/SKILL.md` — telusuri arsitektur, alur kode, relasi antarfile, dan dampak perubahan. Jika `graphify-out/` tersedia, mulai dari graf yang ada lalu verifikasi temuan terhadap kode terkini.
- `~/.agents/skills/impeccable/SKILL.md` — gunakan saat merancang, mengubah, atau meninjau UI/UX portal dan CMS. Periksa aksesibilitas, tampilan responsif, dan konsistensi dengan `docs/design-system.md`.
- `~/.codex/skills/ponytail/SKILL.md` — gunakan pada setiap tugas pemrograman, termasuk perbaikan bug, refaktor, dan peninjauan kode. Pilih perubahan paling sederhana yang memenuhi kebutuhan dan pertahankan validasi, keamanan, serta pengujian yang relevan.
- `.agents/skills/spbe-development/SKILL.md` — pengembangan fitur dan pola domain SPBE.
- `.agents/skills/supabase-workflow/SKILL.md` — PostgreSQL, query, transaksi, migrasi, dan pemeriksaan Supabase. Isinya memuat snapshot bertanggal; verifikasi fakta dinamis sebelum dipakai.

