# Audit dan Perbaikan Lanjutan Modul SPBE

**Tanggal:** 3 Desember 2026  
**Cakupan:** UX Peta Rencana, peta Integrasi Domain, Manajemen OPD, prioritas Gap Analysis, dan import massal Gap ke Peta Rencana.

## Kondisi awal dan batas audit

- Branch aktif `chore/upgrade-next-16.4.6`, HEAD `7001441`; `origin/chore/upgrade-next-16.4.6` menunjuk commit yang sama. `main` dan `origin/main` berada di `8ecf985`. Tag `baseline-before-implementation-2024-12-03` menunjuk `92e4b0d`. Riwayat dibaca tanpa checkout, reset, commit, atau perubahan remote.
- Working tree sejak awal berisi perubahan lokal dan file baru di alur integrasi domain, OPD, Gap Analysis, Peta Rencana, dokumentasi, konfigurasi, serta direktori pendukung. Semua perubahan tersebut dipertahankan; pekerjaan ini hanya menambah perbaikan terkait permintaan.
- Dibaca instruksi proyek, skills SPBE dan PostgreSQL, steering product/structure/tech, design system, dokumen modul OPD dan Gap Analysis, outline integrasi gap-ke-rencana, audit UX integrasi domain, migrasi skema terkait, serta source komponen, action, schema, dan repository aktual.
- Screenshot PNG referensi tidak ditemukan. Direktori `.playwright-mcp` berisi log console dan snapshot aksesibilitas terdahulu, bukan screenshot visual yang dapat dijadikan acuan.

## A. UX/UI Peta Rencana

Perbandingan `RencanaForm` saat ini dengan versi pada `baseline-before-implementation-2024-12-03` menunjukkan ilustrasi `roadmap` dan animasi sukses Lottie memang sudah dipakai sebelum perubahan terbaru dan masih tersedia. Aset [roadmap.json](../../components/illustrations/data/roadmap.json) tetap dipanggil melalui `<Illustration name="roadmap" />`; animasi sukses juga tetap pada dialog penyimpanan. Karena aset dan penggunaannya tidak hilang, tidak ada aset lama yang perlu disalin atau dibuat ulang.

Validasi dan pengisian form yang sudah ada dipertahankan. Referensi sumber gap pada kegiatan bersumber Gap Analysis sekarang hanya-baca agar perubahan judul, tahun, sasaran, muatan, target, OPD, tautan, dan evaluasi tidak memutus jejak sumber. Ilustrasi roadmap tetap dianimasikan tetapi hanya sekali jalan, mengikuti aksesibilitas Lottie; ilustrasi sukses tetap tidak berulang.

## B. Peta Keterhubungan Integrasi Domain

Visualisasi memakai warna token domain, node, garis relasi, label jumlah, fokus pilihan, dan alternatif grid untuk layar kecil. Interaksi zoom, reset, roda tetikus, dan geser yang ada di perubahan lokal dihapus sesuai kebutuhan tampilan statis. Tooltip SVG menjelaskan pasangan domain dan jumlah relasi; node memiliki label aksesibilitas yang menyertakan jumlah record. Komponen Peta Hubungan Infrastruktur tidak diubah.

## C. Manajemen OPD

- Edit nama dan keberlakuan per periode tetap memakai `opd_periods`; aksi edit sekarang menulis snapshot perubahan ke `validation_history`.
- Hapus OPD pada satu periode dilakukan sebagai penonaktifan (soft removal), dengan konfirmasi. Jumlah isian yang terdampak ditampilkan; isian, histori, dan periode lain tetap tersimpan.
- Merge tetap memindahkan referensi OPD untuk tabel domain dan perencanaan dalam periode yang dipilih pada satu transaksi; sumber ditandai tidak berlaku. Riwayat verifikasi record tidak dihapus.
- Histori create, edit/status, penghapusan-periode, dan merge dapat dicari/dilihat untuk periode yang dipilih. Perubahan mencatat actor, waktu, kode/nama, event, serta snapshot edit.
- Hak akses tetap di server melalui `periodAdmin()` dan pemeriksaan periode yang dapat ditulis.

Tidak ada hard delete identitas OPD: identitas dipakai lintas periode dan foreign key; menghapusnya dapat memutus histori. Periode ini menyediakan hapus aman berupa penonaktifan. Kode OPD tetap tidak dapat diedit karena menjadi pengenal relasi.

## D. Audit prioritas Gap Analysis

Implementasi sumber berada di `lib/gap/detect.ts` dan `lib/gap/rules.ts`. Prioritas **bukan skor berbobot**; setiap aturan memberi prioritas tetap atau memilih kategori berdasarkan kondisi SQL berikut. Sumber data adalah tabel domain per periode dengan status `approved`, serta tabel relasi/domain yang disebutkan.

