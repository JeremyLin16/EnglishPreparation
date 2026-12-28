"""Read and check the listening papers in content/listening/*.txt (the format is explained at the top of b2-1.txt).
python tools/listening.py [--show]   prints problems, the length of every paper and, with --show, the phrases with their sentences"""
import collections, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
FMT = {  # (level, part): kind, questions, options
    ('B2', 1): ('mc', 8, 3), ('B2', 2): ('gap', 10, 0), ('B2', 3): ('match', 5, 8), ('B2', 4): ('mc', 7, 3),
    ('C1', 1): ('mc', 6, 3), ('C1', 2): ('gap', 8, 0), ('C1', 3): ('mc', 6, 4), ('C1', 4): ('match', 10, 8)}
RUBRIC = {
    ('B2', 1): 'You will hear people talking in eight different situations. For questions one to eight, choose the best answer, A, B or C.',
    ('B2', 2): 'For questions one to ten, complete the sentences with a word or a short phrase.',
    ('B2', 3): 'Use the letters only once. There are three extra letters which you do not need to use.',
    ('B2', 4): 'For questions one to seven, choose the best answer, A, B or C.',
    ('C1', 1): 'You will hear three different extracts. For questions one to six, choose the answer, A, B or C, which fits best according to what you hear.',
    ('C1', 2): 'For questions one to eight, complete the sentences with a word or a short phrase.',
    ('C1', 3): 'For questions one to six, choose the answer, A, B, C or D, which fits best according to what you hear.',
    ('C1', 4): 'While you listen, you must complete both tasks.'}

def norm(s): return re.sub(r'\s+', ' ', re.sub(r"[^\w' -]", ' ', s.replace('\u2019', "'").lower())).strip()
def words(s): return len(re.findall(r"[\w'-]+", s))
def sentences(s): return [x.strip() for x in re.findall(r"[^.!?]+(?:[.!?]+['\"]?(?=\s|$)|$)", s) if x.strip()]

