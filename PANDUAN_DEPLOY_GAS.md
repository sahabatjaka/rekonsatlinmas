# Panduan Deploy Online via Google Apps Script (Google Sheets + Google Drive)

Paket Google Apps Script sudah disiapkan di folder `gas/`:
- `gas/Code.gs` — Backend Apps Script (Database 6 sheet otomatis, 29 Kecamatan, 274 Desa/Kelurahan, Autentikasi, LockService, Cache, & Upload PDF ke Google Drive)
- `gas/Index.html` — Aplikasi Web lengkap (Dashboard Umum tanpa login, Portal Kirim SK Final PDF, Panel Petugas Desk 1–4 & Registrasi, Panel Admin, & Cetak Kop Surat)

---

## Langkah Deploy Online (< 3 Menit)

### 1. Buat Google Sheets & Buka Editor Apps Script
1. Buka **Google Sheets** baru melalui alamat `https://sheets.new` (login dengan akun Google Bidang Linmas / PIC).
2. Beri nama spreadsheet, misalnya: **`SIREKON SATLINMAS 2026 - Satpol PP Kab. Tangerang`**.
3. Di menu atas Google Sheets, klik **Ekstensi (Extensions)** > **Apps Script**.

### 2. Tempel Kode `Code.gs` dan `Index.html`
1. Pada editor Apps Script, hapus seluruh isi file default `Code.gs`, lalu salin-tempel seluruh isi file **`gas/Code.gs`** ke dalamnya.
2. Klik ikon **`+` (Tambah file)** di sebelah kiri panel *Files* -> pilih **HTML**.
3. Beri nama file HTML persis **`Index`** (huruf kapital I, tanpa `.html` — editor otomatis menjadi `Index.html`).
4. Hapus seluruh isi default `Index.html`, lalu salin-tempel seluruh isi file **`gas/Index.html`**.
5. Klik ikon **Simpan (Save / Ctrl+S)**.

### 3. Inisialisasi Database & Google Drive (Jalankan Sekali)
1. Di toolbar atas editor Apps Script, pada dropdown pemilihan fungsi di samping tombol *Run*, pilih **`setupDatabase`**.
2. Klik **Jalankan (Run)**.
3. Saat diminta otorisasi Google (*Authorization Required*), klik **Review permissions** -> pilih akun Google Anda -> jika muncul peringatan *"Google hasn't verified this app"*, klik **Advanced** > **Go to ... (unsafe)** > **Allow** (izin akses Sheets & Drive milik Anda sendiri).
4. Setelah selesai, kembali ke tab Google Sheets Anda — otomatis sudah terbentuk 6 sheet (`Wilayah`, `Kecamatan`, `Desa_Kelurahan` berisi 274 baris, `Users`, `Settings`, `Log_Aktivitas`) serta folder **`SIREKON_SATLINMAS_2026`** di Google Drive Anda.

### 4. Publikasikan (Deploy) Menjadi Aplikasi Web Online
1. Di pojok kanan atas editor Apps Script, klik **Terapkan (Deploy)** > **Deployment baru (New deployment)**.
2. Klik ikon roda gigi di sebelah *Select type* -> pilih **Aplikasi web (Web app)**.
3. Isi konfigurasi:
   - **Deskripsi:** `SIREKON SATLINMAS 2026 v1`
   - **Jalankan sebagai (Execute as):** **`Saya (Me)`** *(Penting agar Dashboard Umum & Upload PDF Desa bisa berjalan tanpa login Google!)*
   - **Yang memiliki akses (Who has access):** **`Siapa saja (Anyone)`**
4. Klik **Terapkan (Deploy)** -> Salin **URL Aplikasi Web** (`https://script.google.com/macros/s/.../exec`).

---

## Akun Default Awal (Segera Ubah di Menu Panel Admin)
Login melalui tombol **Login Petugas / Admin** di pojok kanan atas aplikasi:
- **Admin:** username `admin` | password `SatpolPP2026!`
- **Meja Registrasi:** username `registrasi` | password `Linmas2026!`
- **Petugas Desk 1:** username `petugas1` | password `Desk1@2026`
- **Petugas Desk 2:** username `petugas2` | password `Desk2@2026`
- **Petugas Desk 3:** username `petugas3` | password `Desk3@2026`
- **Petugas Desk 4:** username `petugas4` | password `Desk4@2026`

Setelah login sebagai `admin`, masuk ke **Panel Admin > Pengaturan PIC & Tenggat** untuk mengisi **Nama & Nomor WA PIC Bidang Linmas**, **Batas Akhir Upload PDF Final**, dan **Nomor Surat Undangan**.
