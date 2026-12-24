"""Unit tests for WesternEurope/scripts/validate_content.py."""

import copy
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import build as build_mod  # noqa: E402
from scripts.validate_content import (  # noqa: E402
    EXPECTED_COUNTRIES,
    EXPECTED_DESTINATIONS,
    SELF_NAMING_CAPITALS,
    validate,
)


def make_valid_six():
    """Return a minimal valid subset of the first 6 destinations for negative testing."""
    return {
        "IE-C": {
            "id": "IE-C",
            "name": "Connacht",
            "country": "Ireland",
            "localNames": [{"name": "Connachta", "lang": "ga"}],
            "tagline": "Wild Atlantic headlands and Galway arts.",
            "landmark": {
                "name": "Kylemore Abbey",
                "type": "abbey",
                "c1": "#d9dee3",
                "c2": "#4f7c58",
                "c3": "#5b89a6",
            },
            "attractions": ["Kylemore Abbey", "Croagh Patrick"],
            "specialties": ["Galway Bay oysters", "Aran knitwear"],
            "transport": "Irish Rail links Galway and Sligo with Dublin.",
            "landscapes": [
                {"name": "Connemara", "description": "Blanket bogs and quartz peaks."},
                {"name": "Benbulben", "description": "Table-topped limestone ridge above Sligo."},
            ],
            "resources": [
                {"name": "Atlantic fisheries", "description": "Shellfish harvested along Clew Bay."},
                {"name": "Peatlands", "description": "Raised and blanket bogs across Mayo."},
            ],
            "universities": [
                {
                    "name": "University of Galway",
                    "description": "Research university beside the River Corrib.",
                }
            ],
            "cities": [
                {
                    "name": "Galway",
                    "localNames": [{"name": "Gaillimh", "lang": "ga"}],
                    "lat": 53.2707,
                    "lon": -9.0568,
                    "capital": False,
                    "mainCity": True,
                    "attractions": ["Eyre Square"],
                    "specialties": ["Galway Bay oysters"],
                    "transport": "Direct trains from Heuston Station.",
                    "lookupTerms": ["Galway", "Eyre Square", "Heuston Station"],
                },
                {
                    "name": "Sligo",
                    "localNames": [{"name": "Sligeach", "lang": "ga"}],
                    "lat": 54.2700,
                    "lon": -8.4700,
                    "capital": False,
                    "mainCity": False,
                    "attractions": ["Sligo Abbey"],
                    "specialties": ["Seaweed baths"],
                    "transport": "Regional rail terminus on the Garavogue River.",
                    "lookupTerms": ["Sligo", "Sligo Abbey", "Garavogue River"],
                },
            ],
            "lookupTerms": [
                "Connacht",
                "Galway",
                "Kylemore Abbey",
                "Croagh Patrick",
                "Irish Rail",
                "Sligo",
                "Dublin",
                "Connemara",
                "Benbulben",
                "Clew Bay",
                "University of Galway",
                "River Corrib",
            ],
        },
        "IE-L": {
            "id": "IE-L",
            "name": "Leinster",
            "country": "Ireland",
            "localNames": [{"name": "Laighin", "lang": "ga"}],
            "tagline": "Historic ports, Boyne tombs and Dublin streets.",
            "landmark": {
                "name": "Newgrange",
                "type": "passage_tomb",
                "c1": "#e0dfd5",
                "c2": "#568c54",
                "c3": "#7b8a8b",
            },
            "attractions": ["Newgrange", "Kilkenny Castle"],
            "specialties": ["Dry stout", "Soda bread"],
            "transport": "Dublin Airport, DART rail and Rosslare ferries connect the east coast.",
            "landscapes": [
                {"name": "Wicklow Mountains", "description": "Granite uplands south of Dublin."},
                {"name": "Boyne Valley", "description": "Neolithic monuments along the River Boyne."},
            ],
            "resources": [
                {"name": "Tillage farmland", "description": "Malting barley grown in Wexford."},
                {"name": "Irish Sea ports", "description": "Ferry and freight gateways at Dublin Port."},
            ],
            "universities": [
                {
                    "name": "Trinity College Dublin",
                    "description": "Historic university housing the Book of Kells.",
                }
            ],
            "cities": [
                {
                    "name": "Dublin",
                    "localNames": [{"name": "Baile Átha Cliath", "lang": "ga"}],
                    "lat": 53.3400,
                    "lon": -6.3300,
                    "capital": False,
                    "mainCity": True,
                    "attractions": ["Trinity College Dublin"],
                    "specialties": ["Dry stout"],
                    "transport": "Luas trams and DART commuter trains serve the city.",
                    "lookupTerms": ["Dublin", "Trinity College Dublin", "Luas", "DART"],
                },
                {
                    "name": "Kilkenny",
                    "localNames": [{"name": "Cill Chainnigh", "lang": "ga"}],
                    "lat": 52.6541,
                    "lon": -7.2448,
                    "capital": False,
                    "mainCity": False,
                    "attractions": ["Kilkenny Castle"],
                    "specialties": ["Red ale"],
                    "transport": "Hourly trains along the Dublin to Waterford line.",
                    "lookupTerms": ["Kilkenny", "Kilkenny Castle", "Waterford"],
                },
            ],
            "lookupTerms": [
                "Leinster",
                "Dublin",
                "Newgrange",
                "Kilkenny Castle",
                "Dublin Airport",
                "Wicklow Mountains",
                "Boyne Valley",
                "River Boyne",
                "Trinity College Dublin",
                "Book of Kells",
            ],
        },
        "IE-M": {
            "id": "IE-M",
            "name": "Munster",
            "country": "Ireland",
            "localNames": [{"name": "An Mhumhain", "lang": "ga"}],
            "tagline": "Atlantic sea cliffs, peninsulas and harbour cities.",
            "landmark": {
                "name": "Cliffs of Moher",
                "type": "sea_cliffs",
                "c1": "#5c7480",
                "c2": "#3f8eb3",
                "c3": "#4ca866",
            },
            "attractions": ["Cliffs of Moher", "Rock of Cashel"],
            "specialties": ["Farmhouse cheddar", "Spiced beef"],
            "transport": "Cork Airport, Shannon Airport and mainline trains link Cork and Limerick.",
            "landscapes": [
                {"name": "Ring of Kerry", "description": "Coastal circuit around Iveragh Peninsula."},
                {"name": "The Burren", "description": "Glaciated karst limestone pavement in Clare."},
            ],
            "resources": [
                {"name": "Golden Vale pastures", "description": "Rich dairy pastures across Tipperary."},
                {"name": "Cork Harbour", "description": "Deep natural harbour on the south coast."},
            ],
            "universities": [
                {
                    "name": "University College Cork",
                    "description": "Gothic quadrangle campus beside the River Lee.",
                }
            ],
            "cities": [
                {
                    "name": "Cork",
                    "localNames": [{"name": "Corcaigh", "lang": "ga"}],
                    "lat": 51.8985,
                    "lon": -8.4756,
                    "capital": False,
                    "mainCity": True,
                    "attractions": ["English Market"],
                    "specialties": ["Spiced beef"],
                    "transport": "Kent Station connects Cork with Dublin and Cobh.",
                    "lookupTerms": ["Cork", "English Market", "Kent Station", "Cobh"],
                },
                {
                    "name": "Limerick",
                    "localNames": [{"name": "Luimneach", "lang": "ga"}],
                    "lat": 52.6638,
                    "lon": -8.6267,
                    "capital": False,
                    "mainCity": False,
                    "attractions": ["King John's Castle"],
                    "specialties": ["Smoked bacon"],
                    "transport": "Colbert Station links to Shannon Airport buses.",
                    "lookupTerms": ["Limerick", "King John's Castle", "Colbert Station"],
                },
            ],
            "lookupTerms": [
                "Munster",
                "Cliffs of Moher",
                "Rock of Cashel",
                "Cork Airport",
                "Shannon Airport",
                "Ring of Kerry",
                "The Burren",
                "Cork Harbour",
                "University College Cork",
                "River Lee",
            ],
        },
        "IE-U": {
            "id": "IE-U",
            "name": "Ulster",
            "country": "Ireland",
            "localNames": [{"name": "Ulaidh", "lang": "ga"}],
            "tagline": "Cavan, Donegal and Monaghan lakes and cliffs; Ulster's other six counties are in Northern Ireland.",
            "landmark": {
                "name": "Glenveagh Castle",
                "type": "castle",
                "c1": "#8e9699",
                "c2": "#4d7857",
                "c3": "#4e84a3",
            },
            "attractions": ["Glenveagh Castle", "Slieve League"],
            "specialties": ["Donegal tweed", "Potato boxty"],
            "transport": "Donegal Airport and Bus Éireann coaches serve Letterkenny, Cavan and Monaghan.",
            "landscapes": [
                {"name": "Slieve League", "description": "Towering quartzite sea cliffs in Donegal."},
                {"name": "Cuilcagh Lakelands", "description": "Drumlin lakes stretching across Cavan."},
            ],
            "resources": [
                {"name": "Killybegs fisheries", "description": "Pelagic fishing port in Donegal."},
                {"name": "Wind energy", "description": "Atlantic breezes powering upland turbines."},
            ],
            "universities": [
                {
                    "name": "Atlantic Technological University",
                    "description": "Letterkenny campus offering engineering and marine courses.",
                }
            ],
            "cities": [
                {
                    "name": "Letterkenny",
                    "localNames": [{"name": "Leitir Ceanainn", "lang": "ga"}],
                    "lat": 54.9508,
                    "lon": -7.7344,
                    "capital": False,
                    "mainCity": True,
                    "attractions": ["Donegal County Museum"],
                    "specialties": ["Donegal tweed"],
                    "transport": "Regional coach hub on the River Swilly.",
                    "lookupTerms": ["Letterkenny", "Donegal County Museum", "River Swilly"],
                },
                {
                    "name": "Cavan",
                    "localNames": [{"name": "An Cabhán", "lang": "ga"}],
                    "lat": 53.9908,
                    "lon": -7.3606,
                    "capital": False,
                    "mainCity": False,
                    "attractions": ["Cavan Burren Park"],
                    "specialties": ["Potato boxty"],
                    "transport": "N3 road links Cavan directly with Dublin.",
                    "lookupTerms": ["Cavan", "Cavan Burren Park", "Dublin"],
                },
            ],
            "lookupTerms": [
                "Ulster",
                "Cavan",
                "Donegal",
                "Monaghan",
                "Northern Ireland",
                "Glenveagh Castle",
                "Slieve League",
                "Donegal Airport",
                "Bus Éireann",
                "Letterkenny",
                "Cuilcagh Lakelands",
                "Killybegs",
                "Atlantic Technological University",
            ],
        },
        "LU": {
            "id": "LU",
            "name": "Luxembourg",
            "country": "Luxembourg",
            "localNames": [
                {"name": "Lëtzebuerg", "lang": "lb"},
                {"name": "Luxemburg", "lang": "de"},
            ],
            "tagline": "Fortified gorges, wooded valleys and free public transport.",
            "landmark": {
                "name": "Adolphe Bridge",
                "type": "arch_bridge",
                "c1": "#c9bca7",
                "c2": "#5f8c5b",
                "c3": "#5b89a6",
            },
            "attractions": ["Bock Casemates", "Vianden Castle"],
            "specialties": ["Judd mat Gaardebounen", "Moselle Crémant"],
            "transport": "Nationwide trains, trams and buses are fare-free across the Grand Duchy.",
            "landscapes": [
                {"name": "Mullerthal", "description": "Sandstone crags known as Little Switzerland."},
                {"name": "Moselle Valley", "description": "Steep terraced vineyards along the river."},
            ],
            "resources": [
                {"name": "Ardennes forests", "description": "Managed oak and beech woodlands in Ösling."},
                {"name": "Minette ironstone", "description": "Historic red ore beds around Belval."},
            ],
            "universities": [
                {
                    "name": "University of Luxembourg",
                    "description": "Multilingual research university at Belval.",
                }
            ],
            "cities": [
                {
                    "name": "Luxembourg",
                    "localNames": [
                        {"name": "Lëtzebuerg", "lang": "lb"},
                        {"name": "Luxemburg", "lang": "de"},
                    ],
                    "lat": 49.6116,
                    "lon": 6.1319,
                    "capital": True,
                    "mainCity": False,
                    "attractions": ["Bock Casemates"],
                    "specialties": ["Gromperekichelcher"],
                    "transport": "Free trams link Kirchberg, the Old Quarter and Central Station.",
                    "lookupTerms": ["Luxembourg", "Bock Casemates", "Kirchberg"],
                },
                {
                    "name": "Vianden",
                    "localNames": [{"name": "Veianen", "lang": "lb"}],
                    "lat": 49.9350,
                    "lon": 6.2089,
                    "capital": False,
                    "mainCity": False,
                    "attractions": ["Vianden Castle"],
                    "specialties": ["Walnut liqueur"],
                    "transport": "Regional buses connect Vianden with Ettelbruck station.",
                    "lookupTerms": ["Vianden", "Vianden Castle", "Ettelbruck"],
                },
            ],
            "lookupTerms": [
                "Luxembourg",
                "Adolphe Bridge",
                "Bock Casemates",
                "Vianden Castle",
                "Grand Duchy",
                "Mullerthal",
                "Moselle Valley",
                "Ösling",
                "Belval",
                "University of Luxembourg",
            ],
        },
        "MC": {
            "id": "MC",
            "name": "Monaco",
            "country": "Monaco",
            "tagline": "Cliffside principality overlooking the Mediterranean coast.",
            "landmark": {
                "name": "Prince's Palace of Monaco",
                "type": "palace",
                "c1": "#f0d7b5",
                "c2": "#c95b49",
                "c3": "#4596c4",
            },
            "attractions": ["Oceanographic Museum", "Prince's Palace of Monaco"],
            "specialties": ["Barbajuan pastries", "Socca chickpea crêpes"],
            "transport": "TER trains stop at Monaco-Monte-Carlo station with public lifts climbing the rock.",
            "landscapes": [
                {"name": "Le Rocher", "description": "Limestone promontory rising above Port Hercule."},
                {"name": "Exotic Garden", "description": "Cliffside terraces overlooking the Mediterranean."},
            ],
            "resources": [
                {"name": "Marine reserves", "description": "Protected seagrass meadows off Larvotto."},
                {"name": "Seawater heat pumps", "description": "Coastal loops heating district buildings."},
            ],
            "universities": [
                {
                    "name": "International University of Monaco",
                    "description": "English-taught business and finance institution in Condamine.",
                }
            ],
            "cities": [
                {
                    "name": "Monaco",
                    "lat": 43.7311,
                    "lon": 7.4235,
                    "capital": True,
                    "mainCity": False,
                    "attractions": ["Prince's Palace of Monaco"],
                    "specialties": ["Barbajuan pastries"],
                    "transport": "Walk up Rampe Major or ride public escalators from Port Hercule.",
                    "lookupTerms": ["Monaco", "Prince's Palace of Monaco", "Port Hercule"],
                },
                {
                    "name": "Monte Carlo",
                    "lat": 43.7398,
                    "lon": 7.4272,
                    "capital": False,
                    "mainCity": False,
                    "district": True,
                    "attractions": ["Casino de Monte-Carlo"],
                    "specialties": ["Socca chickpea crêpes"],
                    "transport": "Steps from Monaco-Monte-Carlo station and coastal bus routes.",
                    "lookupTerms": ["Monte Carlo", "Casino de Monte-Carlo"],
                },
            ],
            "lookupTerms": [
                "Monaco",
                "Prince's Palace of Monaco",
                "Oceanographic Museum",
                "Le Rocher",
                "Port Hercule",
                "Larvotto",
                "International University of Monaco",
            ],
        },
    }


