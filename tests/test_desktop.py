"""Offline checks for the local API and Windows measurement adapter."""

import json
import re
import sys
import unittest
from http.client import HTTPConnection
from threading import Thread
from unittest.mock import patch

from desktop.api.server import DashboardServer
from desktop.engine.ping import ping
from desktop.engine.targets import public_address, resolve_target


class TargetTests(unittest.TestCase):
    def test_literal_addresses(self):
        for address in ("127.0.0.1", "10.1.1.1", "100.64.0.1", "169.254.1.1",
                        "192.0.2.1", "198.18.0.1", "224.1.2.3", "::1"):
            with self.subTest(address=address), self.assertRaises(ValueError):
                public_address(address)
        self.assertEqual(public_address("8.8.8.8"), "8.8.8.8")

    @patch("desktop.engine.targets.socket.gethostbyname")
    def test_invalid_names_never_reach_dns(self, lookup):
        for target in ("", "localhost", "a..b", "01.2.3.4", "0x7f.1", "-a.org",
                       "a.example:22", "https://example.org", "a" * 64 + ".com"):
            with self.subTest(target=target), self.assertRaises(ValueError):
                resolve_target(target)
        lookup.assert_not_called()


@unittest.skipUnless(sys.platform == "win32", "Windows ICMP only")
class PingTests(unittest.TestCase):
    @patch("desktop.engine.ping.windows_api")
    def test_timeout_and_native_error_are_distinct(self, windows_api):
        api = windows_api.return_value
        api.IcmpCreateFile.return_value = 42
        api.IcmpSendEcho.return_value = 0
        with patch("ctypes.get_last_error", return_value=11010):
            self.assertIsNone(ping("127.0.0.1", 900))
        with patch("ctypes.get_last_error", return_value=11050):
            with self.assertRaises(OSError):
                ping("127.0.0.1", 900)
        self.assertEqual(api.IcmpCloseHandle.call_count, 2)

    def test_loopback_adapter(self):
        # Only the native adapter is tested here. The HTTP API rejects loopback.
        self.assertGreaterEqual(ping("127.0.0.1", 1000), 0)


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = DashboardServer(port=0)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()

    def setUp(self):
        dns = patch("desktop.engine.targets.socket.gethostbyname", return_value="8.8.8.8")
        measure = patch("desktop.api.server.ping", return_value=12)
        self.lookup = dns.start()
        self.ping = measure.start()
        self.addCleanup(dns.stop)
        self.addCleanup(measure.stop)

    def request(self, method, path, body=None, headers=None):
        client = HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        try:
            client.request(method, path, body=body, headers=headers or {})
            response = client.getresponse()
            return response.status, response.read()
        finally:
            client.close()

    def post(self, headers=None, raw=None, **changes):
        data = dict(target="example.org", timeout=900, authorized=True, direct=True)
        data.update(changes)
        session = {"Origin": self.server.origin, "X-Session": self.server.token}
        session.update(headers or {})
        body = json.dumps(data) if raw is None else raw
        return self.request("POST", "/sample", body, session)

    def test_page_and_public_files(self):
        code, html = self.request("GET", "/")
        self.assertEqual(code, 200)
        self.assertIn(self.server.token.encode(), html)
        for path in re.findall(r'(?:src|href)="(web/[^"]+)"', html.decode()):
            self.assertEqual(self.request("GET", "/" + path)[0], 200)
        for path in ("/desktop/main.py", "/.git/config", "/web/../README.md"):
            self.assertEqual(self.request("GET", path)[0], 404)

    def test_reject_invalid_requests(self):
        for headers in ({"Origin": "https://example.org"}, {"X-Session": "invalid"},
                        {"Host": "example.org"}):
            self.assertEqual(self.post(headers=headers)[0], 403)
        for changes in ({"timeout": 299}, {"timeout": 5001}, {"timeout": True},
                        {"authorized": 1}, {"direct": False}, {"target": "127.0.0.1"}):
            self.assertEqual(self.post(**changes)[0], 400)
        self.assertEqual(self.post(raw="{")[0], 400)
        self.assertEqual(self.post(raw="x" * 1025)[0], 413)
        self.lookup.assert_not_called()
        self.ping.assert_not_called()

    def test_reject_nonpublic_dns(self):
        self.lookup.return_value = "192.168.1.5"
        self.assertEqual(self.post()[0], 400)
        self.ping.assert_not_called()

    def test_success_and_timeout(self):
        status, body = self.post()
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"address": "8.8.8.8", "ms": 12})
        self.ping.assert_called_once_with("8.8.8.8", 900)
        self.ping.return_value = None
        self.assertIsNone(json.loads(self.post()[1])["ms"])

    def test_busy_and_error_recovery(self):
        with self.server.measurement:
            self.assertEqual(self.post()[0], 409)
        self.ping.side_effect = OSError("Local error")
        self.assertEqual(self.post()[0], 422)
        self.ping.side_effect = None
        self.assertEqual(self.post()[0], 200)


if __name__ == "__main__":
    unittest.main()
