"""Read every text of the app aloud in one calm voice (run inside the WSL fairytale environment).

  wsl -d Ubuntu -u root -- /opt/fairytale/venv/bin/python tools/make_voice.py [--sample]

The voice is a designed (not a real person's) one from ../이야기동화/out/audition_mom.
Recordings go to android/voice (gitignored); then run tools/publish_voice.py. Finished texts are skipped on rerun.
"""
import hashlib, json, re, sys, time
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'android/voice'
STORY = ROOT.parent / '이야기동화'

PARALLEL = 4   # groups read at once; lower it if the GPU runs out of memory
ONE = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
NAT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉']
TEN = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']


def sino(n):
    if n == 0: return '영'
    if n >= 10000: return ('' if n // 10000 == 1 else sino(n // 10000)) + '만' + (sino(n % 10000) if n % 10000 else '')
    s = ''
    for unit, name in ((1000, '천'), (100, '백'), (10, '십'), (1, '')):
        d, n = divmod(n, unit)
        if d: s += ('' if d == 1 and name else ONE[d]) + name
    return s


def native(n):
    if n == 20: return '스무'
    return TEN[n // 10] + NAT[n % 10] if 0 < n < 100 else sino(n)


COUNT = r'(?:개|마리|묶음|장|칸|군데|시(?!간)|번(?!호)|명|살|송이|권|자루|대|잔|가지|줄)'


def clean(raw):
    """Must match cleanTextForTts() in js/app.js: the result is the lookup key."""
    s = raw
    for a, b in (('는', '은'), ('와', '과'), ('를', '을'), ('가', '이'), ('로', '으로')): s = s.replace('○' + a, '빈칸' + b)
    s = s.replace('○', '빈칸')
    s = re.sub(r'(\d+)\s*\+\s*(\d+)', r'\1 더하기 \2', s)
    s = re.sub(r'(\d+)\s*-\s*(\d+)', r'\1 빼기 \2', s)
    s = re.sub(r'\s*\+\s*', ' 더하기 ', s)
    s = re.sub(r'\s*-\s*', ' 빼기 ', s)
    s = re.sub(r'(\d)\s*=\s*', lambda m: m[1] + ('은 ' if m[1] in '013678' else '는 '), s)
    s = re.sub(r'\s*=\s*', '는 ', s)
    s = re.sub(r'([.!?])\s*', r'\1 ', s)
    s = re.sub('[\U0001F300-\U0001FAFF\u2600-\u27BF]', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def spoken(key):
    """What the voice is asked to read: numbers and signs written out in Hangul."""
    s = key.replace('\ufe0f', '').replace('( )', '빈칸').replace('—', ',').replace('? 는', '물음표는').replace('더하기 ?', '더하기 물음표')
    s = re.sub(r'(?<=\d),(?=\d{3})', '', s)
    s = re.sub(r'(\d+)(\s?)(?=' + COUNT + ')', lambda m: native(int(m[1])) + ' ', s)
    s = re.sub(r'\d+', lambda m: sino(int(m[0])), s)
    s = re.sub(r'["“”()]', '', s)
    s = re.sub(r'\s+([,.!?])', r'\1', re.sub(r'\s+', ' ', s)).strip()
    return s if s[-1] in '.!?' else s + '.'


def name(key): return hashlib.sha1(key.encode()).hexdigest()[:16]


def texts():
    """All spoken texts, most important first: tasks and concepts, then answers and explanations."""
    main, extra = [], ['정답이에요!', '다시 해볼까요?', '안녕하세요! 오늘도 신나게 입학 준비 미션을 시작해 볼까요?']
    for d in json.loads((ROOT / 'data/curriculum.json').read_text(encoding='utf-8'))['days']:
        main += [c['text'] for c in d['concept']]
        for tasks in d['sections'].values():
            for t in tasks:
                main += t['sentences'] if t['type'] == 'read_text' else [t['target'] if t['type'] == 'trace_word' else t['prompt']]
                if t.get('explain'): extra.append(t['explain'])
    return list(dict.fromkeys(k for k in map(clean, main + extra) if k))


SAMPLE = ['고양이가 창가에 앉아요.', '수박', '100원짜리 동전이 10개 모이면 얼마일까요?', '3 + 6의 값은 얼마일까요?', '"빠르다"의 반대말은 무엇일까요?', '정답이에요!']


def batches(keys, size=6, chars=150):
    """Several texts are read in one go (short words alone sound unstable) and cut apart afterwards."""
    cur = []
    for k in keys:
        if cur and (len(cur) == size or sum(len(spoken(x)) for x in cur) + len(spoken(k)) > chars):
            yield cur
            cur = []
        cur.append(k)
    if cur: yield cur


def main():
    import subprocess
    import numpy as np, soundfile as sf
    sys.path.insert(0, str(STORY))
    import story_tts as st
    sample = '--sample' in sys.argv
    out = OUT / 'sample' if sample else OUT
    out.mkdir(parents=True, exist_ok=True)
    keys = [clean(x) for x in SAMPLE] if sample else texts()
    todo = [k for k in keys if sample or not (out / f'{name(k)}.wav').exists()]
    print(f'{len(keys)} texts, {len(todo)} to do', flush=True)
    if not todo: return
    import audition_mom
    from types import SimpleNamespace
    reader, t0, done, bad = st.Reader(), time.time(), 0, []
    voice = SimpleNamespace(name='mom')
    prompt = reader.tts.create_voice_clone_prompt(ref_audio=str(STORY / 'out/audition_mom/A_포근한엄마.wav'), ref_text=audition_mom.TEXT)

    asr = reader.asr

    def heard(*args, **kw):
        """Whisper writes numbers as digits; spell them out like the text that was read."""
        r = asr(*args, **kw)
        for c in r['chunks']:
            if re.search(r'\d', c['text']): c['text'] = spoken(c['text'].strip())
        return r

    reader.asr = heard

    def listen(on):
        """The checker (Whisper) leaves the GPU while the voice model reads: 8 GB is not enough for both."""
        dev = reader.torch.device('cuda:0' if on else 'cpu')
        asr.model.to(dev)
        asr.device = dev
        reader.torch.cuda.empty_cache()

    def generate(groups, seed):
        """Read several groups at once; returns (score, wav, sr, bounds) for each."""
        ps = [st.Passage(voice, [st.Line('say', st.NARRATOR, spoken(k)) for k in g]) for g in groups]
        lines = [f'{p.text} {st.TAIL}' for p in ps]
        listen(False)
        t = time.time()
        reader.torch.manual_seed(seed)
        wavs, sr = reader.tts.generate_voice_clone(
            text=lines, language=['Korean'] * len(lines), voice_clone_prompt=prompt * len(lines),
            temperature=.6, max_new_tokens=max(200, max(map(len, lines)) * 5))
        listen(True)
        print(f'  read {len(ps)} groups, {sum(map(len, wavs)) / sr:.0f}s of audio in {time.time() - t:.0f}s, peak {reader.torch.cuda.max_memory_reserved() / 1e9:.1f}GB', flush=True)
        res = []
        for p, w in zip(ps, wavs):
            w = np.asarray(w, dtype='float32').squeeze()
            with reader.torch.inference_mode():
                ratio, bounds = reader.align(p, w, sr)
            ok = bool(bounds) and all(e - b >= .12 for b, e in bounds) and all(x[1] <= y[0] for x, y in zip(bounds, bounds[1:]))
            res.append((ratio - (not ok), w, sr, bounds))
        print(f'  checked in {time.time() - t:.0f}s total, scores {[round(r[0], 2) for r in res]}', flush=True)
        return res

    def read(group, first=None):
        best = first
        for k in range(1, 3):
            if best and best[0] >= .85: break  # same bar as for saving
            b = generate([group], st.DEFAULT_SEED + k)[0]
            if best is None or b[0] > best[0]: best = b
        return best

    def save(group, best):
        _, wav, sr, bounds = best
        wav = st.level(wav)
        start = 0.0
        for k, (b, e) in zip(group, bounds):
            clip = wav[int(start * sr):int(min(b + .15, e) * sr)]
            loud = np.flatnonzero(np.abs(clip) > .01)
            if len(loud): clip = clip[max(0, loud[0] - int(.05 * sr)):]
            tmp = out / 'part.wav'
            sf.write(tmp, st.soften(clip, sr), sr)
            tmp.replace(out / f'{name(k)}.wav')
            start = e

    groups = list(batches(todo))
    for n in range(0, len(groups), PARALLEL):
        some = groups[n:n + PARALLEL]
        first = generate(some, st.DEFAULT_SEED)
        for group, f in zip(some, first):
            best = read(group, f)
            if best[0] >= .85:
                save(group, best)
            else:                               # one by one when the group was not read cleanly
                for k in group:
                    b = read([k])
                    if b[0] >= .75: save([k], b)
                    else: bad.append(k)
            done += len(group)
        el = time.time() - t0
        print(f'{done}/{len(todo)}  {el / 60:.1f} min, about {el / done * (len(todo) - done) / 60:.0f} left  first scores {[round(f[0], 2) for f in first]}  gpu {reader.torch.cuda.max_memory_allocated() / 1e9:.1f}GB', flush=True)
    (out / 'failed.json').write_text(json.dumps(bad, ensure_ascii=False, indent=1), encoding='utf-8')
    print('not read cleanly:', len(bad), flush=True)
    if sample: (out / 'list.txt').write_text('\n'.join(f'{name(k)} {k}' for k in keys), encoding='utf-8')


if __name__ == '__main__': main()
