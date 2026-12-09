# SIM MUI KEPRI V1.8 — Direct Apps Script

Runtime V1.8 memakai Google Apps Script HTML Service dan `google.script.run` secara langsung. Tidak ada iframe Bridge, nonce, PING, READY, atau postMessage.

## File project Apps Script
- `Code.gs`
- `Index.html`
- `Styles.html`
- `App.html`

Buat file HTML bernama persis `Index`, `Styles`, dan `App` di editor Apps Script, lalu salin isi file HTML terkait. `Bridge.html` tidak lagi diperlukan.

Pertahankan Script Property `MUI_DB_ID` agar tetap menunjuk ke Spreadsheet lama. Jangan jalankan `setupInitialAdmin()` jika akun admin sudah ada. Setelah semua file disimpan, deploy sebagai New version dan buka URL `/exec` yang sama.

**Catatan hosting:** GitHub Pages tidak dapat menjalankan `google.script.run` secara langsung. GitHub menyimpan source code; halaman root mengarahkan pengguna ke Apps Script Web App untuk menjalankan aplikasi.
