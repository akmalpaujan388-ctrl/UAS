# Akmal AI 2026 — Seminar Nasional Teknologi

Website event & ticketing Seminar Nasional Teknologi dengan tema navy–biru–amber yang modern.

## Fitur
- Beranda bergaya event: hero + hitung mundur, kartu tiket, filter kategori acara, harga tiket, FAQ.
- E-ticket dengan barcode, serta dashboard admin dengan estimasi pendapatan.
- Informasi pembicara, topik, serta susunan acara.
- Formulir pendaftaran dan pemilihan tiket.
- Pembuatan kode tiket setelah pendaftaran berhasil.
- Dashboard admin untuk melihat, mencari, memfilter, dan menghapus data peserta.
- Ekspor data peserta ke CSV dan cetak tiket.
- Penyimpanan data pada browser menggunakan LocalStorage.
- Tampilan responsif untuk desktop dan ponsel.

- Kuota & sisa tiket per acara (ditolak otomatis jika habis).
- QR code asli pada e-ticket (library lokal `assets/js/qrcode.js`).
- Halaman Cek Tiket (`cek.html`) untuk simulasi check-in.
- Status pembayaran (Menunggu / Lunas) dan login admin dengan PIN demo `technova26`.

## Menjalankan di VS Code
1. Ekstrak folder `Akmal_AI_2026_UAS_Project`.
2. Buka folder `technova_2026` melalui VS Code.
3. Buka `index.html` di browser, atau jalankan dengan ekstensi Live Server.

## Struktur folder
```text
technova_2026/
├── index.html
├── acara.html
├── daftar.html
├── cek.html
├── admin.html
├── README.md
└── assets/
    ├── img/poster-*.svg   (poster tiap acara)
    ├── css/style.css
    └── js/app.js
```

## Catatan
Project ini merupakan prototipe front-end. Data pendaftaran tersimpan di LocalStorage browser, bukan database server. Fitur pembayaran hanya simulasi dan tidak memproses transaksi sungguhan. Untuk demo admin, gunakan browser dan perangkat yang sama dengan tempat peserta mendaftar.
