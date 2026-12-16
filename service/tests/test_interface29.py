"""Check the UI contract of the workspace and the offline and server ledger."""
import base64
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
UI = ROOT / "frontend"
sys.path.insert(0, str(ROOT / "service"))
from money.appearance import themed
from money.client import money_page


class StyleTests(unittest.TestCase):
    def test_both_clients_include_the_same_type_scale_and_fonts(self):
        expected = (UI / "typography.css").read_text("utf-8")
        pages = [(ROOT / "EGOX-Operations-v29.html").read_text("utf-8"),
                 money_page(True).decode(), money_page(False).decode()]
        fonts = {p.read_bytes() for p in (UI / "assets").glob("inter-*.woff2")}
        self.assertEqual(4, len(fonts))
        for page in pages:
            css = page.split("</head>", 1)[0]
            self.assertIn(expected, css)
            self.assertNotIn("{{base64:", css)
            self.assertIn("U+0400-045F", css)
            src = re.findall(r"data:font/woff2;base64,([A-Za-z0-9+/=]+)", css)
            self.assertEqual(fonts, {base64.b64decode(item, validate=True) for item in src})

    def test_component_text_uses_declared_sizes_and_weights(self):
        sheet = (UI / "typography.css").read_text("utf-8")
        names = set(re.findall(r"(--(?:type|weight)-[\w-]+)\s*:", sheet))
        self.assertIn("--type-body:13px", sheet)
        self.assertIn("--type-heading:14px", sheet)
        for path in UI.rglob("*.css"):
            if path.name == "fonts.css" or "vendor" in path.parts:
                continue
            with self.subTest(css=path.name):
                css = path.read_text("utf-8")
                self.assertFalse(set(re.findall(r"var\((--(?:type|weight)-[\w-]+)", css)) - names)
                raw = re.findall(r"font-size:\s*([0-9.]+(?:px|em|rem|vw|pt|%))", css)
                self.assertTrue(set(raw) <= {"10.2pt"}, (path, raw))
                self.assertNotRegex(css, r"font-weight:\s*[1-9]\d\d")
                self.assertNotRegex(css, r"font:\s*(?:\d{3}\s+)?\d+(?:\.\d+)?(?:px|em|rem|vw)\b")

    def test_light_colors_cover_text_lines_and_charts(self):
        for token in ("--tl-text", "--tl-sub", "--an-sub", "--mute", "--border22", "--an-line"):
            css = themed(":root{" + token + ":#909090}")
            self.assertIn(token + ":var(--lt0,#909090)", css)
            self.assertIn(':root[data-theme="light"]', css)
            self.assertNotIn("--lt0:#909090", css)

