"""Second takes for very short clips that a recogniser misheard: try other voices, speeds and punctuation, keep the clearest.
Usage: MODELS=... python retake.py <worker> <workers> <file with keys>   prints one JSON line per key"""
import difflib, json, os, pathlib, re, subprocess, sys
import numpy as np, onnxruntime as ort, sherpa_onnx
from kokoro_onnx import Kokoro
import items, synth
w, n = int(sys.argv[1]), int(sys.argv[2]); M = pathlib.Path(os.environ['MODELS']); keys = pathlib.Path(sys.argv[3]).read_text().split()[w::n]
P, V = M / 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8', M / 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17'
ears = [sherpa_onnx.OfflineRecognizer.from_transducer(str(P / 'encoder.int8.onnx'), str(P / 'decoder.int8.onnx'), str(P / 'joiner.int8.onnx'), str(P / 'tokens.txt'), model_type='nemo_transducer', num_threads=1),
        sherpa_onnx.OfflineRecognizer.from_sense_voice(model=str(V / 'model.int8.onnx'), tokens=str(V / 'tokens.txt'), language='en', num_threads=1, use_itn=False)]
so = ort.SessionOptions(); so.intra_op_num_threads = 1
tts = Kokoro.from_session(ort.InferenceSession(str(M / 'kokoro-v1.0.onnx'), so, providers=['CPUExecutionProvider']), str(M / 'voices-v1.0.bin'))
def ipa(t): return re.sub(r"[ˈˌː\s,.!?-]", '', subprocess.run(['espeak-ng', '-q', '--ipa', '-v', 'en-gb', re.sub(r'[^\w\s\'-]', '', t)], capture_output=True, text=True).stdout)
def hear(a):
    out = []; x = np.concatenate([np.zeros(4800, 'f4'), a, np.zeros(9600, 'f4')])
    for r in ears: s = r.create_stream(); s.accept_waveform(24000, x); r.decode_stream(s); out.append(re.sub(r'<\|.*?\|>', '', s.result.text).strip())
    return out
clips = {c[0]: c for c in items.clips()}
for k in keys:
    _, _, voice, speed, text = clips[k]; want = ipa(text); best = None; base = text.rstrip('.')
    takes = [(voice, speed, text)] + [(v, s, t) for t in (base + '.', base.capitalize() + '!') for s in (0.85, 0.95) for v in ('bf_emma', 'bm_george', 'af_heart', 'am_michael', 'bf_alice', 'bm_daniel')]
    for i, (v, s, t) in enumerate(takes):
        a, sr = tts.create(t, voice=tts.get_voice_style(v).astype('f4'), speed=s, lang='en-us' if v[0] == 'a' else 'en-gb'); a = synth.norm_audio(a); got = hear(a)
        r = [difflib.SequenceMatcher(None, want, ipa(g)).ratio() for g in got]; score = min(r) * 0.6 + max(r) * 0.4
        if i == 0: first = score
        if best is None or score > best[0] + 0.02: best = (score, v, s, t, got)
        if best[0] > 0.97 and (i == 0 or i >= 3): break
    print(json.dumps(dict(k=k, was=round(first, 2), now=round(best[0], 2), take=None if best[1:4] == (voice, speed, text) else list(best[1:4]), hear=best[4]), ensure_ascii=False), flush=True)
