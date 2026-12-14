# NusaPangan — Kesenjangan harga pangan antarprovinsi

## Presentasi 5 menit

**0.00–0.45 · Siapa yang menghadapi masalah ini?** Usaha makanan perlu membedakan perubahan harga sementara dari selisih antardaerah yang berulang. Di provinsi mana harga beras sering tinggi, dan apakah pola musiman cukup kuat untuk menentukan waktu belanja?

**0.45–2.00 · Data dan keputusan analisis.** Berkas asal mencakup 347.002 baris World Food Programme (WFP) dan 35.322 baris Badan Pangan Nasional. Panel historis memakai harga eceran enam komoditas WFP per bulan dan provinsi, dalam rupiah per kilogram. Data beras dan gula mencakup Januari 2020–Desember 2025. Seri historis empat komoditas lain berakhir Mei 2024. Peta juga menyediakan PIHPS melalui Refnusa.

Kami menghitung median harga provinsi, lalu median antarprovinsi yang teramati. Koefisien variasi mengukur sebaran relatif. Dekomposisi STL memisahkan tren dan musim. Pengujian 12 bulan membandingkan ramalan SARIMA dengan harga bulan yang sama setahun sebelumnya.

**2.00–4.00 · Tunjukkan angka pada grafik.**

1. Rata-rata median bulanan beras medium naik 33%, dari Rp11.532/kg pada 2020 menjadi Rp15.390/kg pada 2025.
2. Pada Desember 2025, Kalimantan Tengah mencatat Rp18.750/kg. Median 34 provinsi Rp15.500/kg. Selisihnya Rp3.250/kg.
3. Galat persentase absolut rata-rata untuk beras sebesar 2,00% pada SARIMA dan 3,26% pada pembanding. Pada telur ayam hasilnya berbalik, yaitu 9,55% dan 5,15%.

**4.00–5.00 · Keputusan yang bisa diambil.**

1. Petugas dapat memeriksa harga pasar, biaya distribusi dan pasokan di provinsi yang berulang kali masuk lima termahal, termasuk Sumatera Barat.
2. Saat membuat anggaran, gunakan metode dengan galat uji lebih kecil per komoditas. Perbarui pengujian sebelum memakai seri yang berakhir pada 2024.

## Demo langsung 3 menit

**0.00–0.40.** Pilih WFP, beras medium dan Desember 2025 untuk membandingkan harga pada peta 3D.

**0.40–1.40.** Buka Temuan & saran untuk membandingkan rata-rata 2020 dan 2025. Grafik tren menunjukkan perubahan median beras sepanjang 72 bulan.

**1.40–2.30.** Pilih cabai rawit merah untuk membaca kesenjangan dan pola musiman. Grafik ramalan cabai membedakan proyeksi dan harga yang diamati.

**2.30–3.00.** Harga PIHPS hanya mewakili satu hari pengamatan per bulan. Selisih absolut rata-rata WFP dan Bapanas Rp2.240,24/kg pada pasangan yang cocok.

## Tanya jawab 5 menit

**Mengapa memilih metode ini?** Median mengurangi pengaruh harga ekstrem. Pembanding musiman menguji manfaat model yang lebih rumit.

**Apa yang paling mungkin membuat kesimpulan keliru?** Harga PIHPS hanya mewakili satu hari pengamatan per bulan. Selisih absolut rata-rata WFP dan Bapanas Rp2.240,24/kg pada pasangan yang cocok.

**Bagaimana juri dapat menguji hasilnya?** Pilih beras dan hitung (15.390 / 11.532 − 1) × 100. Hasilnya sekitar 33%.

**Apa peran AI?** Gunakan [tabel pengungkapan](AI_DISCLOSURE.md) dan tunjukkan bagian kode yang benar-benar dikuasai tim.
