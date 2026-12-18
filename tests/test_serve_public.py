import json
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest.mock import patch

import serve


class PublicServer(unittest.TestCase):
    def probe(self, argv, public_data, expected_cases, expected_status=None):
        class ProbeServer(ThreadingHTTPServer):
            def serve_forever(instance):
                worker = Thread(target=super().serve_forever)
                worker.start()
                try:
                    requests = [("/cases", expected_cases)]
                    if expected_status is not None:
                        requests.append(("/status", expected_status))
                    for path, expected in requests:
                        with self.subTest(path=path, argv=argv):
                            connection = HTTPConnection(*instance.server_address, timeout=3)
                            try:
                                connection.request(
                                    "GET", path, headers={"Host": "127.0.0.1:0"}
                                )
                                response = connection.getresponse()
                                self.assertEqual(response.status, expected[0])
                                if expected[0] == 200:
                                    payload = json.loads(response.read())
                                    if expected[1] is None:
                                        self.assertEqual(payload["kind"], "practice")
                                        self.assertTrue(payload["cards"])
                                    else:
                                        self.assertEqual(payload, expected[1])
                                else:
                                    response.read()
                            finally:
                                connection.close()
                finally:
                    instance.shutdown()
                    worker.join()

        with (
            patch.object(serve, "PUBLIC_DATA", public_data),
            patch.object(serve, "ThreadingHTTPServer", ProbeServer),
            patch("sys.argv", ["serve.py", *argv, "--port", "0"]),
        ):
            serve.run()

    def test_public_file_is_default_and_missing_file_is_not_a_fixture(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            expected = {"version": 1, "kind": "public", "cards": [], "report": {}}
            (folder / "pairs.json").write_text(json.dumps(expected), encoding="utf-8")
            self.probe([], folder, (200, expected), (200, {"kind": "public"}))
            (folder / "pairs.json").unlink()
            self.probe([], folder, (404, None), (200, {"kind": "unavailable"}))

    def test_fixture_flag_is_required_for_practice_cards(self):
        with TemporaryDirectory() as tmp:
            self.probe(["--fixture"], Path(tmp), (200, None))


if __name__ == "__main__":
    unittest.main()