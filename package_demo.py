"""Create a deterministic static package from checked in public assets."""

import json
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

PROJECT = Path(__file__).resolve().parent
WEB_FILES = {
    "index.html": PROJECT / "web" / "index.html",
    "pairs.html": PROJECT / "web" / "pairs.html",
    "wide.js": PROJECT / "web" / "wide.js",
    "wide-core.js": PROJECT / "web" / "wide-core.js",
    "wide.css": PROJECT / "web" / "wide.css",
    "app.js": PROJECT / "web" / "app.js",
    "style.css": PROJECT / "web" / "style.css",
    "mark.svg": PROJECT / "web" / "mark.svg",
    "dispenser.svg": PROJECT / "web" / "dispenser.svg",
    "favicon.ico": PROJECT / "web" / "favicon.ico",
}
for _asset in sorted((PROJECT / "web").glob("*.woff2")) + sorted((PROJECT / "web").glob("c-*.webp")):
    WEB_FILES[_asset.name] = _asset
PUBLIC_FILES = {
    "data/drafts.json": PROJECT / "public-data" / "drafts.json",
    "data/wide.json": PROJECT / "public-data" / "wide.json",
    "DATA-NOTICE.md": PROJECT / "public-data" / "DATA-NOTICE.md",
}
ROOT_FILES = {
    "LICENSE": PROJECT / "LICENSE",
    "FONT-LICENSE.txt": PROJECT / "FONT-LICENSE.txt",
    "THIRD-PARTY-NOTICES.md": PROJECT / "THIRD-PARTY-NOTICES.md",
}
FILES = set(WEB_FILES) | set(PUBLIC_FILES) | set(ROOT_FILES) | {
    "cases",
    "status",
    "_headers",
}


def build():
    info = json.loads((PROJECT / "package.json").read_text())
    folder = PROJECT / "dist"
    folder.mkdir(exist_ok=True)
    output = folder / (info["name"] + "-" + info["version"] + ".zip")
    sources = {**WEB_FILES, **PUBLIC_FILES, **ROOT_FILES}
    for destination, source in sources.items():
        if not source.is_file():
            raise FileNotFoundError(f"Missing package source for {destination}: {source}")
    items = {
        destination: source.read_bytes()
        for destination, source in {**WEB_FILES, **PUBLIC_FILES, "LICENSE": ROOT_FILES["LICENSE"], "FONT-LICENSE.txt": ROOT_FILES["FONT-LICENSE.txt"]}.items()
    }
    notices = ROOT_FILES["THIRD-PARTY-NOTICES.md"].read_text(encoding="utf-8")
    items["THIRD-PARTY-NOTICES.md"] = notices.replace("(web/", "(").replace("(public-data/", "(").encode("utf-8")
    pairs = PROJECT / "public-data" / "pairs.json"
    if not pairs.is_file():
        raise FileNotFoundError(f"Missing package source for cases: {pairs}")
    items["cases"] = pairs.read_bytes()
    items["status"] = b'{"kind":"public"}'
    items["_headers"] = (
        b"/*\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\n"
    )
    if set(items) != FILES:
        raise RuntimeError("The package file list does not match the release manifest.")
    with ZipFile(output, "w") as archive:
        for name, content in sorted(items.items()):
            record = ZipInfo(name, (2026, 11, 18, 0, 0, 0))
            record.create_system = 3
            record.external_attr = 0o100644 << 16
            archive.writestr(
                record, content, compress_type=ZIP_DEFLATED, compresslevel=9
            )
    print(output.name, sha256(output.read_bytes()).hexdigest())
    return output


if __name__ == "__main__":
    build()