def parse(text, name):
    sets, probs, s, part = [], [], None, None
    def bad(m): probs.append(f'{name}:{ln} {m}')
    for ln, raw in enumerate(text.splitlines(), 1):
        l = raw.strip()
        if not l or l.startswith('# '): continue
        if l.startswith('== '):
            f = [x.strip() for x in l[3:].split(' | ')]
            if len(f) != 5: bad('five fields'); continue
            s = dict(id=f[0], lv=f[1], part=int(f[2]), t=f[3], zh=f[4], kind=FMT[f[1], int(f[2])][0], intro='', who={}, parts=[], ph=[]); sets.append(s); part = None; continue
        if l.startswith('r: '): s['intro'] = l[3:]; continue
        if l.startswith('who: '): s['who'] = dict(x.strip().split(' ', 1) for x in l[5:].split(',')); continue
        m = re.match(r'o([12]?) ([A-H]) (.+)$', l)
        if m: s.setdefault('opts' + m[1], []).append(m[3]); continue
        if part is None or l.startswith('-- '):
            if l.startswith('* '): pass
            else:
                part = dict(ctx=l[3:] if l.startswith('-- ') else '', lines=[], q=[]); s['parts'].append(part)
                if l.startswith('-- '): continue
        if l.startswith('? '):
            f = l[2:].split(' @ ')
            if len(f) != 3: bad(f'question needs two @: {l[:50]}'); continue
            o = [x.strip() for x in f[0].split(' | ')]; a = [i for i, x in enumerate(o[1:]) if x.startswith('*')]
            if len(a) != 1: bad('one right option'); continue
            part['q'].append(dict(q=o[0], o=[x.lstrip('*') for x in o[1:]], a=a[0], ev=f[1].strip(), why=f[2].strip(), ln=ln)); continue
        if l.startswith('_ '):
            f = l[2:].split(' @ ')
            if len(f) != 3 or ' | ' not in f[0]: bad(f'gap: {l[:50]}'); continue
            q, a = f[0].split(' | ')
            if q.count('___') != 1: bad('one gap')
            part['q'].append(dict(q=re.sub(r'___ ([.,])', r'___\1', q.strip()), a=[x.strip() for x in a.split(' / ')], ev=f[1].strip(), why=f[2].strip(), ln=ln)); continue
        m = re.match(r'=([12]?) ([A-H]) @ (.+?) @ (.+)$', l)
        if m: part['q'].append(dict(a='ABCDEFGH'.index(m[2]), ev=m[3].strip(), why=m[4].strip(), ln=ln, **({'task': int(m[1])} if m[1] else {}))); continue
        if l.startswith('* '):
            f = [x.strip() for x in l[2:].split(' | ')]; term, _, surf = f[0].partition(' = ')
            if len(f) == 5: s['ph'].append(dict(term=term, zh=f[1], ex=f[3], exzh=f[4], surf=surf or None, ln=ln))
            elif len(f) == 3: s['ph'].append(dict(term=term, zh=f[1], ex=None, exzh=f[2], surf=surf or term, ln=ln))
            else: bad('phrase fields')
            continue
        m = re.match(r'([FM][1-6]): (.+)$', l)
        if not m: bad(f'cannot read: {l[:60]}'); continue
        part['lines'].append([m[1], m[2]])
    for s in sets:
        kind, n, k = FMT[s['lv'], s['part']]; q = [x for p in s['parts'] for x in p['q']]
        def bad(m): probs.append(f"{s['id']} {m}")
        if len(q) != n: bad(f'{len(q)} questions, want {n}')
        for p in s['parts']:
            for x in p['q']:
                hit = [i for i, l in enumerate(p['lines']) if norm(x['ev']) in norm(l[1])]
                if len(hit) != 1: bad(f"line {x['ln']}: evidence found {len(hit)} times: {x['ev']}"); continue
                x['i'] = hit[0]
                if kind == 'mc' and len(x['o']) != k: bad(f"line {x['ln']}: {len(x['o'])} options")
                if kind == 'gap':
                    if not any(re.search(r'\b' + re.escape(norm(a)) + r'\b', norm(p['lines'][hit[0]][1])) for a in x['a']): bad(f"line {x['ln']}: answer not in the evidence line: {x['a']}")
                    if any(words(a) > 3 for a in x['a']): bad(f"line {x['ln']}: long answer")
                    other = [i for i, l in enumerate(p['lines']) if i != hit[0] and re.search(r'\b' + re.escape(norm(x['a'][0])) + r'\b', norm(l[1]))]
                    if other: print(f"  note {s['id']}: '{x['a'][0]}' is also said in lines {other}")
        if kind == 'match':
            for t in ([None] if s['lv'] == 'B2' else [1, 2]):
                a = [x['a'] for x in q if x.get('task') == t]; o = s['opts' + (str(t) if t else '')]
                if len(o) != 8 or len(a) != 5 or len(set(a)) != 5: bad(f'matching task {t}: {len(o)} options, answers {a}')
        order = [x['i'] for p in s['parts'] for x in p['q'] if 'i' in x] if len(s['parts']) == 1 else []
        if order != sorted(order): bad(f'questions are not in the order of the text: {order}')
        if len(s['ph']) != 6: bad(f"{len(s['ph'])} phrases, want 6")
        for p in s['ph']:
            if p['ex'] is None:
                c = [x for pt in s['parts'] for l in pt['lines'] for x in sentences(l[1]) if norm(p['surf']) in norm(x)]
                if not c: bad(f"line {p['ln']}: phrase not in one sentence: {p['surf']}"); p['ex'] = '?'; continue
                p['ex'] = c[0]
            if p['surf']:
                i = p['ex'].lower().find(p['surf'].lower())
                if i < 0: bad(f"line {p['ln']}: form not found: {p['surf']}")
                else: p['surf'] = p['ex'][i:i + len(p['surf'])]
    return sets, probs

def load():
    sets, probs = [], []
    for f in sorted((ROOT / 'content/listening').glob('*.txt')):
        a, b = parse(f.read_text(encoding='utf8'), f.name); sets += a; probs += b
    ids = [s['id'] for s in sets]
    if len(set(ids)) != len(ids): probs.append('repeated id')
    return sets, probs

if __name__ == '__main__':
    sets, probs = load()
    for s in sets:
        w = [sum(words(l[1]) for l in p['lines']) for p in s['parts']]; a = collections.Counter(x['a'] for p in s['parts'] for x in p['q'] if isinstance(x['a'], int) and s['kind'] == 'mc')
        print(f"{s['id']} {s['lv']} P{s['part']} {s['t']}: {sum(w)} words {w if len(w) > 1 else ''} answers {[a[i] for i in range(4)] if a else ''}")
        if '--show' in sys.argv:
            for p in s['ph']: print('   ', p['term'], '|', p['zh'], '|', p['ex'], '|', p['exzh'])
    print(f"{len(sets)} papers, {sum(words(l[1]) for s in sets for p in s['parts'] for l in p['lines'])} words"); print('\n'.join(probs) or 'no problems')
