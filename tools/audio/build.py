"""Join the synthesised clips into frame-aligned MP3 files and write data/story.json + data/cards.json.

Every file is 24 kHz mono, constant 40 kbit/s, no bit reservoir, no header frame: each frame is exactly 120 bytes = 24 ms.
So a clip is just (file, first frame, number of frames), and the app can cut and join clips byte by byte on the phone.
Usage: CACHE=... python build.py [--data | --draft]
  --data   only rewrite the JSON files (text changed, sound did not)
  --draft  no audio yet: made-up offsets"""
import hashlib, json, os, pathlib, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import items, story
CACHE = pathlib.Path(os.environ.get('CACHE', '.'))
def clip_path(c): return CACHE / (hashlib.sha1('|'.join(map(str, c[1:])).encode()).hexdigest()[:20] + '.npy')   # same key as synth.py
SR, F, FB = 24000, 576, 120
AUDIO, DATA = items.ROOT / 'audio', items.ROOT / 'data'
draft, data = '--draft' in sys.argv, '--data' in sys.argv
allclips = {c[0]: c for c in items.clips()}

def curly(x):
    """typographic quotes in everything that is shown; one character for one, so phrase positions stay valid"""
    if isinstance(x, str): return re.sub(r"(^|[\s(\[\u2014-])'(?=\w)", '\\1\u2018', re.sub(r'(^|[\s(\[\u2014-])"', '\\1\u201c', x)).replace('"', '\u201d').replace("'", '\u2019')
    if isinstance(x, list): return [curly(y) for y in x]
    return {k: v if k in ('i', 'id', 'deck', 'k', 'kind', 'sizes', 'cues', 'quiet', 'vers') else curly(v) for k, v in x.items()} if isinstance(x, dict) else x

def sil(sec): return np.zeros(int(round(sec * SR / F)) * F, 'f4')
def pad(a): return np.pad(a, (0, -len(a) % F))
def encode(track, out):
    with tempfile.TemporaryDirectory() as d:
        import soundfile as sf
        sf.write(f'{d}/a.wav', np.concatenate([track, np.zeros(F * 4, 'f4')]), SR, subtype='PCM_16')
        subprocess.run(['lame', '--quiet', '--cbr', '-b', '40', '--nores', '-t', '--noreplaygain', '-m', 'm', '-q', '0', f'{d}/a.wav', str(out)], check=True)
    b = out.read_bytes(); assert len(b) % FB == 0 and all(b[i] == 0xFF and b[i + 1] >= 0xE0 for i in range(0, len(b), FB)), out
    return len(b) // FB

class Pack:
    def __init__(self, name): self.name, self.parts, self.at = name, [], 0
    def add(self, a): a = pad(a); f, n = self.at, len(a) // F; self.parts.append(a); self.at += n; return f, n
    def clip(self, key, lead=0.06, tail=0.10):
        """returns [pack, first frame, frames]"""
        if draft: return [self.name, 0, 60]
        self.add(sil(lead)); a = np.load(clip_path(allclips[key])); f, n = self.add(np.concatenate([a, np.zeros(int(tail * SR), 'f4')]))
        return [self.name, f, n + 2]
    def save(self):
        """encode in the background; returns the number of frames (the encoder adds its own delay frames)"""
        if draft or not self.parts: return 0
        if data: return self.at + 4
        jobs.append(pool.submit(encode, np.concatenate(self.parts), AUDIO / f'{self.name}.mp3')); return self.at + 4

pool, jobs = ThreadPoolExecutor(4), []
AUDIO.mkdir(exist_ok=True); DATA.mkdir(exist_ok=True)
eps, probs = story.load(); assert not probs
outs, total, lines_at, S = items.outputs(), 0, {}, []
opack = Pack('says')
for e in eps:
    p = Pack('s' + e['id']); p.add(sil(0.36)); L = []
    for i, (spk, en, zh) in enumerate(e['lines']):
        f, n = (15 + i * 120, 100)
        if not draft: f, n = p.add(np.load(clip_path(allclips[f"s{e['id']}/{i}"])))
        L.append([spk, en, zh, f, n + 2]); lines_at[(e['id'], i)] = ['s' + e['id'], f, n + 2]
        if i + 1 < len(e['lines']):
            nx = e['lines'][i + 1][0]; p.add(sil(0.30 if nx != spk and len(e['lines']) > 1 and e['kind'] != 'match' else 0.62 if nx != spk else 0.40))
    p.add(sil(0.7)); frames = p.save() or 30 + 120 * len(L); total += frames
    q, qz, use, m, mz = outs[e['id']]
    S.append(dict(id=e['id'], lv=e['lv'], t=e['t'], zh=e['zh'], g=e['g'], note=e['note'], kind=e['kind'], sp={k: story.SPEAKERS[k] for k in dict.fromkeys(l[0] for l in e['lines'])},
                  lines=L, q=e['q'], extra=e.get('extra'), out=dict(q=q, zh=qz, use=use, m=m, mzh=mz, qa=opack.clip(f"o/{e['id']}/q"), ma=opack.clip(f"o/{e['id']}/m")), frames=frames))
total += opack.save()
packs, C = {}, []
for c in items.cards():
    st = c['deck'][0] == 's' and c['deck'][1:].isdigit()
    name = f"c-story{(int(c['deck'][1:]) - 1) // 8 + 1}" if st else 'c-' + c['deck']; p = packs.setdefault(name, Pack(name)); k = f"c/{c['id']}/"
    a = [p.clip(k + 't'), lines_at[(c['deck'][1:], c['line'])] if st else p.clip(k + 'x'), p.clip(k + 'z')]
    o = dict(i=c['id'], t=c['term'], z=c['zh'], x=c['ex'], y=c['exzh'], l=c['lv'], s=c['sp'], a=a)
    if c['pos']: o['p'] = c['pos']
    if c.get('topic'): o['o'] = c['topic']
    if st: o['e'] = [int(c['deck'][1:]), c['line']]
    C.append(o)
cue = Pack('cue'); quiet = cue.add(sil(2.0)); cues = {k: cue.clip('cue/' + k) for k in items.CUES}; packs['cue'] = cue
for p in packs.values(): total += p.save()
frames_made = sum(j.result() for j in jobs); assert draft or data or 0 <= frames_made - total <= 4 * len(jobs), (frames_made, total)
vers = {f.stem: hashlib.sha1(f.read_bytes()).hexdigest()[:8] for f in sorted(AUDIO.glob('*.mp3'))}
sizes = {f.stem: f.stat().st_size for f in sorted(AUDIO.glob('*.mp3'))}
(DATA / 'story.json').write_text(json.dumps(curly(S), ensure_ascii=False, separators=(',', ':')), encoding='utf8')
(DATA / 'cards.json').write_text(json.dumps(curly(dict(cards=C, cues=cues, quiet=['cue', 20], sizes=sizes, vers=vers)), ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print(f'{len(S)} episodes, {len(C)} cards, {total * 0.024 / 60:.1f} min, {sum(sizes.values()) / 1e6:.1f} MB in {len(sizes)} files; story.json {(DATA / "story.json").stat().st_size // 1024} KB, cards.json {(DATA / "cards.json").stat().st_size // 1024} KB')
