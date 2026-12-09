# SIM MUI KEPRI V1.9 — Anggota & Komisi

Runtime V1.8 memakai Google Apps Script HTML Service dan `google.script.run` secara langsung. Tidak ada iframe Bridge, nonce, PING, READY, atau postMessage.

## File project Apps Script
- `Code.gs`
- `Index.html`
- `Styles.html`
- `App.html`

Buat file HTML bernama persis `Index`, `Styles`, dan `App` di editor Apps Script, lalu salin isi file HTML terkait. `Bridge.html` tidak lagi diperlukan.

Pertahankan Script Property `MUI_DB_ID` agar tetap menunjuk ke Spreadsheet lama. Jangan jalankan `setupInitialAdmin()` jika akun admin sudah ada. Setelah semua file disimpan, deploy sebagai New version dan buka URL `/exec` yang sama.

**Catatan hosting:** GitHub Pages tidak dapat menjalankan `google.script.run` secara langsung. GitHub menyimpan source code; halaman root mengarahkan pengguna ke Apps Script Web App untuk menjalankan aplikasi.


## V1.9 — CRUD Anggota dan Komisi
- Menu Data Anggota: tambah, lihat, edit, dan nonaktifkan anggota.
- Tambah massal: satu nama per baris, maksimal 500 nama dalam satu proses; nama duplikat dilewati.
- Jabatan utama dapat diisi ketika menambah anggota atau dibiarkan kosong untuk dilengkapi kemudian.
- Menu Komisi: buat/edit/nonaktifkan komisi dan atur ketua, sekretaris, serta anggota.
- Komisi ditampilkan terpisah di bawah kepengurusan utama pada dashboard publik.
- Penghapusan anggota/komisi bersifat nonaktif (soft delete), bukan menghapus baris riwayat dari Spreadsheet.

Deploy: perbarui file Code.gs, Index.html, Styles.html, dan App.html pada project Apps Script, lalu deploy sebagai versi baru menggunakan URL Web App yang sama. Tidak perlu membuat database baru atau menjalankan setupDatabase() ulang; tabel yang sudah ada dipakai kembali.