class ValidateContentTest(unittest.TestCase):
    def setUp(self):
        self.data = make_valid_six()

    def test_allow_partial_validates_six_and_reports_48_missing(self):
        report = validate(self.data, allow_partial=True)
        self.assertEqual(len(report["validated"]), 6)
        self.assertEqual(len(report["missing"]), 48)
        self.assertNotIn("IE-C", report["missing"])
        self.assertIn("FR-IDF", report["missing"])
        self.assertIn("BE-BRU", report["missing"])
        self.assertEqual(len(EXPECTED_DESTINATIONS), 54)
        self.assertEqual(sum(EXPECTED_COUNTRIES.values()), 54)

    def test_full_mode_rejects_missing_destinations(self):
        with self.assertRaisesRegex(ValueError, r"Missing content for 48 destinations"):
            validate(self.data, allow_partial=False)

    def test_rejects_unknown_destination_id(self):
        self.data["XX-BAD"] = copy.deepcopy(self.data["LU"])
        self.data["XX-BAD"]["id"] = "XX-BAD"
        with self.assertRaisesRegex(ValueError, r"Unknown destination"):
            validate(self.data, allow_partial=True)

    def test_rejects_id_name_country_mismatch(self):
        bad = copy.deepcopy(self.data)
        bad["LU"]["name"] = "Luxemburg"
        with self.assertRaisesRegex(ValueError, r"LU.*name|map"):
            validate(bad, allow_partial=True)

        bad2 = copy.deepcopy(self.data)
        bad2["MC"]["country"] = "France"
        with self.assertRaisesRegex(ValueError, r"MC.*country|map"):
            validate(bad2, allow_partial=True)

    def test_rejects_placeholder_text(self):
        bad = copy.deepcopy(self.data)
        bad["LU"]["tagline"] = "Coming soon: grand duchy"
        with self.assertRaisesRegex(ValueError, r"LU\.tagline"):
            validate(bad, allow_partial=True)

    def test_rejects_invalid_item_counts(self):
        # Attractions must be 2-3
        bad = copy.deepcopy(self.data)
        bad["LU"]["attractions"] = ["Bock Casemates"]
        with self.assertRaisesRegex(ValueError, r"LU.*attractions"):
            validate(bad, allow_partial=True)

        # Universities allow 1-3, reject 0 and 4
        bad_zero = copy.deepcopy(self.data)
        bad_zero["LU"]["universities"] = []
        with self.assertRaisesRegex(ValueError, r"LU.*universities"):
            validate(bad_zero, allow_partial=True)

        bad_four = copy.deepcopy(self.data)
        bad_four["LU"]["universities"] = [
            {"name": f"Uni {i}", "description": "Valid campus."} for i in range(4)
        ]
        with self.assertRaisesRegex(ValueError, r"LU.*universities"):
            validate(bad_four, allow_partial=True)

        # Cities must be 2-4
        bad_city = copy.deepcopy(self.data)
        bad_city["MC"]["cities"] = [bad_city["MC"]["cities"][0]]
        with self.assertRaisesRegex(ValueError, r"MC.*2.*4 cities|cities"):
            validate(bad_city, allow_partial=True)

    def test_rejects_invalid_landmark(self):
        bad = copy.deepcopy(self.data)
        bad["LU"]["landmark"]["c1"] = "red"
        with self.assertRaisesRegex(ValueError, r"LU\.landmark"):
            validate(bad, allow_partial=True)

    def test_enforces_capital_vs_main_city_contract(self):
        # Irish province must use mainCity, never capital
        bad_ie = copy.deepcopy(self.data)
        bad_ie["IE-M"]["cities"][0]["mainCity"] = False
        bad_ie["IE-M"]["cities"][0]["capital"] = True
        with self.assertRaisesRegex(ValueError, r"IE-M.*main city|capital"):
            validate(bad_ie, allow_partial=True)

        # Luxembourg must use capital, never mainCity
        bad_lu = copy.deepcopy(self.data)
        bad_lu["LU"]["cities"][0]["capital"] = False
        bad_lu["LU"]["cities"][0]["mainCity"] = True
        with self.assertRaisesRegex(ValueError, r"LU.*capital"):
            validate(bad_lu, allow_partial=True)

        # Wrong Main city name
        bad_name = copy.deepcopy(self.data)
        bad_name["IE-M"]["cities"][0]["mainCity"] = False
        bad_name["IE-M"]["cities"][1]["mainCity"] = True
        with self.assertRaisesRegex(ValueError, r"IE-M.*Cork"):
            validate(bad_name, allow_partial=True)

    def test_enforces_monaco_monte_carlo_district(self):
        bad = copy.deepcopy(self.data)
        bad["MC"]["cities"][1]["district"] = False
        with self.assertRaisesRegex(ValueError, r"MC.*Monte Carlo.*district"):
            validate(bad, allow_partial=True)

    def test_rejects_city_outside_polygon_and_duplicate_cities(self):
        bad_coords = copy.deepcopy(self.data)
        bad_coords["LU"]["cities"][0]["lat"] = 51.5074
        bad_coords["LU"]["cities"][0]["lon"] = -0.1278
        with self.assertRaisesRegex(ValueError, r"LU.*outside"):
            validate(bad_coords, allow_partial=True)

        bad_dup = copy.deepcopy(self.data)
        bad_dup["LU"]["cities"].append(copy.deepcopy(bad_dup["LU"]["cities"][1]))
        bad_dup["LU"]["cities"][2]["capital"] = False
        with self.assertRaisesRegex(ValueError, r"LU.*duplicate city"):
            validate(bad_dup, allow_partial=True)

    def test_validates_local_names(self):
        # Identical to English name rejected
        bad_same = copy.deepcopy(self.data)
        bad_same["MC"]["localNames"] = [{"name": "Monaco", "lang": "fr"}]
        with self.assertRaisesRegex(ValueError, r"MC\.localNames.*differ"):
            validate(bad_same, allow_partial=True)

        # Non-official language for Ireland rejected
        bad_lang = copy.deepcopy(self.data)
        bad_lang["IE-C"]["localNames"] = [{"name": "Connachtia", "lang": "de"}]
        with self.assertRaisesRegex(ValueError, r"IE-C\.localNames.*official|lang"):
            validate(bad_lang, allow_partial=True)

        # Destination-level official localNames enforcement (not just Country-level)
        checked_in = json.loads((ROOT / "data/destinations.json").read_text(encoding="utf8"))

        bad_uk_cy = copy.deepcopy(checked_in)
        bad_uk_cy["GB-LND"]["localNames"] = [{"name": "Llundain", "lang": "cy"}]
        with self.assertRaisesRegex(ValueError, r"GB-LND\.localNames.*official|lang"):
            validate(bad_uk_cy, allow_partial=False)

        bad_nl_fy = copy.deepcopy(checked_in)
        bad_nl_fy["NL-ZE"]["localNames"] = [{"name": "Seelân", "lang": "fy"}]
        with self.assertRaisesRegex(ValueError, r"NL-ZE\.localNames.*official|lang"):
            validate(bad_nl_fy, allow_partial=False)

        bad_be_de = copy.deepcopy(checked_in)
        bad_be_de["BE-VAN"]["localNames"] = [{"name": "Antwerpen", "lang": "de"}]
        with self.assertRaisesRegex(ValueError, r"BE-VAN\.localNames.*official|lang"):
            validate(bad_be_de, allow_partial=False)

        # Invalid BCP-47 tag rejected
        bad_tag = copy.deepcopy(self.data)
        bad_tag["LU"]["localNames"] = [{"name": "Lëtzebuerg", "lang": "123"}]
        with self.assertRaisesRegex(ValueError, r"LU\.localNames.*lang"):
            validate(bad_tag, allow_partial=True)

    def test_validates_lookup_terms_and_unicode_boundaries(self):
        # Missing lookupTerms
        bad_missing = copy.deepcopy(self.data)
        bad_missing["LU"].pop("lookupTerms")
        with self.assertRaisesRegex(ValueError, r"LU\.lookupTerms"):
            validate(bad_missing, allow_partial=True)

        # Duplicate / untrimmed / absent term
        for invalid in ([], [" "], ["Luxembourg", "Luxembourg"], [" Luxembourg "], ["Paris"]):
            with self.subTest(terms=invalid):
                bad = copy.deepcopy(self.data)
                bad["LU"]["lookupTerms"] = invalid
                with self.assertRaisesRegex(ValueError, r"LU\.lookupTerms"):
                    validate(bad, allow_partial=True)

        # Unicode word boundary: 'ireann' inside 'Éireann' must NOT match as a whole word
        bad_accent = copy.deepcopy(self.data)
        bad_accent["IE-U"]["lookupTerms"].append("ireann")
        with self.assertRaisesRegex(ValueError, r"IE-U\.lookupTerms"):
            validate(bad_accent, allow_partial=True)

        # Compatibility guard: term appearing standalone AND adjacent to an accented letter
        # (would diverge between Unicode profile.html and ASCII tests/lookup.cjs)
        bad_compat = copy.deepcopy(self.data)
        bad_compat["IE-U"]["tagline"] += " Visit ireann and Éireann."
        bad_compat["IE-U"]["lookupTerms"].append("ireann")
        with self.assertRaisesRegex(ValueError, r"IE-U\.lookupTerms.*accent|boundary"):
            validate(bad_compat, allow_partial=True)

    def test_enforces_quiz_clue_safety(self):
        self.assertEqual(len(SELF_NAMING_CAPITALS), 9)

        # Specialty containing Destination name rejected
        bad_spec_name = copy.deepcopy(self.data)
        bad_spec_name["IE-M"]["specialties"][0] = "Munster cheddar"
        with self.assertRaisesRegex(ValueError, r"IE-M.*specialt|clue"):
            validate(bad_spec_name, allow_partial=True)

        # Specialty leaking a distinctive token from a hyphenated/multi-word Destination name rejected
        checked_in = json.loads((ROOT / "data/destinations.json").read_text(encoding="utf8"))
        bad_bfc_comte = copy.deepcopy(checked_in)
        bad_bfc_comte["FR-BFC"]["specialties"][1] = "Comté cheese"
        bad_bfc_comte["FR-BFC"]["lookupTerms"] = [
            t for t in bad_bfc_comte["FR-BFC"]["lookupTerms"] if t != "Morbier"
        ]
        with self.assertRaisesRegex(ValueError, r"FR-BFC.*leaks destination token.*Comté"):
            validate(bad_bfc_comte, allow_partial=False)

        bad_nh_holland = copy.deepcopy(checked_in)
        bad_nh_holland["NL-NH"]["specialties"][2] = "Holland smoked eel"
        with self.assertRaisesRegex(ValueError, r"NL-NH.*leaks destination token.*Holland"):
            validate(bad_nh_holland, allow_partial=False)

        # Two Destinations sharing the same pair of Specialties rejected
        bad_pair = copy.deepcopy(self.data)
        bad_pair["IE-L"]["specialties"] = ["Dry stout", "Soda bread"]
        bad_pair["IE-M"]["specialties"] = ["Soda bread", "Dry stout"]
        with self.assertRaisesRegex(ValueError, r"specialt.*duplicate|pair|match"):
            validate(bad_pair, allow_partial=True)

    def test_enforces_british_english_and_ulster_note(self):
        bad_us = copy.deepcopy(self.data)
        bad_us["LU"]["tagline"] = "A favorite harbor town."
        with self.assertRaisesRegex(ValueError, r"LU\.tagline.*British"):
            validate(bad_us, allow_partial=True)

        bad_derry = copy.deepcopy(self.data)
        bad_derry["IE-U"]["transport"] += " Coaches also head to Derry."
        with self.assertRaisesRegex(ValueError, r"Derry/Londonderry"):
            validate(bad_derry, allow_partial=True)

        ok_derry = copy.deepcopy(self.data)
        ok_derry["IE-U"]["transport"] += " Coaches also head to Derry/Londonderry."
        validate(ok_derry, allow_partial=True)

        bad_ulster = copy.deepcopy(self.data)
        bad_ulster["IE-U"]["tagline"] = "Atlantic headlands and lakes."
        with self.assertRaisesRegex(ValueError, r"IE-U.*Northern Ireland|Cavan|Donegal|Monaghan"):
            validate(bad_ulster, allow_partial=True)

    def test_rejects_conflicting_city_flags_and_non_numeric_coords(self):
        bad_flags = copy.deepcopy(self.data)
        bad_flags["MC"]["cities"][0]["district"] = True
        with self.assertRaisesRegex(ValueError, r"conflicting"):
            validate(bad_flags, allow_partial=True)

        bad_coord = copy.deepcopy(self.data)
        bad_coord["LU"]["cities"][0]["lat"] = True
        with self.assertRaisesRegex(ValueError, r"lon and lat must be numbers"):
            validate(bad_coord, allow_partial=True)

    def test_checked_in_destinations_json_passes_full_validation(self):
        checked_in = json.loads((ROOT / "data/destinations.json").read_text(encoding="utf8"))
        report = validate(checked_in, allow_partial=False)
        self.assertEqual(report["validated"], sorted(EXPECTED_DESTINATIONS.keys()))
        self.assertEqual(len(report["validated"]), 54)
        self.assertEqual(report["missing"], [])

    def test_netherlands_and_belgium_capitals_disambiguation_and_landmarks(self):
        checked_in = json.loads((ROOT / "data/destinations.json").read_text(encoding="utf8"))

        # Exact official Capitals for all 12 Dutch and 11 Belgian Destinations
        expected_capitals = {
            "NL-DR": "Assen",
            "NL-FL": "Lelystad",
            "NL-FR": "Leeuwarden",
            "NL-GE": "Arnhem",
            "NL-GR": "Groningen",
            "NL-LI": "Maastricht",
            "NL-NB": "'s-Hertogenbosch",
            "NL-NH": "Haarlem",
            "NL-OV": "Zwolle",
            "NL-UT": "Utrecht",
            "NL-ZE": "Middelburg",
            "NL-ZH": "The Hague",
            "BE-VAN": "Antwerp",
            "BE-BRU": "Brussels",
            "BE-VOV": "Ghent",
            "BE-VBR": "Leuven",
            "BE-WHT": "Mons",
            "BE-WLG": "Liège",
            "BE-VLI": "Hasselt",
            "BE-WLX": "Arlon",
            "BE-WNA": "Namur",
            "BE-WBR": "Wavre",
            "BE-VWV": "Bruges",
        }
        for code, expected_cap in expected_capitals.items():
            self.assertIn(code, checked_in, f"Missing profile for {code}")
            caps = [c["name"] for c in checked_in[code]["cities"] if c["capital"]]
            self.assertEqual(caps, [expected_cap], f"{code}: wrong capital")

        # Amsterdam and Rotterdam are Popular cities, NOT capitals
        nh_cities = {c["name"]: c for c in checked_in["NL-NH"]["cities"]}
        self.assertIn("Amsterdam", nh_cities)
        self.assertFalse(nh_cities["Amsterdam"]["capital"])
        zh_cities = {c["name"]: c for c in checked_in["NL-ZH"]["cities"]}
        self.assertIn("Rotterdam", zh_cities)
        self.assertFalse(zh_cities["Rotterdam"]["capital"])

        # Country-qualified names used everywhere for the two Limburgs and Belgian Luxembourg
        qualified = {
            "NL-LI": ("Limburg (Netherlands)", "Limburg"),
            "BE-VLI": ("Limburg (Belgium)", "Limburg"),
            "BE-WLX": ("Luxembourg (Belgium)", "Luxembourg"),
        }
        for code, (full_name, bare) in qualified.items():
            dest = checked_in[code]
            self.assertEqual(dest["name"], full_name)
            self.assertIn(full_name, dest["lookupTerms"])
            self.assertNotIn(bare, dest["lookupTerms"])

        # Dedicated landmark drawing types for Brussels (Atomium) and South Holland (Kinderdijk)
        self.assertEqual(checked_in["BE-BRU"]["landmark"]["type"], "atomium")
        self.assertIn("Atomium", checked_in["BE-BRU"]["landmark"]["name"])
        self.assertEqual(checked_in["NL-ZH"]["landmark"]["type"], "kinderdijk_windmills")
        self.assertIn("Kinderdijk", checked_in["NL-ZH"]["landmark"]["name"])

        # Spot-check official Local names
        self.assertEqual(checked_in["NL-FR"]["localNames"], [{"name": "Fryslân", "lang": "fy"}])
        self.assertEqual(
            checked_in["BE-BRU"]["localNames"],
            [{"name": "Bruxelles", "lang": "fr"}, {"name": "Brussel", "lang": "nl"}],
        )
        self.assertEqual(checked_in["NL-NH"]["localNames"], [{"name": "Noord-Holland", "lang": "nl"}])
        self.assertEqual(checked_in["NL-ZH"]["localNames"], [{"name": "Zuid-Holland", "lang": "nl"}])
        self.assertEqual(zh_cities["The Hague"]["localNames"], [{"name": "Den Haag", "lang": "nl"}])
        self.assertEqual(checked_in["BE-VOV"]["localNames"], [{"name": "Oost-Vlaanderen", "lang": "nl"}])
        self.assertEqual(checked_in["BE-VWV"]["localNames"], [{"name": "West-Vlaanderen", "lang": "nl"}])
        self.assertEqual(checked_in["BE-VBR"]["localNames"], [{"name": "Vlaams-Brabant", "lang": "nl"}])
        self.assertEqual(checked_in["BE-WBR"]["localNames"], [{"name": "Brabant wallon", "lang": "fr"}])

    def test_france_destinations_meet_ticket_03_requirements(self):
        checked_in = json.loads((ROOT / "data/destinations.json").read_text(encoding="utf8"))
        expected_prefectures = {
            "FR-ARA": "Lyon",
            "FR-BFC": "Dijon",
            "FR-BRE": "Rennes",
            "FR-CVL": "Orléans",
            "FR-COR": "Ajaccio",
            "FR-GES": "Strasbourg",
            "FR-HDF": "Lille",
            "FR-IDF": "Paris",
            "FR-NOR": "Rouen",
            "FR-NAQ": "Bordeaux",
            "FR-OCC": "Toulouse",
            "FR-PDL": "Nantes",
            "FR-PAC": "Marseille",
        }
        expected_local_names = {
            "FR-BRE": [{"name": "Bretagne", "lang": "fr"}],
            "FR-COR": [{"name": "Corse", "lang": "fr"}],
            "FR-NOR": [{"name": "Normandie", "lang": "fr"}],
        }

        landmark_types = set()
        for code, capital in expected_prefectures.items():
            self.assertIn(code, checked_in, f"Missing French destination {code}")
            dest = checked_in[code]
            self.assertEqual(dest["country"], "France")
            caps = [c for c in dest["cities"] if c.get("capital")]
            self.assertEqual([c["name"] for c in caps], [capital], f"{code}: wrong regional prefecture")
            self.assertFalse(any(c.get("mainCity") for c in dest["cities"]), f"{code}: France uses capital, not mainCity")

            if code in expected_local_names:
                self.assertEqual(dest.get("localNames"), expected_local_names[code])
            else:
                self.assertNotIn("localNames", dest, f"{code}: omit localNames when French name matches English")

            landmark_types.add(dest["landmark"]["type"])

        self.assertEqual(checked_in["FR-IDF"]["landmark"]["name"], "Eiffel Tower")
        self.assertEqual(checked_in["FR-IDF"]["landmark"]["type"], "eiffel_tower")
        self.assertGreaterEqual(len(landmark_types), 8, "French landmarks should use varied drawing types")

    def test_united_kingdom_destinations_contract(self):
        checked_in = json.loads((ROOT / "data/destinations.json").read_text(encoding="utf8"))
        uk_capitals = {
            "GB-LND": "London",
            "GB-SCT": "Edinburgh",
            "GB-WLS": "Cardiff",
            "GB-NIR": "Belfast",
        }
        uk_main_cities = {
            "GB-NEE": "Newcastle upon Tyne",
            "GB-NWE": "Manchester",
            "GB-YTH": "Leeds",
            "GB-EMD": "Nottingham",
            "GB-WMD": "Birmingham",
            "GB-EE": "Norwich",
            "GB-SEE": "Brighton",
            "GB-SWE": "Bristol",
        }
        english_ids = {"GB-LND", *uk_main_cities.keys()}
        nation_langs = {"GB-WLS": "cy", "GB-SCT": "gd", "GB-NIR": "ga"}

        for code, expected_cap in uk_capitals.items():
            self.assertIn(code, checked_in, f"Missing UK Capital Destination {code}")
            dest = checked_in[code]
            caps = [c["name"] for c in dest["cities"] if c["capital"]]
            mains = [c["name"] for c in dest["cities"] if c["mainCity"]]
            self.assertEqual(caps, [expected_cap], f"{code}: expected capital {expected_cap}")
            self.assertEqual(mains, [], f"{code}: capital destination must not mark mainCity")

        for code, expected_main in uk_main_cities.items():
            self.assertIn(code, checked_in, f"Missing English Main-city Destination {code}")
            dest = checked_in[code]
            caps = [c["name"] for c in dest["cities"] if c["capital"]]
            mains = [c["name"] for c in dest["cities"] if c["mainCity"]]
            self.assertEqual(mains, [expected_main], f"{code}: expected main city {expected_main}")
            self.assertEqual(caps, [], f"{code}: English region must never mark a capital")
            # Ensure profile text never calls the English region's Main city a capital
            all_text = json.dumps(dest, ensure_ascii=False)
            self.assertNotRegex(
                all_text,
                r"\bregional capital\b|\bcapital of\b|\bits capital\b|\bthe capital\b",
                f"{code}: English region outside London must never call its Main city a capital",
            )

        # Official localNames: English regions have none; Wales=cy, Scotland=gd, Northern Ireland=ga
        for code in english_ids:
            dest = checked_in[code]
            self.assertNotIn("localNames", dest, f"{code}: English region must not define localNames")
            for city in dest["cities"]:
                self.assertNotIn("localNames", city, f"{code}.{city['name']}: English city must not define localNames")

        for code, expected_lang in nation_langs.items():
            dest = checked_in[code]
            self.assertTrue(dest.get("localNames"), f"{code}: expected official localNames ({expected_lang})")
            for item in dest["localNames"]:
                self.assertEqual(item["lang"], expected_lang)
            for city in dest["cities"]:
                for item in city.get("localNames", []):
                    self.assertEqual(item["lang"], expected_lang)

        # Dedicated Big Ben landmark type for London
        self.assertEqual(checked_in["GB-LND"]["landmark"]["type"], "big_ben")
        self.assertIn("Big Ben", checked_in["GB-LND"]["landmark"]["name"])

        # Derry/Londonderry present in Northern Ireland
        nir_cities = [c["name"] for c in checked_in["GB-NIR"]["cities"]]
        self.assertIn("Derry/Londonderry", nir_cities)

    def test_cli_reports_missing_destinations(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "partial.json"
            path.write_text(json.dumps(self.data, ensure_ascii=False), encoding="utf8")
            # Partial flag succeeds and prints missing destinations
            ok = subprocess.run(
                [sys.executable, str(ROOT / "scripts/validate_content.py"), "--allow-partial", str(path)],
                capture_output=True,
                text=True,
                encoding="utf8",
            )
            self.assertEqual(ok.returncode, 0, ok.stderr)
            self.assertIn("48", ok.stdout)
            self.assertIn("FR-IDF", ok.stdout)

            # Full mode fails when destinations are missing
            fail = subprocess.run(
                [sys.executable, str(ROOT / "scripts/validate_content.py"), str(path)],
                capture_output=True,
                text=True,
                encoding="utf8",
            )
            self.assertNotEqual(fail.returncode, 0)
            self.assertIn("48", fail.stderr + fail.stdout)


class BuildStrictnessTest(unittest.TestCase):
    def _stage_tree(self, tmp_path):
        for rel in (
            "src/index.html",
            "src/profile.html",
            "src/stamps.html",
            "src/mascot.html",
            "src/quiz.html",
            "data/map.json",
            "data/destinations.json",
            "scripts/validate_content.py",
        ):
            dst = tmp_path / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / rel, dst)

    def test_build_rejects_missing_destinations_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._stage_tree(root)
            (root / "data/destinations.json").unlink()
            with self.assertRaises(FileNotFoundError):
                build_mod.build(root=root)

    def test_build_rejects_partial_destinations(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._stage_tree(root)
            (root / "data/destinations.json").write_text(
                json.dumps(make_valid_six(), ensure_ascii=False), encoding="utf8"
            )
            with self.assertRaisesRegex(ValueError, r"Missing content for 48 destinations"):
                build_mod.build(root=root)

    def test_build_rejects_missing_component_fragment(self):
        for part in ("profile", "stamps", "mascot", "quiz"):
            with self.subTest(fragment=part):
                with tempfile.TemporaryDirectory() as tmp:
                    root = Path(tmp)
                    self._stage_tree(root)
                    (root / f"src/{part}.html").unlink()
                    with self.assertRaises(FileNotFoundError):
                        build_mod.build(root=root)

    def test_build_succeeds_with_all_54_destinations_and_fragments(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._stage_tree(root)
            out = build_mod.build(root=root)
            self.assertTrue(out.exists())
            self.assertLess(out.stat().st_size, build_mod.MAX_BYTES)


if __name__ == "__main__":
    unittest.main()
