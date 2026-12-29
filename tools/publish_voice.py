"""Turn finished recordings (android/voice/*.wav) into voice/*.mp3 and data/voice.json for the site."""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.dont_write_bytecode = True
from make_voice import OUT, ROOT, name, texts

SITE = ROOT / 'voice'
SITE.mkdir(exist_ok=True)
wanted = {name(k) for k in texts()}


def convert(n):
    wav, mp3 = OUT / f'{n}.wav', SITE / f'{n}.mp3'
    if wav.exists() and (not mp3.exists() or mp3.stat().st_mtime < wav.stat().st_mtime):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-b:a', '48k', str(mp3)], check=True)
    return mp3.exists()


with ThreadPoolExecutor(6) as pool:
    done = sorted(n for n, ok in zip(sorted(wanted), pool.map(convert, sorted(wanted))) if ok)
(ROOT / 'data/voice.json').write_text(json.dumps(done, separators=(',', ':')), encoding='utf-8')
old = [f.name for f in SITE.glob('*.mp3') if f.stem not in wanted]
size = sum((SITE / f'{n}.mp3').stat().st_size for n in done)
print(f'{len(done)} of {len(wanted)} recordings, {size / 1e6:.1f} MB; no longer used: {len(old)}')
