"""Static checks for the parts of the widget app that only fail on a device:
- widget layouts may only use the view classes RemoteViews allows (anything else = "Can't load widget")
- every R.id the code touches exists in the layout it is used with (a missing id also breaks the whole widget)
- every R.layout / R.drawable / R.color / R.string / R.xml / R.mipmap reference has a resource
Usage: python3 check_android.py  (from android-widget/test)"""
import re, sys, pathlib
import xml.etree.ElementTree as ET
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src/app/englishdaily/companion'
RES = ROOT / 'res'
A = '{http://schemas.android.com/apk/res/android}'
REMOTE_OK = {'FrameLayout', 'LinearLayout', 'RelativeLayout', 'GridLayout', 'AnalogClock', 'Button', 'Chronometer', 'ImageButton',
             'ImageView', 'ProgressBar', 'TextView', 'ViewFlipper', 'ListView', 'GridView', 'StackView', 'AdapterViewFlipper', 'ViewStub'}
problems = []

def ids(layout):
    t = ET.parse(RES / 'layout' / f'{layout}.xml')
    return {e.get(A + 'id').split('/')[-1] for e in t.iter() if e.get(A + 'id')}, [e.tag for e in t.iter()]

def method_body(src, name):
    m = re.search(r'static RemoteViews ' + name + r'\(.*?\n    }\n', src, re.S)
    return m.group(0) if m else ''

for layout in ('widget_medium', 'widget_small'):
    _, tags = ids(layout)
    bad = [t for t in tags if t not in REMOTE_OK]
    if bad: problems.append(f'{layout}: views not allowed in a widget: {bad}')

wp = (SRC / 'WidgetProvider.java').read_text(encoding='utf8')
arrays = {n: re.findall(r'R\.id\.(\w+)', b) for n, b in re.findall(r'int\[\] (\w+) = \{([^}]*)\}', wp)}
for method, layout, used in (('medium', 'widget_medium', ('CELL', 'DOT', 'LINK', 'NAME')), ('small', 'widget_small', ('DOT', 'LINK'))):
    body = method_body(wp, method)
    if f'R.layout.{layout}' not in body: problems.append(f'WidgetProvider.{method}() does not inflate {layout}')
    have, _ = ids(layout)
    for i in sorted(set(re.findall(r'R\.id\.(\w+)', body)) | {'stops'} | {x for a in used for x in arrays[a]}):
        if i not in have: problems.append(f'WidgetProvider.{method}() uses R.id.{i}, missing in {layout}.xml')

main_ids, _ = ids('activity_main')
for i in sorted(set(re.findall(r'R\.id\.(\w+)', (SRC / 'MainActivity.java').read_text(encoding='utf8')))):
    if i not in main_ids: problems.append(f'MainActivity uses R.id.{i}, missing in activity_main.xml')

values = {}
for f in RES.glob('values*/*.xml'):
    for e in ET.parse(f).getroot():
        values.setdefault(e.tag, set()).add(e.get('name'))
files = {p.parent.name.split('-')[0] + '/' + p.stem for p in RES.rglob('*') if p.is_file()}
all_src = '\n'.join(p.read_text(encoding='utf8') for p in SRC.glob('*.java')) + (ROOT / 'AndroidManifest.xml').read_text(encoding='utf8')
all_src += '\n'.join(p.read_text(encoding='utf8') for p in RES.rglob('*.xml'))
for kind, name in set(re.findall(r'R\.(layout|drawable|mipmap|xml)\.(\w+)', all_src)) | set(re.findall(r'@(layout|drawable|mipmap|xml)/(\w+)', all_src)):
    if f'{kind}/{name}' not in files: problems.append(f'missing resource {kind}/{name}')
for kind, name in set(re.findall(r'R\.(color|string|bool)\.(\w+)', all_src)) | set(re.findall(r'@(color|string|bool|style)/(\w+)', all_src)):
    if name not in values.get(kind, set()): problems.append(f'missing value {kind}/{name}')

print('\n'.join(problems) if problems else 'android static checks: OK')
sys.exit(1 if problems else 0)
