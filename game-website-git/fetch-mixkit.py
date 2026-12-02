#!/usr/bin/env python3
import os
import requests
from pathlib import Path

SOUNDS_DIR = Path(__file__).parent / 'static' / 'assets' / 'sounds'
SOUNDS_DIR.mkdir(parents=True, exist_ok=True)

# Link preview publik dari Mixkit dan Kenney untuk SFX game yang ringan & relevan
SFX_SOURCES = {
    'click.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-select-click-1109.mp3',
    'card-flip.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-paper-card-slide-1533.mp3',
    'match.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-positive-interface-beep-221.mp3',
    'mismatch.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-negative-game-notification-269.mp3',
    'win-memory.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-winning-chimes-2015.mp3',
    'type.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-mechanical-keyboard-tapping-1373.mp3',
    'correct.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-achievement-bell-600.mp3',
    'wrong.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-B-error-tone-2884.mp3',
    'timeout.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-alarm-digital-clock-beep-989.mp3',
    'win-word.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-video-game-win-2016.mp3',
    'place.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-stone-block-drop-3120.mp3',
    'win-ttt.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-fantasy-game-success-notification-270.mp3',
    'draw.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-sad-trombone-duh-duh-duh-deedoo-953.mp3',
    'shoot.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-laser-gun-shot-3162.mp3',
    'hit.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-arcade-retro-changing-tab-206.mp3',
    'explosion.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-short-explosion-1690.mp3',
    'gameover.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-arcade-retro-game-over-213.mp3',
    'levelup.mp3': 'https://assets.mixkit.co/sfx/preview/mixkit-video-game-treasure-2066.mp3'
}

def main():
    print("Mengunduh SFX dari Mixkit/Kenney untuk SakuGame...")
    success = 0
    failed = 0
    
    for filename, url in SFX_SOURCES.items():
        target_path = SOUNDS_DIR / filename
        try:
            print(f"Downloading {filename}...")
            resp = requests.get(url, timeout=10)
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
