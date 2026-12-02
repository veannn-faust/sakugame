#!/usr/bin/env python3
import os, sys, json, requests, time
from pathlib import Path

API_KEY = os.environ.get('FREESOUND_API_KEY')
if not API_KEY:
    env_path = Path(__file__).parent / '.env'
    if env_path.exists():
        with open(env_path, 'r') as f:
            for line in f:
                if line.strip() and not line.startswith('#'):
                    key, val = line.strip().split('=', 1)
                    if key == 'FREESOUND_API_KEY':
                        API_KEY = val
                        break
    if not API_KEY:
        print("ERROR: FREESOUND_API_KEY not found in environment or .env file")
        sys.exit(1)

BASE_URL = 'https://freesound.org/apiv2'
HEADERS = {'Authorization': f'Token {API_KEY}'}
SOUNDS_DIR = Path(__file__).parent / 'static' / 'assets' / 'sounds'
SOUNDS_DIR.mkdir(parents=True, exist_ok=True)

QUERY_MAP = {
    'click.mp3': 'button click ui short',
    'card-flip.mp3': 'card flip paper',
    'match.mp3': 'positive beep correct',
    'mismatch.mp3': 'error buzz wrong',
    'win-memory.mp3': 'win fanfare short game',
    'type.mp3': 'keyboard type single key',
    'correct.mp3': 'correct ding positive',
    'wrong.mp3': 'wrong error beep negative',
    'timeout.mp3': 'alarm short timeout',
    'win-word.mp3': 'victory jingle short',
    'place.mp3': 'stone drop place',
    'win-ttt.mp3': 'triumph chord win',
    'draw.mp3': 'sad trombone draw game',
    'shoot.mp3': 'laser pew shoot',
    'hit.mp3': 'impact thud hit enemy',
    'explosion.mp3': 'explosion medium enemy',
    'gameover.mp3': 'game over sad sting',
    'levelup.mp3': 'level up power up chime',
}

def search_sound(query, max_duration=5.0):
    params = {
        'query': query,
        'filter': f'duration:[0 TO {max_duration:.1f}] license:"Creative Commons 0"',
        'sort': 'score',
        'fields': 'id,name,url,duration,license,username',
        'page_size': 1,
    }
    try:
        resp = requests.get(f'{BASE_URL}/search/text/', headers=HEADERS, params=params)
        resp.raise_for_status()
        data = resp.json()
        if data['count'] > 0:
            sound = data['results'][0]
            print(f"  Found: {sound['name']} ({sound['duration']:.2f}s) by {sound['username']}")
            return sound['id'], sound['name']
        else:
            print(f"  No CC0 results for query: {query}")
            return None, None
    except Exception as e:
        print(f"  Search error: {e}")
        return None, None

def download_sound(sound_id, target_path):
    try:
        info_url = f'{BASE_URL}/sounds/{sound_id}/'
        info_resp = requests.get(info_url, headers=HEADERS)
        info_resp.raise_for_status()
        info = info_resp.json()
        download_url = info['previews'].get('preview-hq-mp3') or info['previews'].get('preview-lq-mp3')
        if not download_url:
            print(f"  No preview MP3 available for sound {sound_id}")
            return False
        dl_resp = requests.get(download_url, stream=True)
        dl_resp.raise_for_status()
        with open(target_path, 'wb') as f:
            for chunk in dl_resp.iter_content(chunk_size=8192):
                f.write(chunk)
        print(f"  Downloaded to {target_path.name} ({os.path.getsize(target_path)} bytes)")
        return True
    except Exception as e:
        print(f"  Download error: {e}")
        return False

def main():
    print(f"Freesound SFX Fetcher for SakuGame")
    print(f"API key loaded: {API_KEY[:8]}...")
    print(f"Target directory: {SOUNDS_DIR}")
    print("-" * 50)
    
    success, failed = [], []
    for filename, query in QUERY_MAP.items():
        target_path = SOUNDS_DIR / filename
        if target_path.exists() and os.path.getsize(target_path) > 1000:
            print(f"[SKIP] {filename} already exists")
            success.append(filename)
            continue
        print(f"[{len(success)+len(failed)+1}/{len(QUERY_MAP)}] Searching: {query}")
        sound_id, _ = search_sound(query, max_duration=5.0)
        if sound_id:
            if download_sound(sound_id, target_path):
                success.append(filename)
            else:
                failed.append(filename)
        else:
            failed.append(filename)
        time.sleep(1.2)
    print("-" * 50)
    print("SUMMARY:")
    print(f"Successfully fetched: {len(success)} files")
    for f in success:
        print(f"  ✓ {f}")
    print(f"Failed: {len(failed)} files")
    for f in failed:
        print(f"  ✗ {f}")
    if failed:
        print("\nFor failed files, try manual search on Freesound.org")

if __name__ == '__main__':
    main()
