# Python Training Lab

Portal peserta untuk modul Python for AI Architects dari Enigma Camp × Danamon. Halaman utama menghubungkan empat sesi, indeks latihan, dan kumpulan berkas praktik. Materi dan indeks latihan dibuat dari notebook di `content/`.

[Buka portal peserta](https://jutionck.github.io/danamon-python-training-lab/)

## Jalankan di komputer trainer

Gunakan Python 3.12. Dari folder proyek, jalankan perintah berikut.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python check.py
python build.py
python -m http.server 8000 --bind 127.0.0.1 --directory _site
```

Buka [portal lokal](http://127.0.0.1:8000/). Pilih sesi untuk membaca materi, lalu pilih **Open notebook in lab** untuk menjalankan latihan. Halaman **Exercises** membuka instruksi latihan terkait. Halaman **Resources** menyediakan notebook, tiga CSV sintetis, dan kamus data.

Di JupyterLite, pilih kernel **Python (Pyodide)** dan jalankan sel secara berurutan dengan **Shift + Enter**. Ketiga CSV tersedia di folder `data/`. Setiap browser menyimpan ruang kerja sendiri. Unduh notebook dan hasil latihan dari panel berkas sebelum pindah perangkat atau menghapus data browser.

## Publikasi ke GitHub Pages

Workflow di `.github/workflows/pages.yml` membangun portal dari cabang `main` dan menerbitkan isi `_site/` ke GitHub Pages. Di pengaturan Pages repositori, gunakan **GitHub Actions** sebagai sumber publikasi.

Gunakan dataset sintetis yang disertakan untuk latihan. Notebook membaca CSV dari folder lokal. Saat pertama kali menjalankan kernel, browser peserta memerlukan akses internet untuk memuat Pyodide dan paket Python.

Untuk mengubah materi, perbarui notebook atau dataset, jalankan `python build.py` untuk menguji hasilnya, lalu push perubahan ke `main`.

## Pembaruan materi saat kelas

Trainer mengubah notebook atau berkas latihan di repositori, lalu push ke `main`. Setelah workflow Pages selesai, halaman peserta yang sedang aktif memeriksa versi publikasi setiap 15 detik. Tab yang kembali aktif atau tersambung kembali juga memeriksa versi. Halaman materi, daftar latihan, dan sumber daya memuat revisi baru secara otomatis.

Di JupyterLite, panel **Trainer materials** menampilkan perubahan materi, cuplikan kode, dan tautan ke berkas yang diperbarui. Peserta dapat terus mengetik dan menjalankan notebook pribadi selama pembaruan. **Open notebook in lab** membuka notebook kerja peserta. **Open published revision** membuka salinan terpisah untuk edisi tersebut beserta dataset yang sesuai. Jawaban yang sudah disimpan tetap tersedia di notebook kerja pada profil browser yang sama.
