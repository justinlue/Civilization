import json
import unittest
from scripts.validate_content import ROOT, validate


class LookupTerms(unittest.TestCase):
    def test_requires_terms_for_states_and_cities(self):
        states = json.loads((ROOT / "data/states.json").read_text("utf8"))
        for code, state in states.items():
            for record in (state, *state["cities"]):
                self.assertTrue(record.get("lookupTerms"), record["name"])
        for record in (states["AK"], states["AK"]["cities"][0]):
            terms = record.pop("lookupTerms")
            with self.assertRaisesRegex(ValueError, "lookupTerms"):
                validate(states)
            record["lookupTerms"] = terms

    def test_rejects_invalid_terms_on_their_own_record(self):
        states = json.loads((ROOT / "data/states.json").read_text("utf8"))
        city = states["AK"]["cities"][0]
        for invalid in (None, "Juneau", [], [3], [" "], ["Juneau", "Juneau"],
                        ["TODO"], ["Valdez"], ["June"]):
            with self.subTest(terms=invalid):
                city["lookupTerms"] = invalid
                with self.assertRaisesRegex(ValueError, "Juneau.lookupTerms"):
                    validate(states)


if __name__ == "__main__":
    unittest.main()
