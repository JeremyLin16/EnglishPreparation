"""Check every Chinese prompt with a recogniser, sound by sound (pinyin), and find a clearer take for the ones it misheard.
Usage: MODELS=... CACHE=... python retake_zh.py [--fix] [keys, e.g. c/x:r03-2/z]    needs pypinyin
  without --fix it only lists them; with --fix it adds the better takes to retakes.json (then run synth.py and build.py)"""
import json, os, pathlib, re, sys
import numpy as np, sherpa_onnx
from pypinyin import lazy_pinyin
import items, synth
M = pathlib.Path(os.environ['MODELS']); V, K = M / 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17', M / 'kokoro-multi-lang-v1_1'
ear = sherpa_onnx.OfflineRecognizer.from_sense_voice(model=str(V / 'model.int8.onnx'), tokens=str(V / 'tokens.txt'), language='zh', num_threads=2, use_itn=False)
def han(t): return ''.join(re.findall(r'[\u4e00-\u9fff]', t))
def sounds(t):
    """syllables without tones; 地 after an adverb is 'de', in a noun 'di'"""
    return lazy_pinyin(han(re.sub(r'(?<!栖息)(?<!目的)地(?=[，。]|$)', '的', t)))
def hear(a):
    s = ear.create_stream(); s.accept_waveform(24000, np.concatenate([np.zeros(4800, 'f4'), a, np.zeros(7200, 'f4')])); ear.decode_stream(s); return s.result.text
todo, only = [], [a for a in sys.argv[1:] if a[0] != '-']
for c in items.clips():
    if c[1] != 'zh' or only and c[0] not in only: continue
    got = hear(np.load(synth.path(c))); want = items.SAY.get(c[4], c[4])
    if sounds(got) != sounds(want): todo.append((c, got)); print(f'{c[0]:16} {c[4]} -> {got}', flush=True)
print(len(todo), 'to check')
if '--fix' in sys.argv:
    so, d = sherpa_onnx, str(K); f = items.ROOT / 'tools/audio/retakes.json'; better = json.loads(f.read_text(encoding='utf8'))
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d + '/model.onnx', voices=d + '/voices.bin', tokens=d + '/tokens.txt', data_dir=d + '/espeak-ng-data', dict_dir=d + '/dict', lexicon=f'{d}/lexicon-us-en.txt,{d}/lexicon-zh.txt'), num_threads=3, provider='cpu')))
    for (k, _, voice, speed, text), got in todo:
        want, take = sounds(text), None
        for v, s, t in [(v, s, t) for v in ('zh3', 'zh10', 'zh20', 'zh30', 'zh60') for t in (text, text + '。', '，' + text + '。') for s in (0.95, 0.85, 1.1)]:
            g = tts.generate(t, sid=int(v[2:]), speed=s); h = hear(synth.norm_audio(np.array(g.samples, 'f4')))
            if sounds(h) == want: take = [v, s, t]; break
        print(f'{k:16} {text}', '->', take or 'nothing better', flush=True)
        if take: better[k] = take
    f.write_text(json.dumps(better, ensure_ascii=False, indent=0), encoding='utf8')
