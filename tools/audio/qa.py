"""Listen to every English clip exactly as the app cuts it (byte ranges of the final MP3 files) and compare what a speech
recogniser hears with the text. Usage: MODELS=... python qa.py <worker> <workers> [prefix]   prints the clips worth a second look
(x: = the phrases of the texts, l/ = every sentence of the listening papers)."""
import io, json, os, pathlib, re, sys, difflib
import numpy as np, soundfile as sf, sherpa_onnx
import items
w, n = int(sys.argv[1]), int(sys.argv[2]); M = pathlib.Path(os.environ['MODELS']) / 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8'; R = items.ROOT
rec = sherpa_onnx.OfflineRecognizer.from_transducer(str(M / 'encoder.int8.onnx'), str(M / 'decoder.int8.onnx'), str(M / 'joiner.int8.onnx'), str(M / 'tokens.txt'), model_type='nemo_transducer', num_threads=1)
story, cards, lis = (json.loads((R / f'data/{f}.json').read_text(encoding='utf8')) for f in ('story', 'cards', 'listening')); files = {}
def cut(ref):
    p, f, k = ref
    if p not in files: files[p] = (R / f'audio/{p}.mp3').read_bytes()
    a, sr = sf.read(io.BytesIO(files[p][f * 120:(f + k) * 120]), dtype='float32'); return a, sr
todo = [(f"s{e['id']}/{i}", ['s' + e['id'], l[3], l[4]], l[1]) for e in story for i, l in enumerate(e['lines'])]
todo += [(f"o{e['id']}/{k}", e['out'][k + 'a'], e['out']['q' if k == 'q' else 'm']) for e in story for k in 'qm']
todo += [(c['i'] + '/t', c['a'][0], c['t']) for c in cards['cards']] + [(c['i'] + '/x', c['a'][1], c['x']) for c in cards['cards'] if 'e' not in c]
todo += [(f"l/{x['id']}/{i}/{j}/{k}", ['l-' + x['id'], s[1], s[2]], s[0]) for x in lis['papers'] for i, y in enumerate(x['parts']) for j, l in enumerate(y['lines']) for k, s in enumerate(l[1])]
todo += [(f"l/{x['id']}/{i}/c", ['l-' + x['id'], *y['c']], y['ctx']) for x in lis['papers'] for i, y in enumerate(x['parts']) if 'c' in y]
if len(sys.argv) > 3: todo = [t for t in todo if t[0].startswith(sys.argv[3])]
NUM = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '12': 'twelve', '14': 'fourteen', '20': 'twenty', '30': 'thirty'}
def norm(t):
    t = items.tts_en(t).lower().replace('’', "'").replace('-', ' '); t = re.sub(r"\b(\w+)'(s|re|ve|ll|d|m)\b", r"\1 \2", t).replace("n't", ' nt'); return [NUM.get(x, x) for x in re.findall(r"[a-z0-9]+", t)]
bad = done = 0
for k, ref, text in todo[w::n]:
    a, sr = cut(ref); st = rec.create_stream(); st.accept_waveform(sr, np.concatenate([a, np.zeros(int(sr * .4), 'f4')])); rec.decode_stream(st); got = st.result.text; A, B = norm(text), norm(got); done += 1
    r = difflib.SequenceMatcher(None, ''.join(A), ''.join(B)).ratio(); lead = np.abs(a[:int(.03 * sr)]).max(); peak = np.abs(a).max()
    if r < (0.8 if len(A) < 4 else 0.9) or peak < .05: bad += 1; print(f'{r:.2f} {k}\n     text {text}\n     hear {got}', flush=True)
    if lead > .12 * peak: print(f'cut? {k} starts at {lead / peak:.2f} of its peak', flush=True)
print(f'worker {w}: {done} clips, {bad} to check', flush=True)
