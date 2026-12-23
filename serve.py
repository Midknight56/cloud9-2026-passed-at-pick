"""Local preview. Never copies or serves source data, credentials or arbitrary files."""

import argparse
import json
import os
import re
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PROJECT = Path(__file__).resolve().parent
WEB = PROJECT / "web"
PUBLIC_DATA = PROJECT / "public-data"
CLOSE = datetime(2027, 2, 3, 23, tzinfo=timezone.utc)


def outside(name):
    target = Path(name).resolve()
    if target.is_relative_to(PROJECT) or not name:
        raise ValueError("Keep personal contest results outside this project.")
    return target


def scope_allowed(now=None):
    return (now or datetime.now(timezone.utc)) < CLOSE and not os.getenv("STL_STOP")


def is_available(private_file):
    return bool(
        private_file
        and scope_allowed()
        and private_file.is_file()
        and not private_file.with_suffix(".stop").exists()
    )


def payload(private_file, sample):
    if is_available(private_file):
        try:
            data = private_file.read_bytes()
            if is_available(private_file):
                return data
        except OSError:
            pass
    return sample


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=9183)
    parser.add_argument(
        "--prepare", help="Write computed local results outside the checkout"
    )
    parser.add_argument(
        "--source", help="Use a local prepared case file until permission ends"
    )
    parser.add_argument(
        "--fixture", action="store_true", help="Serve the practice cards for tests"
    )
    parser.add_argument(
        "--open", action="store_true", help="Launch your default browser"
    )
    from analysis.scope import FIELDS, parse_scope

    parser.add_argument(
        "--where",
        action="append",
        default=[],
        metavar="FIELD=VALUE",
        help="Limit preparation by " + ", ".join(FIELDS),
    )
    parser.add_argument(
        "--start", help="Include study games starting this day (YYYY-MM-DD)"
    )
    parser.add_argument(
        "--end", help="Include study games through this day (YYYY-MM-DD)"
    )
    args = parser.parse_args()
    try:
        scope = parse_scope(args.where, args.start, args.end)
    except ValueError as err:
        parser.error(str(err))
    if scope and not args.prepare:
        parser.error("Choose --prepare with filters.")
    if args.source and args.prepare:
        parser.error("Prepare a local study before serving it.")
    if args.prepare:
        target = outside(args.prepare)
        if not scope_allowed() or target.with_suffix(".stop").exists():
            raise SystemExit("Contest data access is closed.")
        from analysis.prepare import build

        item = build(scope)
        if (
            not item["cards"]
            or not scope_allowed()
            or target.with_suffix(".stop").exists()
        ):
            raise SystemExit("No verified cases available")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(item, ensure_ascii=False), encoding="utf-8")
        print(f"Prepared {len(item['cards'])} local cases.")
        return
    fixture = None
    if args.fixture:
        from analysis.sample import sample_cases

        fixture = json.dumps(
            {"kind": "practice", "cards": sample_cases(), "report": {}}
        ).encode()
    private_file = outside(args.source) if args.source else None
    public_file = PUBLIC_DATA / "pairs.json"
    if private_file and not private_file.is_file():
        raise SystemExit("Missing local results. Use --prepare first.")
    if is_available(private_file):
        try:
            prepared = json.loads(private_file.read_bytes())
            required = {
                "team", "event", "patch", "role", "dates", "pair", "rows",
                "unresolved", "scopes", "roster",
            }
            if (
                prepared.get("kind") != "historical"
                or not prepared.get("cards")
                or not required <= set(prepared["cards"][0])
            ):
                raise ValueError
        except (ValueError, AttributeError, KeyError, TypeError, IndexError, OSError):
            raise SystemExit(
                "Wrong or incomplete study file. Use this project's --prepare first."
            ) from None
    if not (WEB / "app.js").exists():
        raise SystemExit("Compile the app first with npm run build.")

    class Handler(SimpleHTTPRequestHandler):
        extensions_map = {
            **SimpleHTTPRequestHandler.extensions_map,
            ".ico": "image/x-icon",
            ".svg": "image/svg+xml",
            ".webp": "image/webp",
            ".woff2": "font/woff2",
        }

        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(WEB), **kw)

        def end_headers(self):
            self.send_header("Cache-Control", "no-store, max-age=0")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header(
                "Content-Security-Policy",
                "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
            )
            super().end_headers()

        def do_HEAD(self):
            self.send_error(405)

        def do_GET(self):
            if self.headers.get("Host") not in (
                f"127.0.0.1:{args.port}",
                f"localhost:{args.port}",
            ):
                self.send_error(403)
                return
            path = urlsplit(self.path).path
            if path == "/cases":
                if private_file:
                    data = payload(private_file, fixture)
                elif fixture is not None:
                    data = fixture
                else:
                    try:
                        data = public_file.read_bytes()
                    except OSError:
                        data = None
                if data is None:
                    self.send_error(404)
                    return
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif path == "/status":
                if private_file:
                    kind = (
                        "historical" if is_available(private_file)
                        else "practice" if fixture is not None
                        else "unavailable"
                    )
                elif fixture is not None:
                    kind = "practice"
                else:
                    kind = "public" if public_file.is_file() else "unavailable"
                data = json.dumps({"kind": kind}).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif path in ("/data/drafts.json", "/data/wide.json"):
                filename = path.rsplit("/", 1)[-1]
                try:
                    data = (PUBLIC_DATA / filename).read_bytes()
                except OSError:
                    self.send_error(404)
                    return
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif re.fullmatch(r"/(?:c-[a-z0-9]+\.webp|[a-z0-9-]+\.woff2)", path) and (WEB / path[1:]).is_file():
                super().do_GET()
            elif path in (
                "/pairs.html",
                "/wide.js",
                "/wide-core.js",
                "/wide.css",
                "/",
                "/index.html",
                "/app.js",
                "/style.css",
                "/mark.svg",
                "/dispenser.svg",
                "/favicon.ico",
            ):
                super().do_GET()
            else:
                self.send_error(404)

    class Server(ThreadingHTTPServer):
        # A page asks for many pictures at once. The default line of 5 turns some away.
        request_queue_size = 128

    with Server(("127.0.0.1", args.port), Handler) as server:
        print(f"Open http://127.0.0.1:{args.port}  (Ctrl+C to stop)", flush=True)
        try:
            if args.open:
                import webbrowser

                webbrowser.open_new_tab(f"http://127.0.0.1:{args.port}")
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    run()
