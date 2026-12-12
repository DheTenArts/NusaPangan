# PanganWatch

Dashboard interaktif harga pangan Indonesia pada periode 2020–2025. Peta menampilkan data WFP, Bapanas, dan PIHPS. Panel analisis historis membandingkan enam komoditas WFP.

Buka `PanganWatch_3D.html` untuk menjalankannya secara offline. Untuk menghasilkan situs statis dengan halaman utama `index.html`, jalankan `python3 build_site.py`. Hasilnya tersedia di folder `dist/`. Vercel menjalankan perintah itu saat membangun situs.

Data agregat yang dibutuhkan untuk menjalankan dashboard tersedia di folder `data/`. Sumber data tercantum di bagian **Data** pada dashboard. Untuk menghitung ulang agregat, letakkan CSV sumber sesuai nama yang digunakan oleh `build_data.py` dan `build_map_data.py`, lalu jalankan kedua skrip tersebut dan `build_analysis.py`. Perhitungan analisis membutuhkan NumPy, pandas, scikit-learn, dan statsmodels.

## Checkpoint desain

- `checkpoint-1` menyimpan dashboard lomba sebelum perombakan visual.
- `checkpoint-2` memperkenalkan tema retro pixel dengan ilustrasi sawah, judul Pixelify Sans lokal, dan huruf sistem untuk teks bacaan. Lisensi font ada di `assets/Pixelify-OFL.txt`.
