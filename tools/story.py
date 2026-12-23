"""Parse and validate the audio drama scripts in content/story/*.txt.

Script format (one episode per '#' block):
  # id | level | title | 中文标题
  g: focus question // 中文
  n: optional editor's note shown in the app
  SPK: English line // 中文翻译
  * headword [= surface form in the script] | 中文释义
  ? question | *right answer | wrong | wrong @evidence snippet
  _ sentence with ___ | answer / alternative @evidence snippet
  = Speaker 1 | matching option      (=x | distractor)
"""
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEAKERS = {
    'N': 'Nora', 'T': 'Tom', 'M': 'Maya', 'I': 'Idris', 'R': 'Rosa', 'D': 'Daniel', 'C': 'Claire', 'G': 'Grace', 'H': 'Helen',
    'B': 'Ben', 'O': 'Dr Osei', 'J': 'Reporter', 'A': 'Announcement',
    'P1': 'Speaker 1', 'P2': 'Speaker 2', 'P3': 'Speaker 3', 'P4': 'Speaker 4', 'P5': 'Speaker 5',
    'V1': 'Jean', 'V2': 'Caller 2', 'V3': 'Caller 3', 'V4': 'Caller 4',
}

def norm(s): return re.sub(r'\s+', ' ', s.replace('’', "'").lower()).strip()

def parse(text):
    eps, ep, probs = [], None, []
    for ln, raw in enumerate(text.splitlines(), 1):
        s = raw.strip()
        if not s: continue
        if s.startswith('# '):
            i, lv, t, zh = [x.strip() for x in s[2:].split('|')]
            ep = dict(id=i, lv=lv, t=t, zh=zh, g=None, note=None, lines=[], ph=[], q=[], kind='mc'); eps.append(ep); continue
        if s.startswith('g:'): ep['g'] = [x.strip() for x in s[2:].split('//')]; continue
        if s.startswith('n:'): ep['note'] = s[2:].strip(); continue
        if s.startswith('* '):
            left, zh = [x.strip() for x in s[2:].rsplit('|', 1)]
            term, surf = ([x.strip() for x in left.split(' = ', 1)] + [None])[:2] if ' = ' in left else (left, None)
            ep['ph'].append(dict(term=term, surf=surf or term, zh=zh)); continue
        if s.startswith('? '):
            body, ev = s[2:].rsplit('@', 1)
            parts = [x.strip() for x in body.split('|')]
            opts = parts[1:]; a = [k for k, o in enumerate(opts) if o.startswith('*')]
            if len(a) != 1: probs.append(f'line {ln}: needs exactly one *answer')
            ep['q'].append(dict(k='mc', q=parts[0], o=[o.lstrip('*') for o in opts], a=a[0] if a else 0, ev=ev.strip())); continue
        if s.startswith('_ '):
            body, ev = s[2:].rsplit('@', 1)
            q, ans = [x.strip() for x in body.split('|')]
            if '___' not in q: probs.append(f'line {ln}: gap question without ___')
            ep['kind'] = 'gap'; ep['q'].append(dict(k='gap', q=q, a=[x.strip() for x in ans.split(' / ')], ev=ev.strip())); continue
        if s.startswith('=x'): ep.setdefault('extra', []).append(s[2:].strip()); continue
        if s.startswith('= '):
            who, ans = [x.strip() for x in s[2:].split('|')]
            ep['kind'] = 'match'; ep['q'].append(dict(k='match', q=who, a=ans)); continue
        m = re.match(r'([A-Z]\d?): (.+)$', s)
        if not m: probs.append(f'line {ln}: cannot parse: {s[:60]}'); continue
        if ' // ' not in m[2]: probs.append(f'line {ln}: missing translation'); continue
        en, zh = [x.strip() for x in m[2].split(' // ')]
        if m[1] not in SPEAKERS: probs.append(f'line {ln}: unknown speaker {m[1]}')
        ep['lines'].append([m[1], en, zh])
    for ep in eps:
        if not ep['g'] or len(ep['g']) != 2: probs.append(f"{ep['id']}: focus question")
        for p in ep['ph']:
            hit = [k for k, l in enumerate(ep['lines']) if norm(p['surf']) in norm(l[1])]
            if not hit: probs.append(f"{ep['id']}: phrase not in script: {p['surf']!r}"); continue
            p['i'] = hit[0]
            line = ep['lines'][hit[0]][1]; at = norm(line).find(norm(p['surf'])); p['surf'] = line[at:at + len(p['surf'])]
        for q in ep['q']:
            if q['k'] == 'match': continue
            hit = [k for k, l in enumerate(ep['lines']) if norm(q['ev']) in norm(l[1])]
            if not hit: probs.append(f"{ep['id']}: evidence not in script: {q['ev']!r}"); continue
            q['i'] = hit[0]
            if q['k'] == 'gap' and not any(norm(a) in norm(ep['lines'][hit[0]][1]) for a in q['a']): probs.append(f"{ep['id']}: gap answer {q['a']} not in evidence line")
        if len(ep['ph']) != 8: probs.append(f"{ep['id']}: {len(ep['ph'])} phrases (want 8)")
    return eps, probs

def load():
    eps, probs = [], []
    for f in sorted((ROOT / 'content/story').glob('act*.txt')):
        e, p = parse(f.read_text(encoding='utf8')); eps += e; probs += [f'{f.name} {x}' for x in p]
    return eps, probs

if __name__ == '__main__':
    eps, probs = load()
    for e in eps:
        w = sum(len(l[1].split()) for l in e['lines'])
        longest = max(e['lines'], key=lambda l: len(l[1].split()))
        print(e['id'], e['lv'], f"{w:4d}w {len(e['lines']):2d} lines {len(e['ph'])}ph {len(e['q'])}q {e['kind']:5s}", ''.join(sorted({l[0][0] for l in e['lines']})), '| longest', len(longest[1].split()), '|', e['t'])
    print('episodes', len(eps), 'words', sum(len(l[1].split()) for e in eps for l in e['lines']), 'lines', sum(len(e['lines']) for e in eps), 'phrases', sum(len(e['ph']) for e in eps))
    print('\n'.join(probs) if probs else 'VALID'); sys.exit(bool(probs))
