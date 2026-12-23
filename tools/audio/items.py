"""What to synthesise: every line of the drama, every card (term, example, Chinese prompt) and the spoken cues."""
import json, pathlib, re, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import story
from spans import spans

# speaker -> (voice or blend, base speed)
CAST = {
    'N': ('bf_emma', 0.97), 'T': ('bm_fable', 0.97), 'M': ('af_heart', 0.98), 'I': ('bm_george', 0.92), 'R': ('bf_isabella', 0.92),
    'D': ('am_michael', 1.0), 'C': ('bf_alice*.6+bf_emma*.4', 0.97), 'G': ('bf_lily*.6+bf_emma*.4', 0.97), 'H': ('bf_isabella*.5+bf_alice*.5', 0.95),
    'B': ('bm_lewis', 0.97), 'O': ('bf_alice*.5+af_bella*.5', 0.95), 'J': ('bm_daniel', 0.98), 'A': ('bf_alice*.8+bf_isabella*.2', 0.95),
    'P1': ('bf_lily', 0.97), 'P2': ('bm_daniel', 0.97), 'P3': ('af_bella', 0.98), 'P4': ('bm_george', 0.92), 'P5': ('bf_isabella', 0.95),
    'V1': ('bf_isabella*.6+bf_lily*.4', 0.95), 'V2': ('bm_lewis', 0.95), 'V3': ('bm_daniel', 0.97), 'V4': ('bf_alice', 0.97),
}
CARD_VOICES = ['bf_emma', 'bm_george', 'af_heart', 'bm_fable']   # accents rotate so no single voice becomes a crutch
CUES = {
    'recall': '先复习。听到中文，马上用英语说出来。', 'listen': '新的一集。先完整听一遍，不用每个词都听懂。', 'phrases': '这一集的重点短语。',
    'shadow': '跟读。听一句，跟着说一句。', 'again': '最后，再完整听一遍。', 'review_ep': '先重听上一集。', 'end': '到站了。打开手机，标出刚才没想起来的短语。',
}

def tts_en(t):
    for a, b in (('8:10', 'eight ten'), ('17:42', 'seventeen forty-two'), ('Norwich', 'Norridge'), ('…', ', '), ('’', "'"), ('“', '"'), ('”', '"')): t = t.replace(a, b)
    return t

def tts_term(t):
    t = re.sub(r'\(.*?\)', '', t).replace('...', ',').replace('…', ','); return re.sub(r'\s+,', ',', re.sub(r'\s+', ' ', t)).strip(' ,')

def tts_zh(t):
    t = t.split(' · ')[0]; t = re.sub(r'（.*?）', '', t); t = re.sub(r'[（）]', '', t); t = re.sub(r'…+|\.\.\.|-', '，', t).replace('/', '，').replace('；', '，')
    t = re.sub(r'，+', '，', t).strip('， '); return t or '。'

def v1_decks():
    src = "const fs=require('fs'),vm=require('vm');const c={};vm.createContext(c);let s='';for(const f of ['wordlist','vocab'])s+=fs.readFileSync(process.argv[1]+'/'+f+'.js','utf8')+'\\n';s+=';globalThis.o=JSON.stringify(VOCAB.filter(d=>d.items.length<1000).map(d=>({id:d.id,name:d.name,items:d.items})))';vm.runInContext(s,c);console.log(c.o)"
    legacy = ROOT / 'content/legacy' if (ROOT / 'content/legacy/vocab.js').exists() else ROOT / 'js/data'
    return json.loads(subprocess.run(['node', '-e', src, str(legacy)], capture_output=True, text=True, check=True).stdout)

