"""Synthesise clips into a cache (resumable).  python synth.py <worker> <workers>
Needs MODELS=/dir with kokoro-v1.0.onnx, voices-v1.0.bin (English) and kokoro-multi-lang-v1_1/ (Chinese)."""
import hashlib, os, pathlib, re, sys, time
import numpy as np, onnxruntime as ort
import items
M = pathlib.Path(os.environ['MODELS']); CACHE = pathlib.Path(os.environ['CACHE']); CACHE.mkdir(parents=True, exist_ok=True)
w, n = (int(sys.argv[1]), int(sys.argv[2])) if __name__ == '__main__' else (0, 1)
def key(c): return hashlib.sha1('|'.join(map(str, c[1:])).encode()).hexdigest()[:20]
def path(c): return CACHE / (key(c) + '.npy')
def norm_audio(a):
    """trim silence, fade edges, level voiced parts to about -20 dBFS"""
    a = np.asarray(a, 'f4'); env = np.convolve(np.abs(a), np.ones(240) / 240, 'same'); th = max(0.004, env.max() * 0.02); on = np.where(env > th)[0]
    if len(on): a = a[max(0, on[0] - 480):on[-1] + 960]
    fr = a[:len(a) // 480 * 480].reshape(-1, 480); rms = np.sqrt((fr ** 2).mean(1)); v = rms[rms > rms.max() * 0.1]; g = 0.1 / max(1e-4, np.sqrt((v ** 2).mean()))
    a = a * min(g, 0.97 / max(1e-4, np.abs(a).max())); k = 120; a[:k] *= np.linspace(0, 1, k); a[-k:] *= np.linspace(1, 0, k); return a.astype('f4')
def chunks(t, n=250):
    """the voice hurries through long texts, so they are read a few sentences at a time"""
    out = []
    for s in re.findall(r'[^.!?]+(?:[.!?]+"?(?=\s|$)|$)', t):
        if out and len(out[-1]) + len(s) <= n: out[-1] += s
        else: out.append(s.lstrip())
    return [x.strip() for x in out if x.strip()]
def trim(a):
    a = np.asarray(a, 'f4'); env = np.convolve(np.abs(a), np.ones(240) / 240, 'same'); on = np.where(env > max(0.004, env.max() * 0.02))[0]; return a[max(0, on[0] - 240):on[-1] + 480] if len(on) else a
if __name__ == '__main__':
    todo = [c for i, c in enumerate(items.clips()) if i % n == w and not path(c).exists()]
    print(f'worker {w}: {len(todo)} clips', flush=True)
    en = zh = None; t0 = time.time(); sec = 0
    for i, c in enumerate(sorted(todo, key=lambda c: c[1])):
        _, lang, voice, speed, text = c
        if lang == 'en':
            if en is None:
                from kokoro_onnx import Kokoro
                so = ort.SessionOptions(); so.intra_op_num_threads = max(1, os.cpu_count() // n)
                en = Kokoro.from_session(ort.InferenceSession(str(M / 'kokoro-v1.0.onnx'), so, providers=['CPUExecutionProvider']), str(M / 'voices-v1.0.bin'))
            if '*' in voice: style = sum(en.get_voice_style(p.split('*')[0]) * float(p.split('*')[1]) for p in voice.split('+'))
            else: style = en.get_voice_style(voice)
            say = lambda t: en.create(t, voice=style.astype('f4'), speed=speed, lang='en-us' if voice.startswith('a') else 'en-gb')
            if len(text) <= 300: a, sr = say(text)
            else:
                sr = 24000; l = [trim(say(t)[0]) for t in chunks(text)]; gap = np.zeros(int(sr * 0.34), 'f4'); a = np.concatenate([x for y in l for x in (y, gap)][:-1])
        else:
            if zh is None:
                import sherpa_onnx as so_
                d = str(M / 'kokoro-multi-lang-v1_1')
                zh = so_.OfflineTts(so_.OfflineTtsConfig(model=so_.OfflineTtsModelConfig(kokoro=so_.OfflineTtsKokoroModelConfig(model=d + '/model.onnx', voices=d + '/voices.bin', tokens=d + '/tokens.txt', data_dir=d + '/espeak-ng-data', dict_dir=d + '/dict', lexicon=f'{d}/lexicon-us-en.txt,{d}/lexicon-zh.txt'), num_threads=max(1, os.cpu_count() // n))))
            g = zh.generate(text, sid=int(voice[2:]), speed=speed); a, sr = np.array(g.samples, 'f4'), g.sample_rate
        assert sr == 24000
        a = norm_audio(a); sec += len(a) / sr; tmp = path(c).with_suffix('.tmp.npy'); np.save(tmp, a); os.replace(tmp, path(c))
        if i % 100 == 99: print(f'worker {w}: {i + 1}/{len(todo)} {sec / 60:.1f} min audio, RTF {(time.time() - t0) / sec:.2f}', flush=True)
    print(f'worker {w}: done, {sec / 60:.1f} min of audio in {(time.time() - t0) / 60:.1f} min', flush=True)
