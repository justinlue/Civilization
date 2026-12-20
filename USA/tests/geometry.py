"""Validate the simplified GADM file independently of rendering."""
import json
from pathlib import Path

states = json.loads((Path(__file__).parent.parent / 'data/map.json').read_text())
assert len(states) == 51 and 'DC' in states
assert {s['region'] for s in states.values()} == {'South','West','Northeast','Midwest'}
for code, state in states.items():
    assert state['rings'] and state['name']
    for ring in state['rings']:
        assert len(ring) >= 4 and ring[0] == ring[-1], code
        assert all(-190 < lon < -66 and 18 < lat < 72 for lon, lat in ring), code