def cards():
    """[{id, deck, term, pos, zh, ex, exzh, lv, line?}] - ids of the v1 decks are kept so review history survives."""
    out, zhs, cur = [], {}, None
    for l in (ROOT / 'content/cards/exzh.txt').read_text(encoding='utf8').splitlines():
        if l.startswith('## '): cur = l[3:].strip(); zhs[cur] = []
        elif l.strip(): zhs[cur].append(l.strip())
    for d in v1_decks():
        assert len(d['items']) == len(zhs[d['id']]), d['id']
        for i, x in enumerate(d['items']):
            out.append(dict(id=f"{d['id']}:{i}", deck=d['id'], term=x[0], pos=x[1], zh=x[2], ex=x[3], exzh=zhs[d['id']][i], lv='C1' if d['id'] == 'c1' else 'B2'))
    topic = ''
    n = 0
    for l in (ROOT / 'content/cards/functions.txt').read_text(encoding='utf8').splitlines():
        if l.startswith('## '): topic = l[3:].strip(); continue
        if not l.strip() or l.startswith('#'): continue
        term, zh, ex, exzh, lv = [x.strip() for x in l.split(' | ')]
        term, _, surf = term.partition(' = ')
        out.append(dict(id=f'fn:{n}', deck='fn', term=term, pos='', zh=zh, ex=ex, exzh=exzh, lv=lv, topic=topic, surf=surf or None)); n += 1
    eps, probs = story.load(); assert not probs, probs
    for e in eps:
        for i, p in enumerate(e['ph']):
            l = e['lines'][p['i']]
            out.append(dict(id=f"s{e['id']}:{i}", deck='s' + e['id'], term=p['term'], pos='', zh=p['zh'], ex=l[1], exzh=l[2], lv=e['lv'], line=p['i'], surf=p['surf']))
    for c in out:
        c['sp'] = spans(c['term'], c['ex'], c.pop('surf', None) or SURF.get(c['id']))
    return out

# word-family cards test the derived form (exam Part 3), so the gap is that form rather than the headword
WFAM = 'succeeded indecisive unable reliable economical competitive creativity development unbelievably explanation knowledge realistic additional preferable independent response dangerous strength widely length height depth childhood friendship unemployment agreement satisfaction imagination permission persuade admire attracts communication describe destroyed pronounce original industrial sensible'.split()
SURF = {f'wfam:{i}': w for i, w in enumerate(WFAM)}

def outputs():
    """speaking task per episode: {ep: (question, zh, [phrase index], model answer, zh)}"""
    eps, _ = story.load(); idx = {e['id']: {p['term']: i for i, p in enumerate(e['ph'])} for e in eps}; out = {}
    for l in (ROOT / 'content/story/output.txt').read_text(encoding='utf8').splitlines():
        if not l.strip() or l.startswith('#'): continue
        e, q, qz, use, m, mz = [x.strip() for x in l.split(' | ')]
        out[e] = (q, qz, [idx[e][u.strip()] for u in use.split(';')], m, mz)
    return out

def clips():
    """[(key, lang, voice, speed, text)]"""
    out = []
    eps, _ = story.load()
    for e in eps:
        k = 0.95 if e['lv'] == 'B2' else 1.02
        for i, (spk, en, _) in enumerate(e['lines']):
            v, s = CAST[spk]; out.append((f"s{e['id']}/{i}", 'en', v, round(s * k, 3), tts_en(en)))
    for n, c in enumerate(cards()):
        story_card = c['deck'][0] == 's' and c['deck'][1:].isdigit()
        v = 'bf_emma' if story_card else CARD_VOICES[n % 4]
        out.append((f"c/{c['id']}/t", 'en', v, 0.9, tts_en(tts_term(c['term']))))
        if not story_card: out.append((f"c/{c['id']}/x", 'en', v, 0.95, tts_en(c['ex'])))
        out.append((f"c/{c['id']}/z", 'zh', 'zh3', 1.05, tts_zh(c['zh'])))
    for k, t in CUES.items(): out.append((f'cue/{k}', 'zh', 'zh3', 1.0, t))
    for e, (q, _, _, m, _) in outputs().items():
        out.append((f'o/{e}/q', 'en', 'af_heart', 0.95, tts_en(q))); out.append((f'o/{e}/m', 'en', 'bm_fable' if int(e) % 2 else 'bf_emma', 0.95, tts_en(m)))
    """short words that came out unclear the first time get another voice, speed or punctuation (see retake.py)"""
    better = json.loads((ROOT / 'tools/audio/retakes.json').read_text(encoding='utf8'))
    return [(k, lang, *better[k]) if k in better else (k, lang, v, s, t) for k, lang, v, s, t in out]

if __name__ == '__main__':
    cs = clips(); print(len(cs), 'clips', sum(c[1] == 'en' for c in cs), 'en', sum(c[1] == 'zh' for c in cs), 'zh', '| cards', len(cards()))
    for c in cs[::233]: print(c)
