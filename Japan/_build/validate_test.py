"""Unit tests for validate.py entryDescriptions, landscapes, and naturalResources checks."""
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
        p['landscapes'] = {
            'description': f"{p['kanji']}ならではの海や山の景観が広がります。",
            'items': [f"{p['kanji']}の海岸", f"{p['kanji']}の山並み"],
        }
        p['naturalResources'] = {
            'description': f"{p['kanji']}の自然が育む代表的な資源や恵みを紹介します。",
            'items': ['森林資源', '湧水・温泉', '水産資源'],
        }
        p['universities'] = {
            'description': f"{p['kanji']}を代表する高等学府と学術文化を紹介します。",
            'items': [f"{p['kanji']}大学", f"{p['kanji']}県立大学"],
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


SUBMENU_FIELDS = ('landscapes', 'naturalResources', 'universities')


class SubmenuFieldValidationTest(unittest.TestCase):
    def test_valid_two_or_three_items_pass(self):
        for field in SUBMENU_FIELDS:
            with self.subTest(field=field):
                prefs, views = load_fixture()
                prefs[0][field]['items'] = ['項目A', '項目B']
                prefs[1][field]['items'] = ['項目C', '項目D', '項目E']
                count = validate(prefs, views)
                self.assertGreater(count, 0)

    def test_missing_field_fails(self):
        for field in SUBMENU_FIELDS:
            with self.subTest(field=field):
                prefs, views = load_fixture()
                del prefs[0][field]
                with self.assertRaises(ValueError):
                    validate(prefs, views)

    def test_non_dict_field_fails(self):
        for field in SUBMENU_FIELDS:
            with self.subTest(field=field):
                prefs, views = load_fixture()
                prefs[0][field] = ['項目A', '項目B']
                with self.assertRaises(ValueError):
                    validate(prefs, views)

    def test_missing_empty_or_placeholder_description_fails(self):
        for field in SUBMENU_FIELDS:
            for bad in (None, '', '   ', 'TBD', '未定', '仮置き', 'todo', 'placeholder?'):
                with self.subTest(field=field, bad=bad):
                    prefs, views = load_fixture()
                    if bad is None:
                        del prefs[0][field]['description']
                    else:
                        prefs[0][field]['description'] = bad
                    with self.assertRaises(ValueError):
                        validate(prefs, views)

    def test_invalid_items_collection_or_count_fails(self):
        for field in SUBMENU_FIELDS:
            for bad in (None, '項目A・項目B', [], ['項目A'], ['項目A', '項目B', '項目C', '項目D']):
                with self.subTest(field=field, bad=bad):
                    prefs, views = load_fixture()
                    if bad is None:
                        del prefs[0][field]['items']
                    else:
                        prefs[0][field]['items'] = bad
                    with self.assertRaises(ValueError):
                        validate(prefs, views)

    def test_empty_or_placeholder_item_fails(self):
        for field in SUBMENU_FIELDS:
            for bad in ('', '   ', 'TBD', '未定', '仮置き', 'todo', 'placeholder?'):
                with self.subTest(field=field, bad=bad):
                    prefs, views = load_fixture()
                    prefs[0][field]['items'] = ['項目A', bad]
                    with self.assertRaises(ValueError):
                        validate(prefs, views)


if __name__ == '__main__':
    unittest.main()
