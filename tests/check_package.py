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
ARCHIVE = ROOT / "dist" / f"passed-at-pick-{VERSION}-practice.zip"
TESTS = ROOT / "test-results" / VERSION
ASSETS = {"app.js", "style.css", "mark.svg", "dispenser.svg", "index.html"}
FILES = ASSETS | {"status", "cases", "_headers", "LICENSE", "THIRD-PARTY-NOTICES.md"}
BIND = ("127.0.0.1", 9283)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def check():
    TESTS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="practice-", dir=TESTS) as tmp:
        folder = Path(tmp).resolve()
        assert folder.parent == TESTS.resolve()
        with ZipFile(ARCHIVE) as archive:
            assert sorted(archive.namelist()) == sorted(FILES)
            for name in FILES:
                archive.extract(name, tmp)
        for name in ASSETS:
            assert (folder / name).read_bytes() == (ROOT / "web" / name).read_bytes()
        assert "no-store" in (folder / "_headers").read_text()
        assert json.loads((folder / "status").read_bytes()) == {"kind": "practice"}
        data = json.loads((folder / "cases").read_bytes())
        assert data["kind"] == "practice" and not data["report"]
        assert [c["team"] for c in data["cards"]] == ["Northstar", "Southbank"]
        assert all("match" not in row for c in data["cards"] for row in c["rows"])
        print(len(FILES), "files", hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(), flush=True)
        with ThreadingHTTPServer(BIND, partial(Quiet, directory=tmp)) as server:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                subprocess.run(["node", "tests/package.mjs", str(TESTS)], cwd=ROOT, check=True)
            finally:
                server.shutdown()
                worker.join()
    with socket.socket() as sock:
        assert sock.connect_ex(BIND) != 0


if __name__ == "__main__":
    check()
