"""Record the game's new sentences with the Piper "amy" voice.

Reads NEW_PHRASES from lc.js, makes an mp3 for every phrase that audio/voice.json
does not have yet (numbered after the last clip, e.g. a201.mp3), adds them to
voice.json and to the service worker's SHELL list, and bumps the SW VERSION.

Needs: pip install piper-tts lameenc miniaudio
       tools/.voices/en_US-amy-medium.onnx (+ .onnx.json) from
       https://huggingface.co/rhasspy/piper-voices (en/en_US/amy/medium)

    python tools/make_voice.py            # make the missing clips
    python tools/make_voice.py --dry-run  # only list what would be made
    python tools/make_voice.py --only "small a"   # remake one phrase (keeps its file name)
"""
import argparse, array, json, math, re, sys, wave, io
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / 'audio'
MODEL = ROOT / 'tools' / '.voices' / 'en_US-amy-medium.onnx'

# Letter names spelled the way the voice should say them ("a" alone would come out as "uh").
NAMES = {'A': 'ay', 'B': 'bee', 'C': 'see', 'D': 'dee', 'E': 'ee', 'F': 'eff', 'G': 'jee', 'H': 'aitch', 'I': 'eye',
         'J': 'jay', 'K': 'kay', 'L': 'ell', 'M': 'em', 'N': 'en', 'O': 'oh', 'P': 'pee', 'Q': 'cue', 'R': 'ar',
         'S': 'ess', 'T': 'tee', 'U': 'you', 'V': 'vee', 'W': 'double you', 'X': 'ex', 'Y': 'why', 'Z': 'zee'}

TARGET_DBFS = -17.5   # matches the existing clips (measured: -17 to -18.5 dBFS RMS)
PEAK = 0.98
RATE = 44100          # existing clips are 44.1 kHz stereo ~64 kbps


def phrases_from_lc():
    src = (ROOT / 'lc.js').read_text(encoding='utf-8')
    az = 'abcdefghijklmnopqrstuvwxyz'
    out = [f'small {c}' for c in az] + [f'big {c.upper()}' for c in az] + [f'Big {c.upper()}, small {c}!' for c in az]
    tail = re.search(r"'Find the small one!'.*?\n", src)
    out += re.findall(r"'([^']+)'", tail.group(0))
    return out


LETTER_PHRASE = re.compile(r"^(?:([A-Za-z])|(small|big) ([A-Za-z])|Big ([A-Z]), small ([a-z])!)$")


def spoken(text):
    """Say letters by name in letter phrases only: 'Big A, small a!' -> 'Big ay, small ay!'.
    Ordinary sentences keep their words ('You got a sticker!' stays as it is)."""
    m = LETTER_PHRASE.match(text)
    if not m:
        return text
    name = lambda c: NAMES[c.upper()]
    if m.group(1):
        return name(m.group(1))
    if m.group(2):
        return f'{m.group(2)} {name(m.group(3))}'
    return f'Big {name(m.group(4))}, small {name(m.group(5))}!'


def synth(voice, text):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        voice.synthesize_wav(text, w)
    buf.seek(0)
    with wave.open(buf, 'rb') as w:
        sr, data = w.getframerate(), array.array('h', w.readframes(w.getnframes()))
    return sr, [x / 32768 for x in data]


def trim(s, thr=0.02, pad=0.03, sr=22050):
    idx = [i for i, x in enumerate(s) if abs(x) > thr]
    if not idx:
        return s
    p = int(pad * sr)
    return s[max(0, idx[0] - p): idx[-1] + p]


def resample(s, sr):
    if sr == RATE:
        return s
    n = int(len(s) * RATE / sr)
    out = []
    for i in range(n):
        t = i * sr / RATE
        j = int(t); f = t - j
        a = s[j]; b = s[j + 1] if j + 1 < len(s) else a
        out.append(a + (b - a) * f)
    return out


def level(s):
    rms = math.sqrt(sum(x * x for x in s) / len(s))
    g = 10 ** (TARGET_DBFS / 20) / rms
    pk = max(abs(x) for x in s) * g
    if pk > PEAK:
        g *= PEAK / pk
    return [x * g for x in s]


def to_mp3(s):
    import lameenc
    pcm = array.array('h')
    for x in s:
        v = int(max(-1, min(1, x)) * 32767)
        pcm.append(v); pcm.append(v)  # stereo like the old clips
    enc = lameenc.Encoder()
    enc.set_bit_rate(64); enc.set_in_sample_rate(RATE); enc.set_channels(2); enc.set_quality(2)
    return enc.encode(pcm.tobytes()) + enc.flush()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--only')
    a = ap.parse_args()

    vj = AUDIO / 'voice.json'
    voice_map = json.loads(vj.read_text(encoding='utf-8'))
    want = [a.only] if a.only else [p for p in phrases_from_lc() if p not in voice_map]
    if not want:
        print('nothing to make'); return
    nums = [int(re.match(r'a(\d+)\.mp3', f).group(1)) for f in voice_map.values()]
    nxt = max(nums) + 1
    plan = []
    for p in want:
        if p in voice_map:
            plan.append((p, voice_map[p]))
        else:
            plan.append((p, f'a{nxt:03d}.mp3')); nxt += 1
    for p, f in plan:
        print(f'{f}  {p!r}  -> says {spoken(p)!r}')
    if a.dry_run:
        return

    from piper import PiperVoice
    voice = PiperVoice.load(str(MODEL))
    for p, f in plan:
        sr, s = synth(voice, spoken(p))
        s = level(resample(trim(s, sr=sr), sr))
        (AUDIO / f).write_bytes(to_mp3(s))
        voice_map[p] = f
    vj.write_text(json.dumps(dict(sorted(voice_map.items())), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    sw = ROOT / 'sw.js'
    src = sw.read_text(encoding='utf-8')
    new = [f"'./audio/{f}'" for _, f in plan if f"'./audio/{f}'" not in src]
    if new:
        src = re.sub(r"(const SHELL = \[[\s\S]*?)\];", lambda m: m.group(1) + ', ' + ', '.join(new) + '];', src, count=1)
    src = re.sub(r"abc-train-v(\d+)", lambda m: f"abc-train-v{int(m.group(1)) + 1}", src, count=1)
    sw.write_text(src, encoding='utf-8', newline='\n')
    print(f'made {len(plan)} clips; voice.json and sw.js updated')


if __name__ == '__main__':
    sys.exit(main())
