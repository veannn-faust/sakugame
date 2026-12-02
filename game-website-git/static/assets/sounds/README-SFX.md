# Sound Effects untuk SakuGame

File‑file di bawah dapat diunduh dari sumber gratis (CC0/Public Domain).
Setelah diunduh, letakkan di folder ini dengan nama yang sesuai.

## Daftar file (19 file, target <50KB per file)

1.  `click.mp3`        – klik tombol umum (https://mixkit.co/free-sound-effects/click/)
2.  `card-flip.mp3`    – balik kartu (https://mixkit.co/free-sound-effects/card/)
3.  `match.mp3`        – pasangan cocok (positive beep)
4.  `mismatch.mp3`     – pasangan salah (error buzz)
5.  `win-memory.mp3`   – menang memory card (short fanfare)
6.  `type.mp3`         – ketik huruf (keyboard tap)
7.  `correct.mp3`      – huruf benar (positive ding)
8.  `wrong.mp3`        – huruf salah (negative beep)
9.  `timeout.mp3`      – waktu habis (alarm short)
10. `win-word.mp3`     – menang tebak kata (victory jingle)
11. `place.mp3`        – taruh simbol X/O (stone drop)
12. `win-ttt.mp3`      – menang tic‑tac‑toe (triumph chord)
13. `draw.mp3`         – seri (sad trombone)
14. `shoot.mp3`        – tembakan laser (laser pew)
15. `hit.mp3`          – musuh kena (impact thud)
16. `explosion.mp3`    – musuh hancur (explosion medium)
17. `gameover.mp3`     – game over (sad sting)
18. `levelup.mp3`      – level up (power‑up chime)

## Sumber alternatif

- **Mixkit** (https://mixkit.co/free-sound-effects/game/) – kategori Game
- **Kenney.nl** (https://kenney.nl/assets/digital-audio) – pack gratis
- **Freesound.org** – cari tag `game-sfx`, `8‑bit`, `retro`

## Cara mengunduh contoh (curl)

Contoh unduh dari Mixkit (ganti URL dengan link yang valid):

curl -L "https://assets.mixkit.co/sfx/preview/mixkit-select-click-1109.mp3" -o click.mp3

## Konfigurasi

SoundManager sudah dikonfigurasi untuk memuat file‑file di atas.
Jika nama file berbeda, ubah mapping di `/static/soundManager.js` (objek SOUND_CONFIG).

