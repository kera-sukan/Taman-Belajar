# Tholabul Ilmi (Taman Belajar) — V2

Aplikasi web manajemen pembelajaran dan pemantauan santri berbasis **HTML, CSS, dan Vanilla JavaScript** dengan backend **Supabase**.

## Fitur Utama

### Beranda & Navigasi
- Dashboard ringkasan dengan hero profil, kartu statistik live dari Supabase, aksi cepat, pengumuman, progress belajar, aktivitas terbaru, dan galeri dokumentasi kegiatan.
- Navigasi bottom dock responsif (mobile & desktop) dengan tombol aksi cepat (`+`) dan bottom sheet menu sesuai peran pengguna.

### Manajemen Peran (`admin`, `guru`, `wali`)
- **Admin:** login menggunakan email & password; akses penuh termasuk Kelola Akun, Data Santri, Kelola Kelompok, Jadwal, Kalender Akademik, Kelola Konten (pengumuman & dokumentasi), Penilaian, Posisi Awal, Absensi, dan Laporan.
- **Guru:** login menggunakan username & PIN 6 digit; akses sesuai penugasan kelompok untuk Jadwal, Absensi, Penilaian, Posisi Awal, Kalender Akademik, Data Santri, dan Laporan.
- **Wali Santri:** login menggunakan username & PIN 6 digit; akses terhubung ke data santri miliknya, termasuk Laporan, Data Santri, dan Riwayat Absensi.

### Modul Pembelajaran & Administrasi
- **Data Santri:** daftar santri, profil detail, formulir tambah/ubah data, serta penautan akun Wali.
- **Kelola Kelompok:** manajemen kelompok belajar, anggota santri, dan penugasan guru (modular: `kelompok-core.js`, `kelompok-view.js`, `kelompok-actions.js`, `kelompok-guru.js`).
- **Jadwal & Kalender Akademik:** jadwal belajar, catatan libur, dan agenda akademik berdasarkan target peran.
- **Absensi:** absensi terjadwal dan absensi manual per kelompok, serta tampilan riwayat anak untuk Wali.
- **Posisi Awal Mengaji:** pengaturan posisi awal **Iqro**, **Tilawati**, dan **Al-Qur'an**.
- **Penilaian:** pencatatan penilaian **Iqro**, **Tilawati**, **Al-Qur'an**, dan **Membaca**.
- **Laporan:** rekapitulasi data santri, absensi, dan perkembangan belajar dengan dukungan ekspor PDF.
- **Kelola Konten:** pengelolaan pengumuman dan dokumentasi kegiatan.
- **Kelola Akun:** pembuatan akun Guru/Wali dan pengaturan ulang PIN.
- **Sistem Notifikasi UI (`TIUI`):** dialog alert, confirm, toast, dan loading kustom.

