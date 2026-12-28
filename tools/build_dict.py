"""Offline word look-up: every word that occurs in the course plus the common words of English, from ECDICT (MIT licence).
Usage: python3 -I tools/build_dict.py <ecdict.csv>  → data/dict.json   {word: [phonetic, Chinese gloss]} + irregular forms"""
import csv, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent; D = ROOT / 'data'; csv.field_size_limit(10 ** 9)
text = ' '.join((D / f).read_text(encoding='utf8') for f in ('story.json', 'cards.json', 'grammar.json', 'uoe.json', 'reading.json', 'writing.json', 'speaking.json', 'tests.json', 'lists.json', 'listening.json'))
used = {w.lower() for w in re.findall(r"[A-Za-z][a-z]+(?:'[a-z]+)?", text.replace('’', "'"))}
rows, forms = {}, {}
for r in csv.DictReader(open(sys.argv[1], encoding='utf8')):
    w = r['word']
    if re.fullmatch(r"[A-Z][a-z]+", w) and w.lower() in used and w.lower() not in rows: w = w.lower()
    if not re.fullmatch(r"[a-z][a-z'-]*", w) or not r['translation'] or (w in rows and r['word'] != w): continue
    rank = min([int(x) for x in (r['bnc'], r['frq']) if x and x != '0'] or [10 ** 9]); rows[w] = (rank, r['phonetic'], r['translation'], r['exchange'])
    m = re.search(r'(?:^|/)0:([a-z\'-]+)', r['exchange'])
    if m and m.group(1) != w: forms[w] = m.group(1)
def guess(w):          # the same rules as app/screens/words.js
    out = [w]
    for a, b in ((r"'s$", ''), (r'ies$', 'y'), (r'es$', ''), (r's$', ''), (r'ied$', 'y'), (r'ed$', ''), (r'd$', ''), (r'ing$', ''), (r'ing$', 'e'), (r'er$', ''), (r'r$', ''), (r'est$', ''), (r'st$', ''), (r'ier$', 'y'), (r'iest$', 'y')):
        if re.search(a, w): x = re.sub(a, b, w); out.append(x); out.append(re.sub(r'([bdgklmnprt])\1$', r'\1', x))
    return out
def gloss(t):
    raw = [re.sub(r'^\[[^\]]+\]\s*', '', re.sub(r'\s+', ' ', x).strip()) for x in t.replace('\\n', '\n').split('\n')]
    ls = [re.sub(r'\s+', ' ', x).strip() for x in t.replace('\\n', '\n').split('\n')]; ls = [x for x in ls if x and not re.match(r'\[(网络|医|化|计|经|机|电|法|地质|建|矿|纺|军|航|力|数|物|生|农|体|音|天|俚|复数|人名|地名)', x) and '人名' not in x and '姓氏' not in x]
    out = []; ls = ls or [x for x in raw if x][:1]
    for x in ls[:3]:
        m = re.match(r'((?:[a-z]+\.\s*(?:&\s*)?)+)?(.*)', x); parts = [p.strip() for p in re.split(r'[,，;；]', m.group(2)) if p.strip()]; keep = []
        for p in parts:
            if len(''.join(keep)) + len(p) > 16 and keep: break
            keep.append(p)
        if keep: out.append((m.group(1) or '').replace('vt.', 'v.').replace('vi.', 'v.').strip() + ' ' + '，'.join(keep))
    return '；'.join(dict.fromkeys(x.strip() for x in out[:2]))
INFLECTED = re.compile(r"^\[|^([a-z]+\.\s*)?[a-z'-]+\s*的(过去式|过去分词|现在分词|复数|名词复数|第三人称|比较级|最高级)|的(比较级|最高级)[）)]?$")
ASIDE = re.compile(r'[（(][^（）()]*(复数|过去式|分词|第三人称|单数|比较级|最高级)[^（）()]*[）)]')
def rank(w): return rows[w][0] if rows[w][0] < 10 ** 9 or w not in forms or forms[w] not in rows else rows[forms[w]][0] * 3
want = {w for w in used if w in rows} | {w for w in rows if rank(w) <= 8000} | {forms[w] for w in used if w in forms}
out, irr = {}, {}
for w in sorted(w for w in want if w in rows):
    base = forms.get(w)
    if base and base in rows and base != w:          # "walked" needs no entry of its own; "stranger" and "glasses" do, because they mean something else
        own = [ASIDE.sub('', x) for x in re.split(r'\\n|\n', rows[w][2]) if x and '等于' not in x and not INFLECTED.search(ASIDE.sub('', x))]
        if not own: continue
        if base in guess(w) and rows[w][0] > 2500:
            han = set(re.findall(r'[\u4e00-\u9fff]', ''.join(own)))
            if len(han & set(rows[base][2])) >= 0.75 * len(han): continue
    g = gloss(ASIDE.sub('', rows[w][2]))
    if g: out[w] = [rows[w][1].replace('ә', 'ə').replace('ɒ:', 'ɔː').replace(':', 'ː').replace("'", 'ˈ').replace(',', 'ˌ'), g]
# every inflected form that the simple ending rules would send to the wrong word (cared → car) or to none (feet)
family = {f: b for f, b in forms.items() if b in out}
for b in out:
    for f in re.findall(r"(?:^|/)[pdi3rts]:([a-z'-]+)", rows[b][3]): family.setdefault(f, b)
for f, b in sorted(family.items()):
    if f not in out and f != b and next((x for x in guess(f) if x in out), None) != b: irr[f] = b
(D / 'dict.json').write_text(json.dumps(dict(w=out, f=irr), ensure_ascii=False, separators=(',', ':')), encoding='utf8')
miss = [w for w in used if w not in out and w not in irr and not any(x in out for x in guess(w))]
print(len(out), 'words,', len(irr), 'irregular forms,', (D / 'dict.json').stat().st_size // 1024, 'KB; used but missing:', len(miss), sorted(miss)[:60])
