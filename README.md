# Cybersecurity in the AI Era: Registration Website

Struktur: `index.html`, `style.css`, `script.js`, `config.js`, `assets/` (logo PNG transparan), `backend/Code.gs`.

## 1. Siapkan Google Sheets + backend
1. Buat Google Spreadsheet baru, lalu **Extensions > Apps Script**.
2. Tempel isi `backend/Code.gs`, lalu ganti `CFG.NOTIFICATION_EMAIL` dengan alamat email panitia.
3. Jalankan fungsi `setup()` sekali (setujui izin Sheets dan Drive). Ini membuat sheet **Registrations** dan **Dashboard** (rumus, filter, dropdown status, conditional formatting).
4. Jalankan fungsi `authorizeEmail()` sekali dan setujui izin pengiriman email.
5. **Deploy > New deployment > Web app**: Execute as *Me*, Who has access *Anyone*. Salin URL `/exec`.
6. Setiap mengubah kode, buat **New version** pada deployment agar perubahan aktif.

## 2. Hubungkan website
Edit `config.js`: isi `GOOGLE_SCRIPT_URL`, data acara, rekening, kontak. Semua nilai `[...]` adalah placeholder; tidak ada data acara atau rekening yang dikarang.

## 3. Jalankan / publikasikan
Buka `index.html` langsung atau host di Netlify, GitHub Pages, atau Vercel (folder statis).

## Keamanan
- Status pembayaran selalu `Pending` dari backend; peserta tidak bisa mengirim `Paid`. Panitia mengubahnya di kolom L (dropdown).
- Validasi di backend, anti formula injection, honeypot, `LockService`, cegah email ganda.
- Bukti transfer disimpan di folder Drive privat milik akun pemilik script. **Jangan bagikan folder itu ke publik**; bagikan hanya ke panitia berwenang.
- `doGet` hanya menampilkan status; tidak ada endpoint yang mengembalikan data peserta.
- Frontend tidak menyimpan secret. URL Web App memang publik, jadi pembatasan ada di backend.
- Request memakai `Content-Type: text/plain` untuk menghindari preflight CORS yang tidak didukung Apps Script. Sukses ditentukan oleh `success: true` di JSON, bukan status HTTP.

## Catatan
- Ukuran upload maks. 10 MB (JPG/PNG/PDF), diubah di `config.js` dan `CFG.MAX_PROOF_BYTES`.
- Setelah pendaftaran tersimpan, backend mengirim konfirmasi ke peserta dan pemberitahuan ke `CFG.NOTIFICATION_EMAIL`. Status pengiriman ditampilkan di halaman; batas pengiriman mengikuti kuota harian Google Apps Script.
- Daftar program studi di `index.html` adalah opsi umum; sesuaikan.
- Hapus baris uji coba sebelum acara; jangan isi data palsu.