| Aturan | Indikator/kondisi | Prioritas di source |
|---|---|---|
| `probis_tanpa_aplikasi` | Proses bisnis `new`/`upgrade` tanpa aplikasi approved tertaut | `new` tinggi; `upgrade` sedang |
| `probis_tanpa_layanan` | Proses bisnis `new`/`upgrade` tanpa layanan approved tertaut | rendah |
| `layanan_belum_digital` | `services.method` tatap muka atau hybrid | tatap muka tinggi; hybrid sedang |
| `layanan_tanpa_data` | Tidak ada dataset approved tertaut lewat `dataset_services` | rendah |
| `data_tidak_interoperabel` | `datasets.interoperable = false` | sedang |
| `layanan_tanpa_aplikasi` | Tidak ada aplikasi approved tertaut | metode elektronik tinggi; lainnya sedang |
| `data_tanpa_aplikasi` | Tidak ada aplikasi approved lewat `application_datasets` | rendah |
| `aplikasi_tanpa_infra` | Tidak ada infrastruktur approved tertaut dan tidak ada kecocokan nama cloud/server | sedang |
| `aplikasi_tanpa_keamanan` | Array `security.standar` dan/atau `security.audit` belum terisi | aplikasi dengan layanan tertaut tinggi; tanpa layanan sedang |
| `infra_tanpa_keamanan` | Tidak ada array dependensi keamanan yang terisi pada `infrastructures.security` | sedang |
| `standar_kedaluwarsa` | Aktivitas keamanan jenis standar approved dengan tanggal akhir sebelum hari ini | tinggi |

Perbaikan terbukti: `standar_kedaluwarsa` sebelumnya hanya memeriksa bentuk `YYYY-MM-DD` sebelum cast ke `date`; bentuk yang tampak benar tetapi tanggalnya mustahil (misalnya hari di luar bulan) dapat membuat seluruh pemindaian gagal saat cast. Cast sekarang dijalankan hanya setelah tahun, bulan, hari, dan tahun kabisat lolos pemeriksaan. Teks tanggal pada temuan disusun dari substring sehingga tidak melakukan cast terpisah.

Dialog detail Gap Analysis dan preview import sekarang menyertakan alasan kategori prioritas sesuai rule dan kondisi tersebut. Tidak ada bobot atau ambang baru yang diperkenalkan.

## E. Import massal Gap Analysis ke Peta Rencana

1. Pilih periode dan, bila perlu, filter OPD; halaman menampilkan jumlah rekomendasi yang memenuhi syarat.
2. Untuk import semua lintas OPD pada periode itu, pilih **Import semua**. Untuk import sesuai filter OPD, centang satu atau beberapa temuan berstatus terbuka pada tabel lalu pilih **Import pilihan**.
3. Dialog preview menampilkan jumlah, kode sumber, rekomendasi, OPD, domain/muatan, periode, prioritas, dan dasar prioritas. Pengguna harus menekan **Konfirmasi import**.
4. Server memeriksa permission, periode, status gap, syarat OPD/sasaran, dan sumber ganda lagi dalam transaksi. Setiap kegiatan membawa `source='gap'`, `source_ref` kode gap, muatan/domain, sasaran, tahun awal periode, OPD, tautan ke subjek, target, dan prioritas awal pada catatan evaluasi.
5. Gap yang berhasil menjadi `diusulkan`. Kegiatan dapat diubah/dijadwalkan ulang lewat formulir Peta Rencana. Pembuatan, pengubahan isian utama, pengalihan tahun, penolakan, dan penghapusan kegiatan dicatat pada `validation_history` dan histori tampil di form edit. Menolak usulan menyimpan alasan, menandai gap diabaikan, dan membatalkan kegiatan terkait tanpa menghapusnya.

Syarat preview: gap terbuka, bukan data contoh, OPD berlaku dan berkode, sasaran terisi, muatan dikenal, panjang rekomendasi/nama maksimal 250 karakter, target maksimal 500 karakter, dan belum terhubung ke roadmap. Batas ini mengikuti schema formulir Peta Rencana agar import tidak melewati validasi yang sama. Rekaman yang tidak memenuhi syarat dilewati. Item dengan `source_ref` yang sudah ada di periode yang sama dikenali sebagai duplikat dan tidak dibuat ulang.

Tidak ada import dijalankan selama implementasi ini. Aksi hanya berjalan setelah konfirmasi pada UI. Tidak ada migrasi, seed, atau operasi tulis database yang dijalankan.

## Status validasi (4 Desember 2026)

- `pnpm.cmd exec tsc --noEmit`: lulus.
- ESLint untuk seluruh file kode yang berubah: lulus. Pemanggilan full `pnpm.cmd lint` berjalan lebih dari empat menit tanpa output atau diagnostik, lalu dihentikan; lint terarah di atas selesai dengan exit code 0.
- `pnpm.cmd build`: lulus; Turbopack compile, TypeScript build check, dan 80 halaman statis selesai. Build memakai fallback data contoh karena sertifikat database `DATABASE_CA` tidak tersedia. Tidak ada secret yang dibaca.
- Playwright production (`localhost:3001`): `/peta-rencana` dan `/integrasi` merender dengan HTTP 200 dan tanpa error JavaScript aplikasi; pada kunjungan peta rencana tidak ada peringatan Lottie. Rute Integrasi Domain menampilkan status “Data belum tersedia” karena database tidak tersedia, sehingga visualisasi berbasis record tidak dapat diperiksa pada run production. Snapshot dev sebelumnya menunjukkan halaman dan visualisasi, tetapi data fallback/dev server sedang berubah saat build berjalan.
- Network Playwright mencatat `GET /api/auth/session` sebagai 500. Log server menunjukkan Auth.js menolak host lokal `localhost:3001` sebagai `UntrustedHost`; sesi CMS tidak tersedia dan alur preview/konfirmasi import, histori, validasi tindakan, serta permission tidak dapat diklik atau diuji end-to-end.
- Tidak ada operasi database, migrasi, import, atau seed yang dijalankan.
