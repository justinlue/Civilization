"""Validate the static profiles before packaging the offline map."""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGIONS = {
    "Northeast": "CT ME MA NH NJ NY PA RI VT",
    "Midwest": "IL IN IA KS MI MN MO NE ND OH SD WI",
    "South": "AL AR DE DC FL GA KY LA MD MS NC OK SC TN TX VA WV",
    "West": "AK AZ CA CO HI ID MT NV NM OR UT WA WY",
}
EXPECTED = {code: region for region, codes in REGIONS.items() for code in codes.split()}


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate key {key}")
        result[key] = value
    return result


def check_text(text, where):
    if not isinstance(text, str) or not text.strip() or re.search(
        r"\b(todo|tbd|fixme|lorem ipsum|placeholder|coming soon|n/a|dummy|unknown)\b|\?\?\?",
        text, re.I
    ):
        raise ValueError(f"{where}: missing or placeholder text {text!r}")


def check_profile(record, where, city=False, landmark=""):
    texts = [landmark]
    fields = ("name", "transport") if city else ("name", "tagline", "transport")
    for field in fields:
        check_text(record.get(field), f"{where}.{field}")
        texts.append(record[field])
    groups = ("attractions", "specialties")
    for group in groups if city else groups + ("landscapes", "resources", "universities"):
        entries = record.get(group)
        minimum = 1 if city else 2
        if not isinstance(entries, list) or len(entries) not in (minimum, minimum + 1):
            raise ValueError(f"{where}: invalid number of {group}")
        for item in entries:
            if group in groups:
                check_text(item, f"{where}.{group}")
                texts.append(item)
            else:
                for field in ("name", "description"):
                    check_text(item.get(field), f"{where}.{group}.{field}")
                    texts.append(item[field])
    if "lookupTerms" in record:
        terms = record["lookupTerms"]
        location = f"{where}.lookupTerms"
        if not isinstance(terms, list) or not terms:
            raise ValueError(f"{location}: expected a non-empty list")
        seen = set()
        for term in terms:
            check_text(term, location)
            if term in seen or term != term.strip():
                raise ValueError(f"{location}: duplicate or untrimmed term {term!r}")
            seen.add(term)
            pattern = re.compile(r"(?<![A-Za-z0-9_])" + re.escape(term) + r"(?![A-Za-z0-9_])")
            if not any(pattern.search(text) for text in texts):
                raise ValueError(f"{location}: missing from displayed text {term!r}")


def contains(ring, lon, lat):
    """Count crossings of an eastward ray through a simplified map ring."""
    inside = False
    x, y = ring[-1]
    for u, v in ring:
        if (y > lat) != (v > lat) and lon < x + (lat - y) * (u - x) / (v - y):
            inside = not inside
        x, y = u, v
    return inside


def validate(states):
    shell = (ROOT / "src/index.html").read_text("utf8")
    landmarks = dict(re.findall(r"([A-Z]{2}):\{type:'[^']+',\s*name:'([^']+)'", shell))
    geometry = json.loads((ROOT / "data/map.json").read_text("utf8"), object_pairs_hook=unique_keys)
    if geometry.keys() != states.keys():
        raise ValueError("Map and profile ids differ")
    if states.keys() != EXPECTED.keys():
        raise ValueError(f"Unexpected or missing states: {states.keys() ^ EXPECTED.keys()}")
    for code, state in states.items():
        shape = geometry[code]
        if state["name"] != shape["name"] or state["region"] != shape["region"]:
            raise ValueError(f"{code}: profile and map labels differ")
        check_profile(state, code, landmark=landmarks[code])
        for city in state["cities"]:
            check_profile(city, f"{code}.{city.get('name')}", city=True)
            lon, lat = city["lon"], city["lat"]
            if not all(type(n) in (int, float) for n in (lon, lat)) or not any(
                contains(ring, lon, lat) for ring in shape["rings"]
            ):
                raise ValueError(f"{code}: {city['name']} outside state ({lon}, {lat})")
        cities = state["cities"]
        if not isinstance(cities, list) or not 2 <= len(cities) <= 4:
            raise ValueError(f"{code}: expected 2–4 cities")
        if any(type(c["capital"]) is not bool for c in cities) or sum(c["capital"] for c in cities) != 1:
            raise ValueError(f"{code}: expected exactly one capital")
        if len({c["name"] for c in cities}) != len(cities):
            raise ValueError(f"{code}: duplicate city")
        if state["id"] != code or state["region"] != EXPECTED[code]:
            raise ValueError(f"{code}: check id and region")


if __name__ == "__main__":
    states = json.loads((ROOT / "data/states.json").read_text("utf8"), object_pairs_hook=unique_keys)
    validate(states)
    print(f"Validated {len(states)} states")
