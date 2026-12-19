# Hak akses CMS

Superadmin mengatur izin tiap peran di **Pengaturan → Hak Akses**. Pengguna yang mendapat izin **Kelola akun pengguna** dapat mengelola akun sesuai batas kewenangannya. Pengaturan peran dan izin tetap khusus Superadmin, termasuk jika seluruh izin disalin ke peran kustom.

## Cakupan modul

| Modul | Aturan |
| --- | --- |
| Beranda dan daftar enam domain | Tersedia bagi pengguna CMS sesuai cakupan OPD dan periode. |
| Enam domain arsitektur | Izin tambah, ubah, impor, ekspor, dan validasi akhir berlaku bersama. Verifikasi diatur per domain. Penyuntingan diagram mengikuti izin ubah Proses Bisnis. |
| Keamanan | Ekspor lintas OPD memerlukan izin ekspor enam domain, akses semua OPD, dan izin tambahan ekspor Keamanan. Dashboard portal tetap terbuka. |
| Referensi | RAB, RAL, RAD, RAA, dan RAI masing-masing memiliki izin kelola. |
| Gap Analysis | Lihat, kelola temuan, dan ekspor diatur terpisah. Memilih kelola atau ekspor ikut mengaktifkan lihat. Mencabut lihat juga mencabut keduanya. |
| Peta Rencana | Daftar kegiatan tetap bisa dibaca semua pengguna CMS. Kelola kegiatan, Indikator & Target, Muatan, impor, dan ekspor memiliki izin masing-masing. Ekspor kegiatan mengikuti cakupan OPD. Muatan berlaku lintas periode. |
| Perangkat Daerah | Izin ini mengatur master OPD, termasuk penggabungan. Tanpa izin periode, perubahan hanya tersedia saat periode sesi sama dengan periode aktif. |
| Periode Arsitektur | Pengelola dapat menambah dan berganti periode. Aktivasi dan penghapusan periode khusus Superadmin. |
| Pengajuan Akun | Izin tersendiri untuk meninjau, menyetujui, dan menolak pengajuan. Peninjau hanya dapat menetapkan peran dengan izin yang tidak melebihi izinnya sendiri; Superadmin tetap tidak dapat diberikan melalui pengajuan. |

Untuk mengusulkan kegiatan dari temuan, mengimpor temuan ke Peta Rencana, atau menolak usulan, aktifkan **Kelola temuan dan pindai gap** serta **Kelola kegiatan Peta Rencana**. Izin impor Excel Peta Rencana berlaku untuk unggahan berkas, termasuk pembaruan kegiatan.

## Izin yang telah tersimpan

Saat aplikasi membaca izin lama di `role_access.permissions`, aplikasi memetakan kewenangan yang sebelumnya tergabung tanpa mengubah baris database.

| Izin lama | Izin yang ikut berlaku |
| --- | --- |
| `periods` | `opd` |
| `rencana` | `rencana.indikator`, `rencana.muatan`, dan `import.rencana` |
| `rencana` bersama `view.gap` | `manage.gap` |
| `export` | `export.rencana` |
| `export` bersama `view.gap` | `export.gap` |

Saat Superadmin menyimpan atau menyalin peran, aplikasi menyertakan penanda internal `@v2`. Setelah itu, hanya izin yang dipilih yang berlaku. Penanda ini tidak muncul di daftar izin. Peran bawaan tanpa pengaturan tersimpan mengikuti `defaultGrants` di [lib/permissions.ts](../lib/permissions.ts).

Jalankan `node --import tsx --test scripts/security/module-permissions.test.mts` untuk menguji pemetaan, menu, dan kombinasi izin tanpa koneksi database.
