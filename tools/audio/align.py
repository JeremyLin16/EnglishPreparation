"""Find out when every sentence of the listening papers starts, so the app can replay one sentence and mark it while it is spoken.
A speech recogniser gives the time of every word; the words are matched with the script and the cut goes into the pause before the sentence.
Usage: MODELS=... CACHE=... python align.py <worker> <workers> [prefix]   then   python align.py join   → sentences.json {clip: [start of sentence 2, 3, …]}
(with a prefix only those lines are done again, for example l/lb4b/0/11)"""
import difflib, hashlib, json, os, pathlib, re, sys
import numpy as np
import items, listening
HERE = pathlib.Path(__file__).parent; CACHE = pathlib.Path(os.environ.get('CACHE', '.')); SR = 24000
def clip_path(c): return CACHE / (hashlib.sha1('|'.join(map(str, c[1:])).encode()).hexdigest()[:20] + '.npy')   # same key as synth.py

def pieces(text):
    """sentences of a line; one or two words on their own ("No, no.") stay with their neighbour"""
    out = []
    for s in listening.sentences(text):
        if out and (listening.words(out[-1]) < 3 or listening.words(s) < 3 and len(out[-1]) < 90): out[-1] += ' ' + s
        else: out.append(s)
    if len(out) > 1 and listening.words(out[-1]) < 3: last = out.pop(); out[-1] += ' ' + last
    assert ' '.join(out) == re.sub(r'\s+', ' ', text).strip(), text
    return out

def lines():
    out = []
    for s in listening.load()[0]:
        for i, p in enumerate(s['parts']):
            for j, (_, t) in enumerate(p['lines']): out.append((f"l/{s['id']}/{i}/{j}", pieces(t)))
    return out

def quiet_point(a, t, back=0.55, ahead=0.12):
    """the middle of the longest pause shortly before second t"""
    lo, hi = max(0, int((t - back) * SR)), min(len(a), int((t + ahead) * SR)); w = 240; x = a[lo:hi]; k = len(x) // w
    if k < 4: return t
    e = np.sqrt((x[:k * w].reshape(k, w) ** 2).mean(1)); th = max(0.004, 0.02 * np.abs(a).max()); best = (0, None); i = 0
    while i < k:
        if e[i] < th:
            j = i
            while j < k and e[j] < th: j += 1
            if j - i > best[0]: best = (j - i, (i + j) / 2)
            i = j
        else: i += 1
    m = best[1] if best[1] is not None and best[0] >= 4 else int(np.argmin(e)) + 0.5
    return (lo + m * w) / SR

def main(w, n):
    import sherpa_onnx
    M = pathlib.Path(os.environ['MODELS']) / 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8'
    rec = sherpa_onnx.OfflineRecognizer.from_transducer(str(M / 'encoder.int8.onnx'), str(M / 'decoder.int8.onnx'), str(M / 'joiner.int8.onnx'), str(M / 'tokens.txt'), model_type='nemo_transducer', num_threads=1)
    clip = {c[0]: c for c in items.clips()}; out = {}
    for key, ss in [l for l in lines() if l[0].startswith((sys.argv[3:] or ['l/'])[0])][w::n]:
        if len(ss) == 1: out[key] = []; continue
        a = np.load(clip_path(clip[key])).astype('f4'); st = rec.create_stream(); st.accept_waveform(SR, np.concatenate([a, np.zeros(SR // 3, 'f4')])); rec.decode_stream(st); r = st.result
        hyp, at = '', []
        for tok, t in zip(r.tokens, r.timestamps):
            for c in re.sub(r'[^a-z0-9]', '', tok.lower()): hyp += c; at.append(t)
        ref, starts = '', []
        for s in ss: starts.append(len(ref)); ref += re.sub(r'[^a-z0-9]', '', items.tts_line(s).lower())
        m = {}
        for b in difflib.SequenceMatcher(None, ref, hyp, autojunk=False).get_matching_blocks():
            for k in range(b.size): m[b.a + k] = b.b + k
        cuts = []
        for q in starts[1:]:
            k = next((q + d for d in range(0, 25) if q + d in m), None)
            if k is None: print('no match', key, ref[q:q + 20]); cuts.append(None); continue
            cuts.append(round(quiet_point(a, at[m[k]] - 0.055 * (k - q)), 3))
        ok = all(c is not None for c in cuts) and all(y - x > 0.3 for x, y in zip([0] + cuts, cuts + [len(a) / SR]))
        if not ok: print('check', key, cuts, round(len(a) / SR, 2))
        out[key] = cuts
    (HERE / f'sentences.{w}.json').write_text(json.dumps(out))

if __name__ == '__main__':
    if sys.argv[1] == 'join':
        old = HERE / 'sentences.json'; want = dict(lines()); out = {k: v for k, v in json.loads(old.read_text()).items() if k in want} if old.exists() else {}
        for f in sorted(HERE.glob('sentences.[0-9]*.json')): out.update(json.loads(f.read_text())); f.unlink()
        assert set(out) == set(want), set(out) ^ set(want); assert all(len(out[k]) == len(want[k]) - 1 for k in want)
        (HERE / 'sentences.json').write_text('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(out[k])}' for k in want) + '\n}\n'); print(len(out), 'lines,', sum(map(len, out.values())) + len(out), 'sentences')
    else: main(int(sys.argv[1]), int(sys.argv[2]))
