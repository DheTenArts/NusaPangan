# NusaPangan — Kesenjangan harga pangan antarprovinsi

**Nama tim** [NamaTim]<br>
**Perguruan tinggi** [NamaKampus]

## Masalah dan tujuan

Usaha makanan perlu membedakan perubahan harga sementara dari selisih antardaerah yang berulang. Di provinsi mana harga beras sering tinggi, dan apakah pola musiman cukup kuat untuk menentukan waktu belanja?

## Data dan metode

Berkas asal mencakup 347.002 baris World Food Programme (WFP) dan 35.322 baris Badan Pangan Nasional. Panel historis memakai harga eceran enam komoditas WFP per bulan dan provinsi, dalam rupiah per kilogram. Data beras dan gula mencakup Januari 2020–Desember 2025. Seri historis empat komoditas lain berakhir Mei 2024. Peta juga menyediakan PIHPS melalui Refnusa.

Kami menghitung median harga provinsi, lalu median antarprovinsi yang teramati. Koefisien variasi mengukur sebaran relatif. Dekomposisi STL memisahkan tren dan musim. Pengujian 12 bulan membandingkan ramalan SARIMA dengan harga bulan yang sama setahun sebelumnya.

## Visualisasi utama

Pilih WFP, beras medium dan Desember 2025 untuk membandingkan harga pada peta 3D. Buka Temuan & saran untuk membandingkan rata-rata 2020 dan 2025. Pilih cabai rawit merah untuk membaca kesenjangan dan pola musiman.

**Perangkat yang digunakan.** Python, pandas, statsmodels, scikit-learn, JavaScript, WebGL dan Chart.js.

[Sumber data dan berkas analisis](https://github.com/DheTenArts/NusaPangan/blob/main/pengumpulan/DATASET.md) · [Dashboard](https://nusapangan.vercel.app/)

<!-- halaman -->

## Hasil analisis

1. Rata-rata median bulanan beras medium naik 33%, dari Rp11.532/kg pada 2020 menjadi Rp15.390/kg pada 2025.
2. Pada Desember 2025, Kalimantan Tengah mencatat Rp18.750/kg. Median 34 provinsi Rp15.500/kg. Selisihnya Rp3.250/kg.
3. Galat persentase absolut rata-rata untuk beras sebesar 2,00% pada SARIMA dan 3,26% pada pembanding. Pada telur ayam hasilnya berbalik, yaitu 9,55% dan 5,15%.

![Buka Temuan & saran untuk membandingkan rata-rata 2020 dan 2025.](gambar/02-ringkasan.png)

*Buka Temuan & saran untuk membandingkan rata-rata 2020 dan 2025.*

## Rekomendasi

1. Petugas dapat memeriksa harga pasar, biaya distribusi dan pasokan di provinsi yang berulang kali masuk lima termahal, termasuk Sumatera Barat.
2. Saat membuat anggaran, gunakan metode dengan galat uji lebih kecil per komoditas. Perbarui pengujian sebelum memakai seri yang berakhir pada 2024.

<!-- halaman -->

## Membaca hasil di dashboard

![Grafik ramalan cabai membedakan proyeksi dan harga yang diamati.](gambar/05-outlook.png)

*Grafik ramalan cabai membedakan proyeksi dan harga yang diamati.*

## Deklarasi penggunaan AI

| No. | Tools AI | Tujuan penggunaan | Bagian karya yang terkait |
|---|---|---|---|
| 1 | Claude | Meninjau antarmuka dan menyusun perhitungan temuan. | Temuan, saran dan navigasi. |
| 2 | OpenAI Codex | Menguji tampilan, memeriksa angka, memperbaiki bahasa dan menyiapkan dokumen. | Analisis, ringkasan dan rekaman demo. |

[Kode sumber](https://github.com/DheTenArts/NusaPangan/tree/main) · [Video demo](https://github.com/DheTenArts/NusaPangan/blob/main/pengumpulan/DEMO.mp4)