## Teknologi yang Digunakan
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (tanpa bundler/build tool)
- **Backend & Auth:** [Supabase](https://supabase.com) (`@supabase/supabase-js@2` via CDN)
- **Ikon:** [Lucide Icons](https://lucide.dev) (via CDN)
- **Tipografi:** Plus Jakarta Sans (Google Fonts)

## Struktur Folder

```text
Taman-Belajar/
├── index.html                        # Entry point aplikasi SPA
├── tes-koneksi.html                  # Halaman diagnostik koneksi Supabase
├── perbaikan-tholabul-ilmi-v2.sql    # Migrasi SQL fungsi helper & RLS Supabase
├── css/
│   ├── global.css                    # Reset dan styling dasar
│   ├── navigasi.css                  # Styling bottom dock & tombol (+)
│   ├── bottom-sheet.css              # Styling bottom sheet aksi cepat
│   ├── dashboard.css                 # Entry-point stylesheet dashboard V2
│   ├── data-santri.css               # Styling modul Data Santri
│   ├── kelompok.css                  # Styling modul Kelompok
│   ├── notifikasi.css                # Styling popup & toast TIUI
│   ├── tema-aplikasi.css             # Token desain & komponen visual V2
│   └── acuan.css                     # Penyelarasan visual beranda & menu
├── js/
│   ├── supabase.js                   # Inisialisasi client Supabase
│   ├── auth.js                       # Login/logout & restore sesi
│   ├── app.js                        # Controller utama & routing halaman
│   ├── navigasi.js                   # Bottom dock, bottom sheet & filter role
│   ├── dashboard.js                  # Beranda & widget statistik/konten
│   ├── notifikasi.js                 # Komponen UI alert, confirm, toast, loading
│   ├── data-santri*.js               # Daftar, profil, dan form santri
│   ├── kelompok-*.js                 # Modul kelompok (core, view, actions, guru)
│   ├── jadwal.js                     # Jadwal belajar & hari libur
│   ├── absensi.js                    # Absensi terjadwal & manual
│   ├── kalender-akademik.js          # Kalender & agenda akademik
│   ├── posisi-mengaji.js             # Posisi awal Iqro & Tilawati
│   ├── posisi-quran.js               # Posisi awal Al-Qur'an
│   ├── penilaian.js                  # Penilaian Iqro & Tilawati
│   ├── penilaian-quran.js            # Penilaian Al-Qur'an
│   ├── penilaian-membaca.js          # Penilaian Membaca
│   ├── laporan.js                    # Laporan & cetak/unduh PDF
│   ├── kelola-akun.js                # Manajemen akun Guru & Wali
│   ├── kelola-konten.js              # Pengumuman & dokumentasi kegiatan
│   ├── tes-notifikasi.js             # Halaman uji komponen notifikasi (Admin)
│   └── kelompok.js                   # File lama (tidak dimuat di index.html)
├── CATATAN-PENYELARASAN-DESAIN.md
├── PETUNJUK-PERBAIKAN.md
└── PETUNJUK-REDESAIN.md
```

## Menjalankan Secara Lokal

Karena aplikasi ini berupa situs statis tanpa proses build, cukup jalankan server HTTP lokal dari root repositori:

```bash
# Menggunakan Python 3
python3 -m http.server 8000
```

Kemudian buka `http://localhost:8000` di browser.

> **Catatan:** Jangan membuka `index.html` langsung lewat `file://` agar pemuatan skrip, sesi, dan permintaan ke Supabase berjalan normal.

## Konfigurasi Database (Supabase)

1. Koneksi proyek diatur melalui `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (publishable key) di `js/supabase.js`.
2. Untuk mengecek apakah pustaka Supabase dan `window.db` berhasil dimuat, buka `tes-koneksi.html`.
3. Jika perlu menerapkan perbaikan fungsi helper akses (`admin`, `guru`, `wali`) dan kebijakan RLS absensi/murid:
   - **Buat backup database Supabase terlebih dahulu.**
   - Buka **Supabase SQL Editor**.
   - Jalankan seluruh isi file `perbaikan-tholabul-ilmi-v2.sql` dalam satu eksekusi.
   - Lihat detail lengkap di `PETUNJUK-PERBAIKAN.md`.

## Catatan Penerapan & Cache

- `index.html` memakai query string versi (`?v=...`) pada tag `<link>` dan `<script>` untuk cache-busting. Setiap kali mengubah file CSS atau JS, naikkan angka versinya di `index.html`.
- Jika tampilan lama masih muncul setelah pembaruan, lakukan hard refresh (`Ctrl+Shift+R` / `Cmd+Shift+R`).

## Dokumentasi Terkait

- [PETUNJUK-PERBAIKAN.md](PETUNJUK-PERBAIKAN.md) — Ringkasan paket perbaikan inti dan prosedur SQL.
- [PETUNJUK-REDESAIN.md](PETUNJUK-REDESAIN.md) — Daftar perubahan desain antarmuka V2.
- [CATATAN-PENYELARASAN-DESAIN.md](CATATAN-PENYELARASAN-DESAIN.md) — Catatan penyelarasan token visual V2.
