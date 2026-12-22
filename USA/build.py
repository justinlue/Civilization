"""Assemble the portable game using checked-in data, entirely offline."""
import json
from scripts.validate_content import validate, unique_keys
from pathlib import Path

root = Path(__file__).parent
src = root / 'src'
html = (src / 'index.html').read_text(encoding='utf8')


def inline(name):
    file = root / 'data' / (name + '.json')
    data = json.loads(file.read_text(encoding='utf8'), object_pairs_hook=unique_keys)
    if name == 'states':
        validate(data)
    return json.dumps(data, separators=(',', ':')).replace('<', r'\u003c')


html = html.replace('<!--content-->', f"<script>const profiles={inline('states')};</script>")
html = html.replace('/*geometry*/', inline('map'))
for component in ('profile', 'stamps', 'mascot', 'quiz'):
    fragment = src / (component + '.html')
    html = html.replace(f'<!--{component}-->', fragment.read_text(encoding='utf8') if fragment.exists() else '')
(root / 'index.html').write_text(html, encoding='utf8', newline='\n')
