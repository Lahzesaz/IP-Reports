"""Local dashboard server. Only one measurement may be active at a time."""

import json
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock

from desktop.api.assets import load_assets
from desktop.engine.analysis import analyze
from desktop.engine.comparison import compare_reports
from desktop.engine.ping import ping
from desktop.engine.targets import validate_sample


class DashboardServer(ThreadingHTTPServer):
    def __init__(self, port: int = 41783):
        self.token = secrets.token_urlsafe(32)
        self.assets = load_assets(self.token)
        self.measurement = Lock()
        super().__init__(("127.0.0.1", port), DashboardHandler)
        self.host = f"127.0.0.1:{self.server_port}"
        self.origin = f"http://{self.host}"


class DashboardHandler(BaseHTTPRequestHandler):
    server: DashboardServer
    timeout = 15

    def log_message(self, format: str, *args: object) -> None:
        # Keep request details and local session data out of console logs.
        pass

    def send(self, code: int, body: bytes = b"", content_type: str = "text/plain") -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; "
            "frame-ancestors 'none'; base-uri 'none'",
        )
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.headers.get("Host") != self.server.host:
            self.send(403)
            return
        asset = self.server.assets.get(self.path)
        if asset is None:
            self.send(404)
            return
        content_type, body = asset
        self.send(200, body, content_type)

    def valid_session(self) -> bool:
        token = self.headers.get("X-Session", "")
        return (
            self.path in ("/sample", "/analysis", "/compare")
            and self.headers.get("Host") == self.server.host
            and self.headers.get("Origin") == self.server.origin
            and token.isascii()
            and secrets.compare_digest(token, self.server.token)
        )

    def do_POST(self) -> None:
        if not self.valid_session():
            self.send(403)
            return
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal() or "Transfer-Encoding" in self.headers:
            self.send(400)
            return
        limit = 1024 if self.path == "/sample" else 1024 * 1024
        if len(length) > 7 or int(length) > limit:
            self.send(413)
            return
        if self.path in ("/analysis", "/compare"):
            try:
                data = json.loads(self.rfile.read(int(length)))
                results = analyze(data) if self.path == "/analysis" else compare_reports(data)
            except (ValueError, TypeError, KeyError, AttributeError, RecursionError):
                self.send(400)
            else:
                self.send(200, json.dumps(results).encode(), "application/json")
            return
        if not self.server.measurement.acquire(blocking=False):
            self.send(409)
            return
        try:
            data = json.loads(self.rfile.read(int(length)))
            address, timeout = validate_sample(data)
            result = {"address": address, "ms": ping(address, timeout)}
        except (ValueError, RecursionError):
            self.send(400)
        except OSError:
            self.send(422)
        else:
            self.send(200, json.dumps(result).encode(), "application/json")
        finally:
            self.server.measurement.release()
