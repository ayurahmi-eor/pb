# EAMS — Enterprise Attendance Management System

Aplikasi absensi browser berbasis HTML, CSS, JavaScript, IndexedDB, dan LocalStorage. Tidak memakai database SQL.

## Menjalankan
1. Ekstrak folder `EAMS-face`.
2. Buka folder dengan VS Code.
3. Jalankan `index.html` memakai Live Server (atau `python -m http.server 8000`).
4. Kamera hanya berjalan pada `localhost` atau HTTPS. Izinkan akses kamera saat browser meminta.

## Akun admin demo
- Username: `hrd`
- Password: `hrd`

Akun lain: `superadmin`, `manager`, `employee`, `auditor` (password sama dengan username).

## Absensi tanpa username
1. Login sebagai HR/admin.
2. Buka menu **Data Karyawan**.
3. Klik **Daftar Wajah** pada setiap karyawan, aktifkan kamera, lalu simpan wajah.
4. Kembali ke halaman login dan klik **Absensi dengan Wajah — Tanpa Username**.
5. Kamera akan mengenali wajah. Sistem menentukan Masuk/Pulang berdasarkan catatan hari itu dan mencatat jam serta keterlambatan otomatis.

## Catatan penting
- Face recognition memakai face-api.js dan model yang diunduh dari CDN, sehingga koneksi internet diperlukan saat pertama kali memuat model.
- Setiap karyawan harus mendaftarkan wajah terlebih dahulu. Tidak ada pencocokan jika descriptor wajah belum tersimpan.
- Ambang pencocokan wajah adalah prototipe; pencahayaan, sudut kamera, dan kualitas webcam dapat memengaruhi hasil.
- Belum ada liveness detection, sehingga foto/video di depan kamera berpotensi menipu sistem. Jangan gunakan sebagai sistem keamanan atau payroll produksi tanpa backend, enkripsi, kontrol akses, persetujuan biometrik, dan pemeriksaan anti-spoof.
- Data tersimpan hanya di browser/perangkat yang digunakan dan tidak otomatis tersinkron ke perangkat lain.
