"""Validate static Destination profiles for the Western Europe Tour Map."""

from collections import Counter
from itertools import combinations
import argparse
import json
from pathlib import Path
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
MAP_FILE = ROOT / "data" / "map.json"
DESTINATIONS_FILE = ROOT / "data" / "destinations.json"

EXPECTED_COUNTRIES = {
    "France": 13,
    "Netherlands": 12,
    "Belgium": 11,
    "Luxembourg": 1,
    "United Kingdom": 12,
    "Ireland": 4,
    "Monaco": 1,
}

# Official non-English languages permitted in `localNames` per Destination.
OFFICIAL_LOCAL_LANGS = {
    # France (13)
    "FR-ARA": frozenset({"fr"}),
    "FR-BFC": frozenset({"fr"}),
    "FR-BRE": frozenset({"fr"}),
    "FR-COR": frozenset({"fr"}),
    "FR-CVL": frozenset({"fr"}),
    "FR-GES": frozenset({"fr"}),
    "FR-HDF": frozenset({"fr"}),
    "FR-IDF": frozenset({"fr"}),
    "FR-NAQ": frozenset({"fr"}),
    "FR-NOR": frozenset({"fr"}),
    "FR-OCC": frozenset({"fr"}),
    "FR-PAC": frozenset({"fr"}),
    "FR-PDL": frozenset({"fr"}),
    # Netherlands (12): Dutch everywhere; West Frisian (fy) only in Friesland
    "NL-DR": frozenset({"nl"}),
    "NL-FL": frozenset({"nl"}),
    "NL-FR": frozenset({"nl", "fy"}),
    "NL-GE": frozenset({"nl"}),
    "NL-GR": frozenset({"nl"}),
    "NL-LI": frozenset({"nl"}),
    "NL-NB": frozenset({"nl"}),
    "NL-NH": frozenset({"nl"}),
    "NL-OV": frozenset({"nl"}),
    "NL-UT": frozenset({"nl"}),
    "NL-ZE": frozenset({"nl"}),
    "NL-ZH": frozenset({"nl"}),
    # Belgium (11): Brussels bilingual (fr/nl), Flanders (nl), Wallonia (fr), Liège (fr/de)
    "BE-BRU": frozenset({"nl", "fr"}),
    "BE-VAN": frozenset({"nl"}),
    "BE-VBR": frozenset({"nl"}),
    "BE-VLI": frozenset({"nl"}),
    "BE-VOV": frozenset({"nl"}),
    "BE-VWV": frozenset({"nl"}),
    "BE-WBR": frozenset({"fr"}),
    "BE-WHT": frozenset({"fr"}),
    "BE-WLG": frozenset({"fr", "de"}),
    "BE-WLX": frozenset({"fr"}),
    "BE-WNA": frozenset({"fr"}),
    # Luxembourg (1)
    "LU": frozenset({"lb", "fr", "de"}),
    # United Kingdom (12): English regions have no official non-English local languages
    "GB-EE": frozenset(),
    "GB-EMD": frozenset(),
    "GB-LND": frozenset(),
    "GB-NEE": frozenset(),
    "GB-NIR": frozenset({"ga"}),
    "GB-NWE": frozenset(),
    "GB-SCT": frozenset({"gd"}),
    "GB-SEE": frozenset(),
    "GB-SWE": frozenset(),
    "GB-WLS": frozenset({"cy"}),
    "GB-WMD": frozenset(),
    "GB-YTH": frozenset(),
    # Ireland (4)
    "IE-C": frozenset({"ga"}),
    "IE-L": frozenset({"ga"}),
    "IE-M": frozenset({"ga"}),
    "IE-U": frozenset({"ga"}),
    # Monaco (1)
    "MC": frozenset({"fr"}),
}

# Generic directional, function, and Country tokens excluded from Specialty leak matching.
GENERIC_PLACE_TOKENS = frozenset({
    "north", "northern", "south", "southern", "east", "eastern", "west", "western",
    "est", "grand", "centre", "nouvelle", "hauts", "pays", "val", "ile",
    "of", "and", "the", "de", "du", "la", "le", "les",
    "england", "france", "belgium", "netherlands",
})

# Nine Capital Destinations whose Capital shares the Destination's name (skipped by Quiz).
SELF_NAMING_CAPITALS = frozenset({
    "BE-VAN",  # Antwerp
    "BE-BRU",  # Brussels
    "NL-GR",   # Groningen
    "BE-WLG",  # Liège
    "GB-LND",  # London
    "LU",      # Luxembourg
    "MC",      # Monaco
    "BE-WNA",  # Namur
    "NL-UT",   # Utrecht
})

