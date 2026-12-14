# NusaPangan · Desain

Gagasan: papan harga di pasar tradisional. Harga ditulis besar dan tegas seperti papan kapur, supaya pembaca awam langsung melihat angka yang penting.

- **Warna.** Hijau papan kapur (`#24372d`) untuk header dan peta, kertas abu terang (`#e8ecee`) untuk halaman bacaan. Kuning kunyit (`#e7bb56`) menandai harga termahal di header. Merah cabai (`#b93435`) untuk harga provinsi dan rekomendasi, toska (`#2e7d92`) untuk data teramati dan temuan. Lima warna pilar di peta (biru → merah) tetap mengikuti legenda.
- **Huruf.** Big Shoulders Display untuk judul dan angka harga, Public Sans untuk teks dan kontrol.
- **Tata letak desktop.** Header berisi logo, menu halaman, dan papan "Termahal bulan ini". Peta memenuhi layar dengan filter di bawahnya, daftar harga di kanan. Halaman bacaan (temuan, tren, musim, ramalan, data) dibuka di atas peta dengan lebar baca maksimal 1120 px.
- **Tata letak mobile.** Header lengket dengan menu geser horizontal, peta lalu filter, lalu daftar harga.
- **File.** Seluruh gaya ada di `nusa.css`. Warna grafik ada di `analysis.js`, warna laut peta di `scene.js`.
