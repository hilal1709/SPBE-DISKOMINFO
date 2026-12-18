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

Aturan di `lib/gap/detect.ts` dan `lib/gap/rules.ts` memeriksa entri tervalidasi (`approved`) pada periode yang dipindai. Setiap probis AS-IS, Upgrade, dan Baru diperiksa dengan matriks yang sama seperti dashboard (`lib/gap/chain.ts`). Setiap domain yang belum terhubung menghasilkan satu temuan per probis. Temuan khusus objek lain seperti layanan dan aplikasi tetap diperiksa secara terpisah.

Jika **tiga atau lebih dari lima domain belum terpenuhi**, prioritas probis dan seluruh temuan kelengkapannya menjadi **Tinggi** untuk semua status probis. Jika hanya satu atau dua domain belum terpenuhi, setiap temuan mengikuti tabel di bawah dan prioritas probis mengikuti temuan tertinggi. Probis lengkap tidak memiliki prioritas kelengkapan. Pemindaian ulang memperbarui prioritas temuan otomatis probis yang masih terbuka.

| Aturan | Indikator/kondisi | Prioritas dasar |
|---|---|---|
| `probis_tanpa_layanan` | Tidak ada layanan tertaut | AS-IS tinggi, lainnya rendah |
| `probis_tanpa_data` | Tidak ada data yang terhubung langsung atau melalui layanan | AS-IS sedang, lainnya rendah |
| `probis_tanpa_aplikasi` | Tidak ada aplikasi yang terhubung langsung atau melalui layanan atau data | AS-IS dan Baru tinggi, Upgrade sedang |
| `probis_tanpa_infra` | Tidak ada infrastruktur yang terhubung langsung atau melalui aplikasi | sedang |
| `probis_tanpa_keamanan` | Tidak ada kegiatan keamanan yang terhubung melalui data, aplikasi, atau infrastruktur | AS-IS tinggi, lainnya sedang |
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

Dialog detail Gap Analysis dan pratinjau impor menyertakan dasar penentuan prioritas.

## E. Temuan manual dan impor Gap Analysis ke Peta Rencana

1. Pilih periode, OPD, status proses bisnis, dan prioritas sesuai kebutuhan. Filter **Tinggi** menampilkan proses bisnis dan temuan dengan prioritas tinggi. Filter status hanya mencakup temuan yang objeknya proses bisnis.
2. Gunakan **Tambah temuan manual** untuk mencatat kondisi saat ini, target, dan rekomendasi beserta domain dan prioritasnya. Pilih OPD yang berlaku jika temuan akan diimpor. Pemindaian ulang hanya memperbarui temuan otomatis.
3. Centang baris lalu pilih **Impor pilihan**, atau gunakan **Impor semua** untuk seluruh temuan yang memenuhi syarat sesuai filter dan pencarian di semua halaman tabel.
4. Periksa pratinjau. Jika ada sasaran yang kosong, pilih satu sasaran strategis untuk melengkapinya. Sasaran yang sudah terisi tetap dipakai. Temuan **Data contoh** tetap menghasilkan kegiatan berpenanda contoh dan dapat tampil di Peta Rencana publik.
5. Setelah **Konfirmasi impor**, server memeriksa kembali izin, cakupan OPD, periode, dan ID yang ditinjau. Hanya temuan terbuka dengan OPD aktif, domain dikenal, rekomendasi maksimal 250 karakter, target maksimal 500 karakter, dan belum terhubung ke kegiatan yang dapat diimpor. Temuan yang tidak lagi memenuhi syarat dilewati.
6. Kegiatan menyimpan `source='gap'`, `source_ref` kode temuan, OPD, muatan, sasaran, tahun awal periode, target, tautan subjek jika ada, dan prioritas awal pada catatan evaluasi. Sumber yang sudah ada pada periode tersebut tidak dibuat ulang. Temuan yang terhubung menjadi **Diusulkan**.
7. Kegiatan dapat diubah atau dijadwalkan ulang lewat formulir Peta Rencana. Riwayat perubahan tersimpan pada `validation_history`. Penolakan mencatat alasan, menandai temuan diabaikan, dan membatalkan kegiatan terkait tanpa menghapusnya.

## Status validasi (4 Desember 2026)

- `pnpm.cmd exec tsc --noEmit`: lulus.
- ESLint untuk seluruh file kode yang berubah: lulus. Pemanggilan full `pnpm.cmd lint` berjalan lebih dari empat menit tanpa output atau diagnostik, lalu dihentikan; lint terarah di atas selesai dengan exit code 0.
- `pnpm.cmd build`: lulus; Turbopack compile, TypeScript build check, dan 80 halaman statis selesai. Build memakai fallback data contoh karena sertifikat database `DATABASE_CA` tidak tersedia. Tidak ada secret yang dibaca.
- Playwright production (`localhost:3001`): `/peta-rencana` dan `/integrasi` merender dengan HTTP 200 dan tanpa error JavaScript aplikasi; pada kunjungan peta rencana tidak ada peringatan Lottie. Rute Integrasi Domain menampilkan status “Data belum tersedia” karena database tidak tersedia, sehingga visualisasi berbasis record tidak dapat diperiksa pada run production. Snapshot dev sebelumnya menunjukkan halaman dan visualisasi, tetapi data fallback/dev server sedang berubah saat build berjalan.
- Network Playwright mencatat `GET /api/auth/session` sebagai 500. Log server menunjukkan Auth.js menolak host lokal `localhost:3001` sebagai `UntrustedHost`; sesi CMS tidak tersedia dan alur preview/konfirmasi import, histori, validasi tindakan, serta permission tidak dapat diklik atau diuji end-to-end.
- Tidak ada operasi database, migrasi, import, atau seed yang dijalankan.