PLACEHOLDER_RE = re.compile(
    r"\b(todo|tbd|fixme|lorem ipsum|placeholder|coming soon|n/a|dummy|unknown)\b|\?\?\?",
    re.I,
)
US_SPELLING_RE = re.compile(
    r"\b(favorites?|colors?|colored|colorful|harbors?|neighbors?|neighboring|"
    r"neighborhoods?|flavors?|flavored|theaters?|travelers?|kilometers?|"
    r"centers?|defenses?|jewelry|gray)\b",
    re.I,
)
STANDALONE_DERRY_RE = re.compile(
    r"(?<!Derry/)\bLondonderry\b|\bDerry\b(?!/Londonderry)"
)
BCP47_RE = re.compile(r"^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$")
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def load_geometry():
    return json.loads(MAP_FILE.read_text(encoding="utf8"), object_pairs_hook=unique_keys)


EXPECTED_DESTINATIONS = {
    code: (info["name"], info["country"], info["city"], info["cityKind"])
    for code, info in load_geometry().items()
}


def check_text(text, where):
    if not isinstance(text, str) or not text.strip() or PLACEHOLDER_RE.search(text):
        raise ValueError(f"{where}: missing or placeholder text {text!r}")
    us = US_SPELLING_RE.search(text)
    if us:
        raise ValueError(f"{where}: non-British English spelling {us.group(0)!r} in {text!r}")
    derry = STANDALONE_DERRY_RE.search(text)
    if derry:
        raise ValueError(f"{where}: use neutral 'Derry/Londonderry' instead of {derry.group(0)!r}")


def check_local_names(record, where, code, english_name):
    if "localNames" not in record or record["localNames"] is None:
        return
    entries = record["localNames"]
    if not isinstance(entries, list) or not entries:
        raise ValueError(f"{where}.localNames: omit when empty or provide a non-empty list")
    allowed = OFFICIAL_LOCAL_LANGS[code]
    seen = set()
    for item in entries:
        if not isinstance(item, dict):
            raise ValueError(f"{where}.localNames: each entry must be an object with name and lang")
        name = item.get("name")
        lang = item.get("lang")
        check_text(name, f"{where}.localNames.name")
        if name != name.strip():
            raise ValueError(f"{where}.localNames: untrimmed name {name!r}")
        if not isinstance(lang, str) or not BCP47_RE.match(lang):
            raise ValueError(f"{where}.localNames: invalid BCP-47 lang code {lang!r}")
        if lang not in allowed:
            raise ValueError(
                f"{where}.localNames: lang {lang!r} is not an official language for {code}"
            )
        if name.casefold() == english_name.casefold():
            raise ValueError(
                f"{where}.localNames: local name {name!r} must differ from English name {english_name!r}"
            )
        key = (name.casefold(), lang)
        if key in seen:
            raise ValueError(f"{where}.localNames: duplicate entry {(name, lang)!r}")
        seen.add(key)


def _match_terms(text, terms, *, unicode_boundaries):
    if not terms:
        return []
    ordered = sorted(terms, key=len, reverse=True)
    body = "|".join(re.escape(t) for t in ordered)
    if unicode_boundaries:
        pattern = re.compile(r"(?<!\w)(?:" + body + r")(?!\w)")
    else:
        pattern = re.compile(r"(?<![A-Za-z0-9_])(?:" + body + r")(?![A-Za-z0-9_])")
    return [m.group(0) for m in pattern.finditer(text)]


def check_lookup_terms(record, where, texts, extra_terms=()):
    terms = record.get("lookupTerms")
    location = f"{where}.lookupTerms"
    if not isinstance(terms, list) or not terms:
        raise ValueError(f"{location}: expected a non-empty list")
    seen = set()
    for term in terms:
        check_text(term, location)
        if term in seen or term != term.strip():
            raise ValueError(f"{location}: duplicate or untrimmed term {term!r}")
        seen.add(term)
        uni_pat = re.compile(r"(?<!\w)" + re.escape(term) + r"(?!\w)")
        if not any(uni_pat.search(text) for text in texts):
            raise ValueError(f"{location}: missing from displayed text {term!r}")
    combined = list(dict.fromkeys([*extra_terms, *terms]))
    for text in texts:
        uni_matches = _match_terms(text, combined, unicode_boundaries=True)
        ascii_matches = _match_terms(text, combined, unicode_boundaries=False)
        if uni_matches != ascii_matches:
            raise ValueError(
                f"{location}: accented word-boundary mismatch on {text!r} "
                f"(unicode={uni_matches!r} vs ascii={ascii_matches!r})"
            )


def check_landmark(landmark, where):
    loc = f"{where}.landmark"
    if not isinstance(landmark, dict):
        raise ValueError(f"{loc}: expected object with name, type, c1, c2, c3")
    check_text(landmark.get("name"), f"{loc}.name")
    check_text(landmark.get("type"), f"{loc}.type")
    for key in ("c1", "c2", "c3"):
        val = landmark.get(key)
        if not isinstance(val, str) or not HEX_COLOR_RE.match(val):
            raise ValueError(f"{loc}.{key}: invalid hex colour {val!r}")


