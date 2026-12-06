"""Record the game's new sentences with the Piper "amy" voice.

Reads NEW_PHRASES from lc.js, makes an mp3 for every phrase that audio/voice.json
does not have yet (numbered after the last clip, e.g. a201.mp3), adds them to
voice.json and to the service worker's SHELL list, and bumps the SW VERSION.

Sound is finished with ffmpeg so it matches the old clips: silence trimmed,
peaks softened (alimiter, so loud letters like P are not left quiet), two-pass loudnorm to -17 LUFS / -1.5 dBTP, 44.1 kHz mono mp3 at 64 kbps.

Needs: pip install piper-tts
       ffmpeg (winget install Gyan.FFmpeg)
       tools/.voices/en_US-amy-medium.onnx (+ .onnx.json) from
       https://huggingface.co/rhasspy/piper-voices (en/en_US/amy/medium)

    python tools/make_voice.py              # make the missing clips
    python tools/make_voice.py --dry-run    # only list what would be made
    python tools/make_voice.py --only "small a"   # remake one phrase (keeps its file name)
    python tools/make_voice.py --remake-new       # remake every NEW_PHRASES clip (keeps file names)
"""
import argparse, glob, io, json, os, re, shutil, subprocess, sys, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / 'audio'
MODEL = ROOT / 'tools' / '.voices' / 'en_US-amy-medium.onnx'

# Letter names spelled the way the voice should say them ("a" alone would come out as "uh").
# Checked with voice.phonemize(): "ay" comes out as "eye" and "eff" as "E-F-F", so A and F use "A" and "ef"; "you" is said weakly, so U and W use "yoo".
NAMES = {'A': 'A', 'B': 'bee', 'C': 'see', 'D': 'dee', 'E': 'ee', 'F': 'ef', 'G': 'jee', 'H': 'aitch', 'I': 'eye',
         'J': 'jay', 'K': 'kay', 'L': 'ell', 'M': 'em', 'N': 'en', 'O': 'oh', 'P': 'pee', 'Q': 'cue', 'R': 'ar',
         'S': 'ess', 'T': 'tee', 'U': 'yoo', 'V': 'vee', 'W': 'double yoo', 'X': 'ex', 'Y': 'why', 'Z': 'zee'}

# measured on the old clips with ffmpeg loudnorm: about -17 LUFS, true peak about -1.5 dB
LOUD = 'I=-17:TP=-1.5:LRA=11'
LIMIT = 'alimiter=limit=0.5:level=false:attack=2:release=40'  # tame P/E pops so loudnorm can reach -17
TRIM = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,'
        'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse')


def ffmpeg():
    exe = shutil.which('ffmpeg')
    if not exe:  # winget puts it here; the PATH change needs a new shell
        hits = glob.glob(os.path.expandvars(r'%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg*\ffmpeg-*\bin\ffmpeg.exe'))
        exe = hits[0] if hits else None
    if not exe:
        sys.exit('ffmpeg not found: winget install Gyan.FFmpeg')
    return exe


def phrases_from_lc():
    """NEW_PHRASES exactly as lc.js defines them (asks node, so the list is never re-typed here)."""
    out = subprocess.check_output(['node', '-e', "process.stdout.write(JSON.stringify(require('./lc.js').NEW_PHRASES))"],
                                  cwd=ROOT, text=True, encoding='utf-8')
    return json.loads(out)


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
    return buf.getvalue()


def finish(ff, wav, out_path):
    """Trim silence, two-pass loudnorm, write 44.1 kHz mono 64 kbps mp3."""
    def run(args, data):
        r = subprocess.run([ff, '-hide_banner', '-nostats', '-y', '-f', 'wav', '-i', 'pipe:0', *args], input=data, capture_output=True)
        if r.returncode:
            sys.exit(f'ffmpeg failed for {out_path.name}:' + chr(10) + r.stderr.decode('utf-8', 'replace')[-1500:])
        return r
    meas = run(['-af', f'{TRIM},{LIMIT},loudnorm={LOUD}:print_format=json', '-f', 'null', '-'], wav).stderr.decode('utf-8', 'replace')
    j = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
    if float(j['input_i']) < -70:
        raise RuntimeError('the voice came out silent')
    second = (f"{LIMIT},loudnorm={LOUD}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}"
              f":measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
    run(['-af', f'{TRIM},{second},aresample=44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(out_path)], wav)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--only')
    ap.add_argument('--remake-new', action='store_true')
    a = ap.parse_args()

    vj = AUDIO / 'voice.json'
    voice_map = json.loads(vj.read_text(encoding='utf-8'))
    phrases = phrases_from_lc()
    if a.only:
        if a.only not in phrases:  # the old clips (a000-a200) are a different voice; never overwrite them
            sys.exit(f'{a.only!r} is not in NEW_PHRASES; add it to lc.js first')
        want = [a.only]
    elif a.remake_new:
        want = phrases
    else:
        want = [p for p in phrases if p not in voice_map]
    if not want:
        print('nothing to make'); return
    nxt = max(int(re.match(r'a(\d+)\.mp3', f).group(1)) for f in voice_map.values()) + 1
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

    ff = ffmpeg()
    from piper import PiperVoice
    voice = PiperVoice.load(str(MODEL))
    for p, f in plan:
        finish(ff, synth(voice, spoken(p)), AUDIO / f)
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
