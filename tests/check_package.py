"""Extract the exact public archive, then serve that root alone to Playwright."""
import hashlib
import json
import socket
import subprocess
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_bytes())["version"]
ARCHIVE = ROOT / "dist" / f"passed-at-pick-{VERSION}.zip"
TESTS = ROOT / "test-results" / VERSION
WEB_FILES = {
    "index.html": "index.html",
    "pairs.html": "pairs.html",
    "wide.js": "wide.js",
    "wide-core.js": "wide-core.js",
    "wide.css": "wide.css",
    "app.js": "app.js",
    "style.css": "style.css",
    "mark.svg": "mark.svg",
    "dispenser.svg": "dispenser.svg",
    "favicon.ico": "favicon.ico",
}
for _asset in sorted((ROOT / "web").glob("*.woff2")) + sorted((ROOT / "web").glob("c-*.webp")):
    WEB_FILES[_asset.name] = _asset.name
DATA_FILES = {
    "data/drafts.json": "drafts.json",
    "data/wide.json": "wide.json",
    "DATA-NOTICE.md": "DATA-NOTICE.md",
}
FILES = set(WEB_FILES) | set(DATA_FILES) | {
    "cases",
    "status",
    "_headers",
    "LICENSE",
    "FONT-LICENSE.txt",
    "THIRD-PARTY-NOTICES.md",
}
BIND = ("127.0.0.1", 9283)


def keys(value):
    if isinstance(value, dict):
        yield from value
        for item in value.values():
            yield from keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from keys(item)


class Quiet(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".ico": "image/x-icon", ".webp": "image/webp", ".woff2": "font/woff2"}

    def log_message(self, *_args):
        pass


def check():
    if not ARCHIVE.is_file():
        raise FileNotFoundError(f"Build the release archive first: {ARCHIVE}")
    TESTS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="package-", dir=TESTS) as tmp:
        folder = Path(tmp).resolve()
        assert folder.parent == TESTS.resolve()
        with ZipFile(ARCHIVE) as archive:
            names = archive.namelist()
            assert names == sorted(FILES)
            assert len(names) == len(set(names))
            archive.extractall(tmp)
        for name, source in WEB_FILES.items():
            assert (folder / name).read_bytes() == (ROOT / "web" / source).read_bytes()
        for name, source in DATA_FILES.items():
            assert (folder / name).read_bytes() == (ROOT / "public-data" / source).read_bytes()
        assert (folder / "cases").read_bytes() == (ROOT / "public-data" / "pairs.json").read_bytes()
        assert (folder / "LICENSE").read_bytes() == (ROOT / "LICENSE").read_bytes()
        headers = (folder / "_headers").read_text(encoding="utf-8")
        assert "Cache-Control: no-store" in headers
        assert "Content-Security-Policy:" in headers
        assert "default-src 'self'" in headers
        assert json.loads((folder / "status").read_bytes()) == {"kind": "public"}
        case_bytes = (folder / "cases").read_bytes()
        data = json.loads(case_bytes)
        drafts = json.loads((folder / "data" / "drafts.json").read_bytes())
        assert data["kind"] == "public" and data["cards"]
        assert len(case_bytes) < 100 * 1024
        assert len(data["cards"]) >= 7
        assert {"match", "series_id", "game_id"}.isdisjoint(keys(data))
        assert all(card["team"] in drafts["teams"] for card in data["cards"])
        assert all(set(card["pair"]).issubset(drafts["champions"]) for card in data["cards"])
        assert all("match" not in row for card in data["cards"] for row in card["rows"])
        print(len(FILES), "files", hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(), flush=True)
        with ThreadingHTTPServer(BIND, partial(Quiet, directory=tmp)) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                subprocess.run(["node", "tests/package.mjs", str(folder)], cwd=ROOT, check=True)
            finally:
                server.shutdown()
                worker.join()
    with socket.socket() as sock:
        assert sock.connect_ex(BIND) != 0


if __name__ == "__main__":
    check()
