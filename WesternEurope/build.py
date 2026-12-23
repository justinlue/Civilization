"""Assemble the offline Western Europe Tour Map from checked-in data and fragments."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
DATA = ROOT / 'data'
MAX_BYTES = 4_000_000


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate JSON key: {key}')
        result[key] = value
    return result


def load_validator():
    validator_path = ROOT / 'scripts' / 'validate_content.py'
    if not validator_path.exists():
        return None
    spec = importlib.util.spec_from_file_location('validate_content', validator_path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return getattr(module, 'validate', None)


def inline_json(path, required=True, validator=None):
    if not path.exists():
        if required:
            raise FileNotFoundError(f'Missing required data file: {path}')
        data = {}
    else:
        data = json.loads(path.read_text(encoding='utf8'), object_pairs_hook=unique_keys)
        if validator is not None and data:
            report = validator(data, allow_partial=True)
            if isinstance(report, dict) and report.get('missing'):
                print(
                    f"Validated {len(report['validated'])} destinations "
                    f"({len(report['missing'])} still missing content)"
                )
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def build():
    html = (SRC / 'index.html').read_text(encoding='utf8')
    validator = load_validator()
    profiles_json = inline_json(DATA / 'destinations.json', required=False, validator=validator)
    map_json = inline_json(DATA / 'map.json', required=True)

    html = html.replace('<!--content-->', f'<script>const profiles={profiles_json};</script>')
    html = html.replace('/*geometry*/', map_json)
    for component in ('profile', 'stamps', 'mascot', 'quiz'):
        fragment = SRC / f'{component}.html'
        html = html.replace(
            f'<!--{component}-->',
            fragment.read_text(encoding='utf8') if fragment.exists() else '',
        )

    out = ROOT / 'index.html'
    out.write_text(html, encoding='utf8', newline='\n')
    size = out.stat().st_size
    if size >= MAX_BYTES:
        raise ValueError(f'{out} is {size:,} bytes (limit: {MAX_BYTES:,})')
    print(f'Built {out} ({size:,} bytes)')


if __name__ == '__main__':
    build()
