# Data untuk NusaPangan — Kesenjangan harga pangan antarprovinsi

Berkas asal mencakup 347.002 baris World Food Programme (WFP) dan 35.322 baris Badan Pangan Nasional. Panel historis memakai harga eceran enam komoditas WFP per bulan dan provinsi, dalam rupiah per kilogram. Data beras dan gula mencakup Januari 2020–Desember 2025. Seri historis empat komoditas lain berakhir Mei 2024. Peta juga menyediakan PIHPS melalui Refnusa.

Kami menghitung median harga provinsi, lalu median antarprovinsi yang teramati. Koefisien variasi mengukur sebaran relatif. Dekomposisi STL memisahkan tren dan musim. Pengujian 12 bulan membandingkan ramalan SARIMA dengan harga bulan yang sama setahun sebelumnya.

- [WFP melalui HDX](https://data.humdata.org/dataset/wfp-food-prices-for-indonesia)
- [Badan Pangan Nasional](https://data.badanpangan.go.id/datasetpublications/5up/rata-rata-harga-pangan-bulanan-konsumen-provinsi)
- [PIHPS melalui Refnusa](https://refnusa.dev/data/harga-pangan/)
- [Panel agregat bulanan](https://github.com/DheTenArts/NusaPangan/blob/main/data/prices.js)
- [Katalog peta](https://github.com/DheTenArts/NusaPangan/blob/main/data/map_prices.js)
- [Validasi silang](https://github.com/DheTenArts/NusaPangan/blob/main/data/report.json)
- [Seri dan galat model](https://github.com/DheTenArts/NusaPangan/blob/main/data/analysis.json)
- [Pengolahan](https://github.com/DheTenArts/NusaPangan/blob/main/build_analysis.py)

Harga PIHPS hanya mewakili satu hari pengamatan per bulan. Selisih absolut rata-rata WFP dan Bapanas Rp2.240,24/kg pada pasangan yang cocok.
