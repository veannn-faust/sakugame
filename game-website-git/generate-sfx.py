#!/usr/bin/env python3
"""
Generate valid lightweight WAV/MP3 dummy SFX files using Python standard library (wave/struct).
Since browsers support WAV via Audio(), we can save as .wav or write valid tone buffers.
Even better: we generate standard WAV files and save them with .mp3 or .wav extension,
or update soundManager.js to support .wav.
Let's generate 16-bit PCM WAV files, and name them with .wav extension (or update config).
"""
import wave
import struct
import math
from pathlib import Path

SOUNDS_DIR = Path(__file__).parent / 'static' / 'assets' / 'sounds'
SOUNDS_DIR.mkdir(parents=True, exist_ok=True)

def generate_beep(filename, freq=440, duration=0.15, volume=0.5, wave_type='sine'):
    filepath = SOUNDS_DIR / filename
    sample_rate = 22050
    num_samples = int(sample_rate * duration)
    
    with wave.open(str(filepath), 'w') as wav_file:
        wav_file.setnchannels(1) # Mono
        wav_file.setsampwidth(2) # 2 bytes per sample (16-bit)
        wav_file.setframerate(sample_rate)
        
        for i in range(num_samples):
            t = i / sample_rate
            # Envelope (fade out)
            env = 1.0 - (i / num_samples)
            
            if wave_type == 'sine':
                val = math.sin(2 * math.pi * freq * t)
            elif wave_type == 'square':
                val = 1.0 if math.sin(2 * math.pi * freq * t) > 0 else -1.0
            elif wave_type == 'noise':
                import random
                val = random.uniform(-1.0, 1.0)
            else:
                val = math.sin(2 * math.pi * freq * t)
                
            data = int(val * volume * env * 32767)
            wav_file.writeframes(struct.pack('<h', data))
            
    print(f"Generated: {filename} ({filepath.stat().st_size} bytes)")

def main():
    print("Generating fallback SFX WAV files for SakuGame...")
    # Generate distinct tones for each SFX
    generate_beep('click.wav', freq=800, duration=0.08, volume=0.4, wave_type='sine')
    generate_beep('card-flip.wav', freq=600, duration=0.1, volume=0.5, wave_type='square')
    generate_beep('match.wav', freq=1200, duration=0.2, volume=0.6, wave_type='sine')
    generate_beep('mismatch.wav', freq=250, duration=0.25, volume=0.6, wave_type='square')
    generate_beep('win-memory.wav', freq=1500, duration=0.4, volume=0.7, wave_type='sine')
    generate_beep('type.wav', freq=1000, duration=0.05, volume=0.3, wave_type='sine')
    generate_beep('correct.wav', freq=1300, duration=0.18, volume=0.6, wave_type='sine')
    generate_beep('wrong.wav', freq=200, duration=0.2, volume=0.6, wave_type='square')
    generate_beep('timeout.wav', freq=350, duration=0.3, volume=0.6, wave_type='square')
    generate_beep('win-word.wav', freq=1600, duration=0.45, volume=0.7, wave_type='sine')
    generate_beep('place.wav', freq=450, duration=0.1, volume=0.5, wave_type='sine')
    generate_beep('win-ttt.wav', freq=1400, duration=0.4, volume=0.7, wave_type='sine')
    generate_beep('draw.wav', freq=300, duration=0.4, volume=0.6, wave_type='square')
    generate_beep('shoot.wav', freq=900, duration=0.12, volume=0.6, wave_type='square')
    generate_beep('hit.wav', freq=500, duration=0.1, volume=0.6, wave_type='square')
    generate_beep('explosion.wav', freq=120, duration=0.35, volume=0.8, wave_type='noise')
    generate_beep('gameover.wav', freq=180, duration=0.5, volume=0.7, wave_type='square')
    generate_beep('levelup.wav', freq=1700, duration=0.35, volume=0.7, wave_type='sine')
    print("All fallback SFX generated successfully!")

if __name__ == '__main__':
    main()
