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
    return prefs, views


class LookupTermsValidationTest(unittest.TestCase):
    def test_requires_terms_on_each_prefecture_and_city(self):
        for city in (False, True):
            with self.subTest(city=city):
                prefs, views = load_fixture()
                record = prefs[-1]['cities'][-1] if city else prefs[-1]
                record.pop('lookupTerms', None)
                with self.assertRaisesRegex(ValueError, record['id'] + ': invalid lookupTerms'):
                    validate(prefs, views)

    def test_rejects_invalid_or_unrelated_terms(self):
        for city in (False, True):
            valid = '新千歳空港'
            for bad in (None, valid, [], [' '], [42], ['TBD'], [valid, valid],
                        ['弘前城'], ['本州' if city else '白い時計台']):
                with self.subTest(city=city, bad=bad):
                    prefs, views = load_fixture()
                    record = prefs[0]['cities'][0] if city else prefs[0]
                    record['lookupTerms'] = bad
                    with self.assertRaisesRegex(ValueError, 'lookupTerms'):
                        validate(prefs, views)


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
                for p in prefs[:2]:
                    p['lookupTerms'] = ['新千歳空港'] if p['id'] == 'hokkaido' else ['弘前城']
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
