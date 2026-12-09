# SIM MUI KEPRI — GitHub Pages PWA

GitHub Pages tetap menjadi alamat utama dan instalasi PWA. Halaman Pages berfungsi sebagai shell fullscreen yang memuat aplikasi Google Apps Script di dalam iframe. Aplikasi di dalam iframe berasal dari domain Apps Script sehingga dapat menggunakan `google.script.run` secara langsung.

## Arsitektur

- **GitHub Pages:** alamat publik dan shell PWA.
- **Google Apps Script HTML Service:** UI aplikasi dan eksekusi `google.script.run`.
- **Google Spreadsheet:** database yang sudah digunakan SIM MUI KEPRI.
- **Assets:** logo dan ikon PWA.

Tidak ada iframe Bridge terpisah, handshake PING/READY, nonce, atau komunikasi postMessage untuk RPC.

## URL

- PWA: https://varizreza.github.io/sim-mui-kepri/
- Apps Script Web App (dimuat di dalam shell): deployment URL yang dikonfigurasi pada `app.js`.

## Deploy frontend

GitHub Pages menerbitkan isi branch `main` dari root repository. Setiap commit ke `main` memperbarui shell PWA.

Service Worker hanya mencache shell dan aset same-origin. Permintaan iframe Apps Script tidak diintersep atau dicache.

## Deploy Apps Script V1.8

Salin file pada folder `apps-script-v1.8` ke project Apps Script yang terhubung dengan database lama:

1. `Code.gs` menjadi file script.
2. `Index.html` menjadi file HTML bernama `Index`.
3. `Styles.html` menjadi file HTML bernama `Styles`.
4. `App.html` menjadi file HTML bernama `App`.

Pastikan `doGet()` mengembalikan halaman `Index` dan memakai `HtmlService.XFrameOptionsMode.ALLOWALL`, agar bisa ditampilkan pada shell GitHub Pages.

Pertahankan Script Property `MUI_DB_ID` yang menunjuk ke Spreadsheet lama. Jangan menjalankan setup database/admin pada database produksi kecuali memang diperlukan.

Deploy Apps Script sebagai versi baru:
- Execute as: Me
- Who has access: Anyone

## Catatan keamanan

Data privat tidak boleh dimasukkan ke repository publik. Operasi admin wajib memeriksa sesi dan role pada backend Apps Script. GitHub Pages hanya shell publik dan bukan lapisan keamanan backend.
