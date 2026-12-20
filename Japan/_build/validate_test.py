"""Unit tests for validate.py entryDescriptions and naturalResources checks."""
import importlib.util
import json
import unittest
from pathlib import Path

BUILD = Path(__file__).parent
_spec = importlib.util.spec_from_file_location('validate', BUILD / 'validate.py')
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
validate = _mod.validate


def load_fixture():
    prefs = []
    for source in sorted(BUILD.glob('content_*.json')):
        prefs.extend(json.loads(source.read_text(encoding='utf-8')))
    views = json.loads((BUILD / 'mapgeo.json').read_text(encoding='utf-8'))['views']
    for p in prefs:
        p['entryDescriptions'] = {
            'attractions': f"{p['kanji']}の代表的な名所や観光地を紹介します。",
            'specialties': f"{p['kanji']}で親しまれる名物や特産品を紹介します。",
            'transport': f"{p['kanji']}への主なアクセスと移動手段を紹介します。",
        }
        p['naturalResources'] = {
            'description': f"{p['kanji']}の自然が育む代表的な資源や恵みを紹介します。",
            'items': ['森林資源', '湧水・温泉', '水産資源'],
        }
    return prefs, views


class EntryDescriptionsValidationTest(unittest.TestCase):
    def test_valid_entry_descriptions_pass(self):
        prefs, views = load_fixture()
        count = validate(prefs, views)
        self.assertGreater(count, 0)

    def test_missing_entry_descriptions_fails(self):
        prefs, views = load_fixture()
        del prefs[0]['entryDescriptions']
        with self.assertRaises(ValueError):
            validate(prefs, views)

    def test_non_dict_entry_descriptions_fails(self):
        prefs, views = load_fixture()
        prefs[0]['entryDescriptions'] = ['not', 'a', 'dict']
        with self.assertRaises(ValueError):
            validate(prefs, views)

    def test_missing_required_key_fails(self):
        for key in ('attractions', 'specialties', 'transport'):
            with self.subTest(key=key):
                prefs, views = load_fixture()
                del prefs[0]['entryDescriptions'][key]
                with self.assertRaises(ValueError):
                    validate(prefs, views)

    def test_empty_description_fails(self):
        for key in ('attractions', 'specialties', 'transport'):
            with self.subTest(key=key):
                prefs, views = load_fixture()
                prefs[0]['entryDescriptions'][key] = '   '
                with self.assertRaises(ValueError):
                    validate(prefs, views)

    def test_placeholder_description_fails(self):
        for bad in ('TBD', '未定', '仮置き', 'todo', 'placeholder?'):
            with self.subTest(bad=bad):
                prefs, views = load_fixture()
                prefs[0]['entryDescriptions']['attractions'] = bad
                with self.assertRaises(ValueError):
                    validate(prefs, views)


class NaturalResourcesValidationTest(unittest.TestCase):
    def test_valid_natural_resources_pass(self):
        prefs, views = load_fixture()
        count = validate(prefs, views)
        self.assertGreater(count, 0)

    def test_missing_natural_resources_fails(self):
        prefs, views = load_fixture()
        del prefs[0]['naturalResources']
        with self.assertRaises(ValueError):
            validate(prefs, views)

    def test_non_dict_natural_resources_fails(self):
        prefs, views = load_fixture()
        prefs[0]['naturalResources'] = ['not', 'a', 'dict']
        with self.assertRaises(ValueError):
            validate(prefs, views)

    def test_missing_description_fails(self):
        prefs, views = load_fixture()
        del prefs[0]['naturalResources']['description']
        with self.assertRaises(ValueError):
            validate(prefs, views)

    def test_empty_description_fails(self):
        prefs, views = load_fixture()
        prefs[0]['naturalResources']['description'] = '   '
        with self.assertRaises(ValueError):
            validate(prefs, views)

    def test_placeholder_description_fails(self):
        for bad in ('TBD', '未定', '仮置き', 'todo', 'placeholder?'):
            with self.subTest(bad=bad):
                prefs, views = load_fixture()
                prefs[0]['naturalResources']['description'] = bad
                with self.assertRaises(ValueError):
                    validate(prefs, views)

    def test_invalid_items_type_or_count_fails(self):
        cases = (
            'not-a-list',
            [],
            ['一つのみ'],
            ['一つ', '二つ', '三つ', '四つ'],
        )
        for bad_items in cases:
            with self.subTest(items=bad_items):
                prefs, views = load_fixture()
                prefs[0]['naturalResources']['items'] = bad_items
                with self.assertRaises(ValueError):
                    validate(prefs, views)

    def test_empty_or_placeholder_item_fails(self):
        for bad in ('', '   ', 'TBD', '未定', '仮置き', 'todo', 'placeholder?'):
            with self.subTest(bad=bad):
                prefs, views = load_fixture()
                prefs[0]['naturalResources']['items'] = ['森林資源', bad]
                with self.assertRaises(ValueError):
                    validate(prefs, views)


if __name__ == '__main__':
    unittest.main()
