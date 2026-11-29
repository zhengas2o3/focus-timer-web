"""Dependency-free structural and syntax checks for the static application."""
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        for attr in ('src', 'poster'):
            if attrs.get(attr):
                self.assets.append(attrs[attr])
        if tag == 'link' and attrs.get('href'):
            self.assets.append(attrs['href'])


class AppChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = PageParser()
        cls.page.feed((ROOT / 'index.html').read_text())
        cls.js = (ROOT / 'app.js').read_text()

    def test_local_assets_exist(self):
        self.assertTrue(self.page.assets)
        for asset in self.page.assets:
            url = urlsplit(asset)
            if not url.scheme and not url.netloc and url.path:
                with self.subTest(asset=asset):
                    self.assertTrue((ROOT / unquote(url.path).lstrip('/')).is_file())

    def test_unique_dom_ids(self):
        self.assertEqual(len(self.page.ids), len(set(self.page.ids)))

    def test_javascript_dom_references(self):
        ids = set(self.page.ids)
        literal_ids = re.findall(r"(?:\$|document\.getElementById)\(\s*['\"]([^'\"]+)['\"]\s*\)", self.js)
        self.assertTrue(literal_ids)
        for dom_id in literal_ids:
            with self.subTest(id=dom_id):
                self.assertIn(dom_id, ids)
        # Expand the mode-based ID families used by the timer and settings.
        prefixes = re.findall(r"\$\(['\"]([^'\"]+)['\"]\s*\+\s*mode\)", self.js)
        for prefix in prefixes:
            for mode in ('focus', 'short', 'long'):
                self.assertIn(prefix + mode, ids)

    @unittest.skipUnless(shutil.which('node'), 'node is unavailable')
    def test_javascript_syntax(self):
        result = subprocess.run(['node', '--check', str(ROOT / 'app.js')], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
