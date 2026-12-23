"""Copy data/moves.json into index.html (between the MOVES markers), slimmed down.
Run after editing the list:  python3 tools/embed-moves.py"""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
moves = json.loads((root / 'data/moves.json').read_text())
KEEP = ['id', 'name', 'kind', 'pattern', 'equipment', 'primaryMuscles', 'level', 'perSide', 'measure', 'prescription',
        'setup', 'cues', 'mistakes', 'easier', 'harder', 'lowerBack', 'wristLoad', 'wristFreeAlternative', 'startLoad']
def slim(x):
    y = {k: x.get(k) for k in KEEP}
    y['prescription'] = {k: v for k, v in (y['prescription'] or {}).items() if k != 'tempo' and v is not None}
    return {k: v for k, v in y.items() if v not in (None, [], False)}
body = json.dumps([slim(x) for x in moves], separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
page = root / 'index.html'
html = page.read_text()
new, n = re.subn(r'/\*MOVES\*/.*?/\*/MOVES\*/', lambda _: '/*MOVES*/' + body + '/*/MOVES*/', html, flags=re.S)
assert n == 1, 'MOVES markers not found'
page.write_text(new)
print(f'{len(moves)} moves embedded ({len(body)//1024} KB)')
