"""Locate a phrase inside its example sentence, allowing inflection and separable phrasal verbs.
spans('sort out', "I'll sort it out.") -> [(5, 9), (13, 16)]"""
import re
IRR = {'be': "is are was were been being am 's 're 'm be", 'have': "has had having 've have 'd", 'do': 'does did done doing do', 'make': 'made making makes', 'take': 'took taken taking takes',
       'get': 'got getting gets gotten', 'keep': 'kept keeping keeps', 'give': 'gave given giving gives', 'go': 'went gone going goes', 'come': 'came coming comes', 'run': 'ran running runs',
       'put': 'putting puts', 'set': 'setting sets', 'cut': 'cutting cuts', 'lose': 'lost losing', 'catch': 'caught', 'hold': 'held', 'find': 'found', 'fall': 'fell fallen', 'break': 'broke broken',
       'bear': 'bore borne', 'spend': 'spent', 'tell': 'told', 'bring': 'brought', 'beat': 'beating', 'hit': 'hitting', 'shed': 'sheds', 'stand': 'stood', 'blow': 'blew', 'wear': 'wore', 'live': 'lived',
       'let': 'letting', 'leave': 'left', 'learn': 'learnt', 'can': 'could', 'say': 'said', 'feel': 'felt', 'think': 'thought'}
HOLE = {'someone', 'something', "someone's", "one's", 'oneself', 'doing', 'somebody', 'sth', 'sb'}
clean = lambda w: w.lower().replace('’', "'")

def same(t, w):
    t, w = clean(t), clean(w)
    if t == w: return True
    if w in IRR.get(t, '').split(): return True
    if len(t) < 3: return False
    stem = t[:-1] if t[-1] in 'ey' and len(t) > 3 else t
    if w.startswith(stem) and re.fullmatch(r"(e|s|es|ed|d|ing|ies|ied|er|ly|i|y|\w)?(s|ed|ing|es|d)?", w[len(stem):]): return True
    return len(t) > 3 and w.startswith(t + t[-1])          # stopped, planning

def spans(term, ex, surf=None):
    if surf:
        i = clean(ex).find(clean(surf)); return [(i, i + len(surf))] if i >= 0 else []
    i = clean(ex).find(clean(term))
    if i >= 0 and not re.match(r"\w", ex[i + len(term):i + len(term) + 1]): return [(i, i + len(term))]
    toks = [x for x in re.findall(r"[A-Za-z’'-]+", re.sub(r'\(.*?\)|\.\.\.', ' ', term)) if clean(x) not in HOLE]
    words = [(m.group(), m.start(), m.end()) for m in re.finditer(r"[A-Za-z’'-]+", ex)]
    for s in range(len(words)):
        if not toks or not same(toks[0], words[s][0]): continue
        got, k = [s], s
        for t in toks[1:]:
            for g in range(1, 6):
                if k + g < len(words) and same(t, words[k + g][0]): k += g; got.append(k); break
            else: break
        if len(got) == len(toks):
            out = []
            for g in got:
                a, b = words[g][1], words[g][2]
                if out and not re.search(r'\w', ex[out[-1][1]:a]): out[-1] = (out[-1][0], b)
                else: out.append((a, b))
            return out
    return []
