"""Assemble the offline Western Europe Tour Map from checked-in data and fragments."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
COMPONENTS = ('profile', 'stamps', 'mascot', 'quiz')
MAX_BYTES = 4_000_000


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate JSON key: {key}')
        result[key] = value
    return result


def load_validator(root=ROOT):
    validator_path = Path(root) / 'scripts' / 'validate_content.py'
    if not validator_path.exists():
        raise FileNotFoundError(f'Missing required validator: {validator_path}')
    spec = importlib.util.spec_from_file_location('validate_content', validator_path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    validate_fn = getattr(module, 'validate', None)
    if validate_fn is None:
        raise AttributeError(f'Validator {validator_path} does not define validate()')
    return validate_fn


def inline_json(path, *, validator=None):
    if not path.exists():
        raise FileNotFoundError(f'Missing required data file: {path}')
    data = json.loads(path.read_text(encoding='utf8'), object_pairs_hook=unique_keys)
    if validator is not None:
        validator(data, allow_partial=False)
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def replace_once(html, token, value):
    if token not in html:
        raise ValueError(f'Missing placeholder {token!r} in src/index.html')
    return html.replace(token, value, 1)


def build(root=ROOT):
    root = Path(root)
    src = root / 'src'
    data = root / 'data'

    shell_path = src / 'index.html'
    if not shell_path.exists():
        raise FileNotFoundError(f'Missing required shell template: {shell_path}')
    html = shell_path.read_text(encoding='utf8')

    validator = load_validator(root)
    profiles_json = inline_json(data / 'destinations.json', validator=validator)
    map_json = inline_json(data / 'map.json')

    html = replace_once(html, '<!--content-->', f'<script>const profiles={profiles_json};</script>')
    html = replace_once(html, '/*geometry*/', map_json)
    for component in COMPONENTS:
        fragment = src / f'{component}.html'
        if not fragment.exists():
            raise FileNotFoundError(f'Missing required component fragment: {fragment}')
        html = replace_once(html, f'<!--{component}-->', fragment.read_text(encoding='utf8'))

    out = root / 'index.html'
    out.write_text(html, encoding='utf8', newline='\n')
    size = out.stat().st_size
    if size >= MAX_BYTES:
        raise ValueError(f'{out} is {size:,} bytes (limit: {MAX_BYTES:,})')
    print(f'Built {out} ({size:,} bytes)')
    return out


if __name__ == '__main__':
    build()
