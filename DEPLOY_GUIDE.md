# 🚀 Panduan Deploy & Setup Cloud Firebase (Gratis Selamanya / Free Forever)

Sistem Presensi Digital **SiHadir XI TKJ 1** dirancang khusus untuk berjalan **100% gratis selamanya** menggunakan kombinasi **Vercel** (untuk Web Hosting) dan **Google Firebase** (untuk Real-Time Cloud Database).

---

## 🌟 BAGIAN 1: Deploy Web ke Vercel (Gratis Selamanya)

Vercel memberikan hosting frontend gratis selamanya dengan HTTPS otomatis dan kecepatan super tinggi.

### Cara 1: Deploy via GitHub (Sangat Direkomendasikan & Otomatis)
1. **Upload folder proyek ini ke GitHub:**
   - Buat repositori baru di [github.com](https://github.com) (misal: `absen-xi-tkj-1`).
   - Push / upload seluruh file proyek ke repositori tersebut.
2. **Hubungkan ke Vercel:**
   - Buka [vercel.com](https://vercel.com) dan login dengan akun GitHub Anda.
   - Klik **"Add New..."** -> Pilih **"Project"**.
   - Pilih repositori `absen-xi-tkj-1` yang tadi dibuat.
   - Klik **"Deploy"**.
3. Selesai! Dalam 15 detik, aplikasi Anda sudah live dengan link resmi (contoh: `https://absen-xi-tkj1.vercel.app`).

### Cara 2: Deploy Cepat via Vercel CLI (Tanpa Buka Browser)
Jalankan perintah ini di terminal:
```bash
npx vercel
```
Ikuti petunjuk singkat di layar, pilih Yes, dan website langsung aktif!

---

## 🔥 BAGIAN 2: Setup Database Firebase Realtime (Gratis 2 Menit)

Agar saat siswa mengisi izin/sakit dari HP, layar laptop Wali Kelas / Sekretaris langsung terupdate tanpa refresh:

1. **Buka Firebase Console:**
   - Masuk ke [console.firebase.google.com](https://console.firebase.google.com) dan login dengan akun Google Anda.
2. **Buat Project Baru:**
   - Klik **"Create a project"** (atau "Add project").
   - Beri nama project, misal: `absen-xi-tkj1`.
   - Google Analytics bisa dinonaktifkan (atau aktifkan jika mau), lalu klik **Create project** (Spark Plan: 100% Free Forever).
3. **Aktifkan Realtime Database:**
   - Di menu navigasi sebelah kiri, klik **Build** -> **Realtime Database**.
   - Klik tombol **"Create Database"**.
   - Pilih lokasi database (misal: `Singapore` / `United States`).
   - Pada pilihan Security Rules, pilih **"Start in test mode"** (atau pastikan rules-nya: `".read": true, ".write": true`).
   - Klik **Enable**.
4. **Salin URL Database:**
   - Di bagian atas halaman database, Anda akan melihat URL database seperti:
     ```
     https://absen-xi-tkj1-default-rtdb.asia-southeast1.firebasedatabase.app
     ```
   - Salin (Copy) URL tersebut.
5. **Masukkan ke SiHadir XI TKJ 1:**
   - Buka web SiHadir Anda -> Login sebagai Admin (`admin` / `admin123`).
   - Klik tab **"☁️ Cloud & Backup"**.
   - Tempelkan URL Database tadi ke kolom **Firebase Realtime Database URL**.
   - Klik tombol **"🔌 Uji Koneksi Cloud"** -> Jika muncul centang hijau 🟢, klik **"💾 Simpan Konfigurasi Cloud"**.
6. **Selesai!** Seluruh perangkat siswa, orang tua, dan guru kini tersinkronisasi secara real-time di cloud!

---

## 🔑 Informasi Akun Bawaan (Default Credentials)

### 1. Akun Siswa (34 Siswa Kelas XI TKJ 1)
- **Login:** Masukkan **Nomor Absen (1-34)** ATAU **Nama Siswa** (Toleran huruf besar/kecil & nama panggilan).
- **PIN/Password Default:** `123456` *(Siswa dapat mengganti PIN sendiri di dashboard mereka, dan Admin dapat mereset PIN kapan saja).*

### 2. Akun Admin & Guru
- **Wali Kelas (Admin Utama):** Username: `admin` | Password: `admin123`
- **Sekretaris Kelas:** Username: `sekretaris` | Password: `sekre123`

---

## 💡 Fitur Unggulan SiHadir XI TKJ 1
1. **Hadir Otomatis:** Siswa yang masuk sekolah tidak perlu repot-repot absen hadir. Sistem otomatis menandai Hadir.
2. **Formulir Lapor Sakit & Ajukan Izin:** Lengkap dengan keterangan detail dan opsi lampiran foto surat dokter/izin.
3. **1-Click Quick Attendance Grid:** Admin/Sekretaris dapat mengubah status H/S/I/A dengan 1 kali klik.
4. **Rekap Harian, Mingguan, dan Bulanan:** Lengkap dengan download CSV untuk Excel dan format Cetak PDF resmi ber-Kop Kelas.
5. **WhatsApp Share Generator:** 1-klik salin laporan format WhatsApp dengan emoji rapi siap kirim ke grup kelas/wali murid.
6. **Backup & Restore Database JSON:** Keamanan data maksimal dengan fitur unduh dan pulihkan data.
