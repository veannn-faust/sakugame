#!/usr/bin/env python3
import os
import requests
from pathlib import Path

SOUNDS_DIR = Path(__file__).parent / 'static' / 'assets' / 'sounds'
SOUNDS_DIR.mkdir(parents=True, exist_ok=True)

# URL alternatif dari public raw github repos yang menyimpan sample SFX game pendek (Kenney / CC0)
# Kita map ke file audio kecil yang valid
BASE_KENNEY = "https://raw.githubusercontent.com/skyrpex/kenney-interface-sounds/master/Audio/"

# Atau pakai sample audio 8-bit open source dari CDN publik
SFX_SOURCES = {
    'click.mp3': 'https://www.soundjay.com/buttons/button-1.mp3',
    'card-flip.mp3': 'https://www.soundjay.com/buttons/button-3.mp3',
    'match.mp3': 'https://www.soundjay.com/buttons/button-2.mp3',
    'mismatch.mp3': 'https://www.soundjay.com/button/beep-07.mp3',
    'win-memory.mp3': 'https://www.soundjay.com/human/applause-01.mp3',
    'type.mp3': 'https://www.soundjay.com/buttons/button-6.mp3',
    'correct.mp3': 'https://www.soundjay.com/buttons/button-4.mp3',
    'wrong.mp3': 'https://www.soundjay.com/button/beep-10.mp3',
    'timeout.mp3': 'https://www.soundjay.com/button/beep-08.mp3',
    'win-word.mp3': 'https://www.soundjay.com/human/applause-01.mp3',
    'place.mp3': 'https://www.soundjay.com/buttons/button-3.mp3',
    'win-ttt.mp3': 'https://www.soundjay.com/human/applause-01.mp3',
    'draw.mp3': 'https://www.soundjay.com/button/beep-09.mp3',
    'shoot.mp3': 'https://www.soundjay.com/mechanical/机关枪-gun-shot-01.mp3',
    'hit.mp3': 'https://www.soundjay.com/button/beep-02.mp3',
    'explosion.mp3': 'https://www.soundjay.com/explosion/explosion-01.mp3',
    'gameover.mp3': 'https://www.soundjay.com/button/beep-05.mp3',
    'levelup.mp3': 'https://www.soundjay.com/buttons/button-8.mp3'
}

def main():
    print("Mengunduh SFX alternatif untuk SakuGame...")
    success = 0
    failed = 0
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    
    for filename, url in SFX_SOURCES.items():
        target_path = SOUNDS_DIR / filename
        try:
            print(f"Downloading {filename}...")
            resp = requests.get(url, headers=headers, timeout=15)
            resp.raise_for_status()
            with open(target_path, 'wb') as f:
                f.write(resp.content)
            size = os.path.getsize(target_path)
            print(f"  OK: {filename} ({size} bytes)")
            success += 1
        except Exception as e:
            print(f"  Gagal download {filename}: {e}")
            failed += 1

    print("-" * 40)
    print(f"Selesai! Berhasil: {success}, Gagal: {failed}")

if __name__ == '__main__':
    main()
