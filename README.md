<p align="center">
  <img src="assets/nusapangan.svg" width="88" height="88" alt="">
</p>
<h1 align="center">NusaPangan</h1>
<p align="center">
  Atlas interaktif harga pangan antarprovinsi di Indonesia, 2020–2025
</p>
<p align="center">
  <a href="https://nusapangan.vercel.app/"><strong>Buka dashboard NusaPangan</strong></a>
</p>

Di provinsi mana harga cabai rawit merah paling tinggi? Kapan selisih harga antarprovinsi paling lebar? NusaPangan membantu menjawab kedua pertanyaan ini lewat peta 3D, grafik bulanan, dan analisis harga historis.

## Menjelajahi dashboard

1. Di **Peta 3D**, pilih sumber data, komoditas, dan bulan. Ketuk atau klik penanda provinsi untuk melihat harga dan satuannya.
2. Buka **Temuan & saran** untuk membaca masalah, pertanyaan analisis, temuan utama, dan rekomendasi per komoditas. Semua kalimat dihitung ulang dari data saat komoditas diganti.
3. Buka **Tentang data** untuk memeriksa cakupan sumber, cara pengolahan, dan keterbatasan perbandingan.

| Kontrol peta | Layar sentuh | Desktop |
|---|---|---|
| Putar dan miringkan | Usap dengan satu jari | Tahan Shift sambil menyeret, atau gunakan tombol panah saat peta aktif |
| Geser | Usap dengan dua jari | Seret dengan mouse |
| Perbesar atau perkecil | Renggangkan atau cubit dua jari | Gulir roda mouse di atas peta |

## Data dan analisis

Peta menggabungkan tiga pilihan sumber. Cakupan provinsi, periode, dan cara pencatatan harga berbeda antarsumber. Untuk membandingkan provinsi, gunakan sumber, bulan, komoditas, dan satuan yang sama.

| Sumber | Penggunaan |
|---|---|
| [WFP melalui HDX](https://data.humdata.org/dataset/wfp-food-prices-for-indonesia) | Median harga eceran per provinsi dan bulan untuk peta dan analisis historis |
| [Badan Pangan Nasional](https://data.badanpangan.go.id/datasetpublications/5up/rata-rata-harga-pangan-bulanan-konsumen-provinsi) | Harga konsumen bulanan untuk peta dan validasi silang dengan WFP pada 2021–2025 |
| [PIHPS melalui Refnusa](https://refnusa.dev/data/harga-pangan/) | Harga pada satu hari pengamatan per bulan untuk peta |

Analisis historis memakai enam komoditas WFP, yaitu beras medium, gula pasir lokal/curah, daging ayam ras, telur ayam ras, cabai merah besar, dan cabai rawit merah.

Dashboard mengukur kesenjangan antarprovinsi dengan koefisien variasi dan rasio harga tertinggi terhadap terendah. Analisis juga mencakup pola musiman, volatilitas, pengelompokan provinsi, serta perbandingan galat ramalan SARIMA dengan metode musiman sederhana selama 12 bulan pengujian.

[Lihat hasil analisis dalam format JSON](data/analysis.json)

## Menjalankan secara lokal

Unduh atau kloning repositori, lalu buka `NusaPangan_3D.html` di browser. Data agregat sudah tersedia di folder `data/` sehingga dashboard dapat digunakan secara offline.

Untuk membuat situs statis seperti yang digunakan Vercel, jalankan perintah berikut dari direktori utama proyek.

```sh
python3 build_site.py
```

Buka `dist/index.html` untuk memeriksa hasilnya.

<details>
<summary>Menghitung ulang data dari CSV sumber</summary>

Langkah ini hanya diperlukan untuk memperbarui data. Siapkan NumPy, pandas, scikit-learn, dan statsmodels. Letakkan tiga berkas CSV berikut di direktori utama proyek.

- `wfp_food_prices_idn.csv`
- `bapanas_harga_konsumen_provinsi_2021-2025.csv`
- `pihps_harga_pangan_provinsi_2020-2025.csv`

Jalankan skrip secara berurutan untuk menghasilkan agregat, katalog harga peta, hasil analisis, dan situs statis.

```sh
python3 build_data.py
python3 build_map_data.py
python3 build_analysis.py
python3 build_site.py
```

</details>

## AI & Coding Dashboard Challenge 2026

[Paket pengumpulan versi 14 Desember 2026](pengumpulan/README.md) · [Demo](pengumpulan/DEMO.mp4) · [Tampilan](pengumpulan/TAMPILAN.md)
