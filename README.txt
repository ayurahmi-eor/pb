EAMS - ABSENSI OTOMATIS DENGAN WAJAH
===================================

CARA MENJALANKAN
1. Ekstrak ZIP.
2. Buka folder EAMS-face di VS Code.
3. Jalankan index.html dengan Live Server.
4. Izinkan akses kamera browser.

AKUN ADMIN DEMO
Username: hrd
Password: hrd

AKUN LAIN
superadmin / superadmin
manager / manager
employee / employee
auditor / auditor

CARA MENDAFTARKAN WAJAH
1. Login sebagai hrd atau superadmin.
2. Masuk menu Data Karyawan.
3. Klik tombol "Daftar Wajah" di baris karyawan.
4. Aktifkan kamera, arahkan wajah ke tengah, lalu klik Simpan Wajah.
5. Ulangi untuk setiap karyawan.

CARA ABSEN TANPA USERNAME
1. Kembali ke halaman login.
2. Klik "Absensi dengan Wajah — Tanpa Username".
3. Kamera mengenali wajah karyawan yang sudah didaftarkan.
4. Sistem otomatis menentukan Masuk atau Pulang berdasarkan catatan hari itu.
5. Jam masuk/pulang dan keterlambatan dicatat otomatis.

CATATAN
- Face recognition menggunakan face-api.js dan model dari CDN; koneksi internet diperlukan.
- Kamera browser hanya bisa dipakai melalui localhost atau HTTPS.
- Data tersimpan di IndexedDB browser/perangkat ini, tidak tersinkron antarperangkat.
- Ini prototipe: belum ada liveness/anti-spoof. Foto atau video dapat berisiko digunakan untuk menipu kamera.
- Jangan gunakan untuk payroll/keamanan produksi sebelum ada backend, enkripsi, audit, persetujuan biometrik, dan liveness detection.