def point_in_ring(ring, lon, lat):
    """Count crossings of an eastward ray through a simplified map ring."""
    inside = False
    x, y = ring[-1]
    for u, v in ring:
        if (y > lat) != (v > lat) and lon < x + (lat - y) * (u - x) / (v - y):
            inside = not inside
        x, y = u, v
    return inside


def contains(rings, lon, lat):
    """Even-odd point-in-polygon matching SVG fill-rule:evenodd (handles enclave holes)."""
    return sum(point_in_ring(ring, lon, lat) for ring in rings) % 2 == 1


def check_record(record, where, code, *, city=False, landmark="", extra_terms=()):
    texts = [landmark] if landmark else []
    fields = ("name", "transport") if city else ("name", "tagline", "transport")
    for field in fields:
        check_text(record.get(field), f"{where}.{field}")
        texts.append(record[field])
    check_local_names(record, where, code, record["name"])

    if city:
        bounds = {
            "attractions": (1, 2, False),
            "specialties": (1, 2, False),
        }
    else:
        bounds = {
            "attractions": (2, 3, False),
            "specialties": (2, 3, False),
            "landscapes": (2, 3, True),
            "resources": (2, 3, True),
            "universities": (1, 3, True),
        }

    for group, (lo, hi, structured) in bounds.items():
        entries = record.get(group)
        if not isinstance(entries, list) or not (lo <= len(entries) <= hi):
            raise ValueError(f"{where}: invalid number of {group} (expected {lo}-{hi})")
        for item in entries:
            if not structured:
                check_text(item, f"{where}.{group}")
                texts.append(item)
            else:
                if not isinstance(item, dict):
                    raise ValueError(f"{where}.{group}: expected object with name and description")
                for field in ("name", "description"):
                    check_text(item.get(field), f"{where}.{group}.{field}")
                    texts.append(item[field])

    check_lookup_terms(record, where, texts, extra_terms=extra_terms)
    return texts


def base_place_name(name):
    return name.split(" (", 1)[0].strip()


def fold_text(text):
    """Strip diacritics and casefold for accent-insensitive leak checks."""
    return "".join(
        ch for ch in unicodedata.normalize("NFKD", text) if not unicodedata.combining(ch)
    ).casefold()


def distinctive_place_tokens(name):
    """Extract distinctive non-generic word tokens from a Destination name."""
    base = base_place_name(name)
    tokens = []
    for raw in re.findall(r"[^\W\d_]+", base):
        folded = fold_text(raw)
        if len(folded) >= 3 and folded not in GENERIC_PLACE_TOKENS:
            tokens.append((raw, folded))
    return tokens


