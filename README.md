# SakuGame 🕹️

Website berisi **4 mini game** dengan sistem akun, XP, level, dan achievement. Dibangun dengan **Flask (Python)**.

## 🎮 Mini Game
| Game | Deskripsi |
|---|---|
| **Tebak Kata** | Tebak kata dari petunjuk huruf |
| **Memory Card** | Cocokkan pasangan kartu |
| **Space Shooter** | Tembak musuh di luar angkasa |
| **Tic Tac Toe** | Permainan klasik 3x3 |

## ✨ Fitur
- **Sistem akun** — daftar/login dengan password di-*hash* (bukan teks biasa)
- **XP, level, & streak harian** — progres permainan disimpan
- **Achievement** — bisa dibuka seiring pencapaian
- **Skor tercatat** — hasil tiap game dicatat & ditampilkan

## 🛠 Teknologi
- **Backend:** Flask (Python)
- **Frontend:** HTML, CSS, JavaScript
- **Autentikasi:** Werkzeug

## 🚀 Menjalankan
1. Buat virtual environment & install dependensi:
   ```bash
   python -m venv venv
   source venv/bin/activate   # Linux/macOS
   venv\Scripts\activate      # Windows
   pip install -r requirements.txt
   ```
2. Salin `.env.sample` ke `.env` dan isi konfigurasi.
3. Jalankan:
   ```bash
   python app.py
   ```
4. Buka `http://127.0.0.1:5001`.

## 🌐 Deploy
Website tersedia live di **https://game.mahasa.cloud**.

## 🔒 Keamanan
- `.env` berisi secret — **jangan pernah di-commit**.
- Password disimpan ter-*hash*.
