import json
import re
import unittest
from pathlib import Path
from zipfile import ZipFile

import package_demo


ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
URL_PATTERN = re.compile(r"""url\(\s*[\"']?([^\"')\s]+)[\"']?\s*\)""", re.IGNORECASE)


class BundledFonts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = (WEB / "wide.css").read_text(encoding="utf-8")

    def test_font_face_files_exist_and_are_woff2(self):
        face_blocks = re.findall(r"@font-face\s*{([^}]*)}", self.css, re.DOTALL)
        referenced_files = set()

        for block in face_blocks:
            sources = URL_PATTERN.findall(block)
            self.assertTrue(sources, "Each @font-face must have a src URL.")
            for source in sources:
                self.assertTrue(source.startswith("/"), source)
                relative_path = source[1:]
                font_path = WEB / relative_path
                self.assertTrue(font_path.is_file(), f"Missing font file: {font_path}")
                self.assertTrue(
                    font_path.read_bytes().startswith(b"wOF2"),
                    f"Not a WOFF2 file: {font_path}",
                )
                referenced_files.add(relative_path)

        bundled_files = {path.name for path in WEB.glob("*.woff2")}
        self.assertEqual(referenced_files, bundled_files)

    def test_serif_and_sans_first_families_have_font_faces(self):
        face_blocks = re.findall(r"@font-face\s*{([^}]*)}", self.css, re.DOTALL)
        face_families = {
            match.group(2).strip()
            for block in face_blocks
            if (match := re.search(r"font-family\s*:\s*([\"'])(.*?)\1", block))
        }

        for variable in ("serif", "sans"):
            match = re.search(rf"--{variable}\s*:\s*([^;]+);", self.css)
            self.assertIsNotNone(match, f"Missing --{variable} declaration.")
            first_family = match.group(1).split(",", 1)[0].strip().strip("\"'")
            self.assertIn(first_family, face_families)

    def test_server_route_accepts_font_and_picture_paths(self):
        server_source = (ROOT / "serve.py").read_text(encoding="utf-8")
        match = re.search(
            r"re\.fullmatch\(\s*r([\"'])(.*?)\1\s*,\s*path\s*\)",
            server_source,
        )
        self.assertIsNotNone(match, "Missing the static asset handler pattern.")
        handler_pattern = re.compile(match.group(2))

        paths = {
            "/c-orianna.webp",
            "/playfair-display-700-normal.woff2",
            "/dm-sans-700-normal.woff2",
        }
        paths.update(
            source
            for block in re.findall(r"@font-face\s*{([^}]*)}", self.css, re.DOTALL)
            for source in URL_PATTERN.findall(block)
        )
        for path in paths:
            with self.subTest(path=path):
                self.assertIsNotNone(handler_pattern.fullmatch(path))

        self.assertRegex(server_source, r"[\"']\.woff2[\"']\s*:\s*[\"']font/woff2[\"']")

    def test_demo_archive_contains_fonts_pictures_and_license(self):
        version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
        expected_archive = ROOT / "dist" / f"passed-at-pick-{version}.zip"
        archive_path = package_demo.build()
        self.assertEqual(archive_path, expected_archive)

        expected_files = {
            path.name for path in WEB.glob("*.woff2")
        } | {
            path.name for path in WEB.glob("c-*.webp")
        } | {"FONT-LICENSE.txt"}
        with ZipFile(expected_archive) as archive:
            self.assertTrue(expected_files <= set(archive.namelist()))
            self.assertIn(
                b"SIL OPEN FONT LICENSE Version 1.1",
                archive.read("FONT-LICENSE.txt"),
            )

    def test_font_license_names_sil_open_font_license_version(self):
        license_text = (ROOT / "FONT-LICENSE.txt").read_text(encoding="utf-8")
        self.assertIn("SIL OPEN FONT LICENSE Version 1.1", license_text)

    def test_css_urls_are_local(self):
        urls = URL_PATTERN.findall(self.css)
        remote_urls = [url for url in urls if url.lower().startswith("http")]
        self.assertEqual(remote_urls, [])


if __name__ == "__main__":
    unittest.main()