def validate(destinations, *, allow_partial=False):
    if not isinstance(destinations, dict):
        raise ValueError("destinations must be a JSON object keyed by Destination ID")
    geometry = load_geometry()
    unknown = sorted(destinations.keys() - geometry.keys())
    if unknown:
        raise ValueError(f"Unknown destination IDs: {', '.join(unknown)}")

    missing = sorted(geometry.keys() - destinations.keys())
    if missing and not allow_partial:
        raise ValueError(
            f"Missing content for {len(missing)} destinations: {', '.join(missing)}"
        )

    if not missing:
        counts = Counter(d.get("country") for d in destinations.values())
        if dict(counts) != EXPECTED_COUNTRIES:
            raise ValueError(f"Country counts mismatch: {dict(counts)} != {EXPECTED_COUNTRIES}")

    specialty_pairs = {}
    validated = []

    for code, dest in destinations.items():
        shape = geometry[code]
        if dest.get("id") != code:
            raise ValueError(f"{code}: id field {dest.get('id')!r} does not match key")
        if dest.get("name") != shape["name"] or dest.get("country") != shape["country"]:
            raise ValueError(f"{code}: profile name/country differs from map.json")

        check_landmark(dest.get("landmark"), code)
        dest_texts = check_record(
            dest,
            code,
            code,
            city=False,
            landmark=dest["landmark"]["name"],
        )

        # Ulster boundary clarity check
        if code == "IE-U":
            joined = " ".join(dest_texts)
            for required in ("Cavan", "Donegal", "Monaghan", "Northern Ireland"):
                if required not in joined:
                    raise ValueError(
                        f"IE-U: profile must explicitly note Cavan, Donegal, Monaghan and Northern Ireland (missing {required!r})"
                    )

        # Cities & coordinates
        cities = dest.get("cities")
        if not isinstance(cities, list) or not (2 <= len(cities) <= 4):
            raise ValueError(f"{code}: expected 2-4 cities")
        seen_cities = set()
        capitals = []
        mains = []
        for city in cities:
            if not isinstance(city, dict):
                raise ValueError(f"{code}: city entry must be an object")
            cname = city.get("name")
            check_record(
                city,
                f"{code}.{cname}",
                code,
                city=True,
                extra_terms=dest["lookupTerms"],
            )
            if cname in seen_cities:
                raise ValueError(f"{code}: duplicate city {cname!r}")
            seen_cities.add(cname)

            cap = city.get("capital")
            main = city.get("mainCity")
            dist = city.get("district", False)
            if type(cap) is not bool or type(main) is not bool or type(dist) is not bool:
                raise ValueError(f"{code}.{cname}: capital, mainCity and district must be booleans")
            if (cap and main) or (dist and (cap or main)):
                raise ValueError(f"{code}.{cname}: conflicting capital/mainCity/district flags")
            if cap:
                capitals.append(cname)
            if main:
                mains.append(cname)

            lon, lat = city.get("lon"), city.get("lat")
            if type(lon) not in (int, float) or type(lat) not in (int, float):
                raise ValueError(f"{code}.{cname}: lon and lat must be numbers")
            if not contains(shape["rings"], lon, lat):
                raise ValueError(f"{code}: {cname} outside destination polygon ({lon}, {lat})")

        # Exact 42 Capital / 12 Main city contract
        expected_kind = shape["cityKind"]
        expected_city = shape["city"]
        if expected_kind == "capital":
            if len(capitals) != 1 or mains:
                raise ValueError(f"{code}: expected exactly one capital and no mainCity")
            if capitals[0] != expected_city:
                raise ValueError(f"{code}: expected capital {expected_city!r}, got {capitals[0]!r}")
        else:
            if len(mains) != 1 or capitals:
                raise ValueError(f"{code}: expected exactly one mainCity and no capital")
            if mains[0] != expected_city:
                raise ValueError(f"{code}: expected main city {expected_city!r}, got {mains[0]!r}")

        # Monaco district requirement
        if code == "MC":
            mc_district = [c for c in cities if c["name"] == "Monte Carlo" and c.get("district") is True]
            if len(mc_district) != 1:
                raise ValueError("MC: Monte Carlo must be present and marked as district=true")

        # Quiz clue safety: Capital / Main city
        base_dest = base_place_name(dest["name"]).casefold()
        lead_city = (capitals or mains)[0]
        if code not in SELF_NAMING_CAPITALS:
            if base_dest in lead_city.casefold() or lead_city.casefold() in base_dest:
                raise ValueError(
                    f"{code}: lead city {lead_city!r} contains or matches destination name {dest['name']!r}"
                )

        # Quiz clue safety: Specialties
        folded_base = fold_text(base_place_name(dest["name"]))
        leak_tokens = distinctive_place_tokens(dest["name"])
        norm_specs = []
        for spec in dest["specialties"]:
            low = spec.casefold()
            folded_spec = fold_text(spec)
            if base_dest in low or folded_base in folded_spec:
                raise ValueError(
                    f"{code}: specialty clue {spec!r} must not contain destination name {dest['name']!r}"
                )
            for raw_tok, folded_tok in leak_tokens:
                if re.search(r"(?<!\w)" + re.escape(folded_tok) + r"(?!\w)", folded_spec):
                    raise ValueError(
                        f"{code}: specialty clue {spec!r} leaks destination token {raw_tok!r} from {dest['name']!r}"
                    )
            norm_specs.append(low)
        if len(set(norm_specs)) != len(norm_specs):
            raise ValueError(f"{code}: duplicate specialty in profile")
        for pair in combinations(sorted(norm_specs), 2):
            if pair in specialty_pairs:
                raise ValueError(
                    f"{code}: specialty pair {pair!r} matches another destination ({specialty_pairs[pair]})"
                )
            specialty_pairs[pair] = code

        validated.append(code)

    return {"validated": sorted(validated), "missing": missing}


def main(argv=None):
    parser = argparse.ArgumentParser(description="Validate Western Europe destination profiles.")
    parser.add_argument(
        "path",
        nargs="?",
        default=str(DESTINATIONS_FILE),
        help="Path to destinations JSON (defaults to data/destinations.json)",
    )
    parser.add_argument(
        "--allow-partial",
        action="store_true",
        help="Validate present destinations strictly and report missing destinations without failing.",
    )
    args = parser.parse_args(argv)
    data = json.loads(Path(args.path).read_text(encoding="utf8"), object_pairs_hook=unique_keys)
    report = validate(data, allow_partial=args.allow_partial)
    print(f"Validated {len(report['validated'])} of {len(EXPECTED_DESTINATIONS)} destinations.")
    if report["missing"]:
        print(
            f"Missing content for {len(report['missing'])} destinations: "
            + ", ".join(report["missing"])
        )


if __name__ == "__main__":
    main()
