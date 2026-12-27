"""Serve only the files referenced by the application, never the project tree."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTENT_TYPES = {
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
}


def load_assets(token: str) -> dict[str, tuple[str, bytes]]:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    meta = f'<meta name="local-session" content="{token}">'
    page = html.replace("<head>", "<head>" + meta, 1).encode()
    assets = {"/": ("text/html; charset=utf-8", page)}
    assets["/index.html"] = assets["/"]
    paths = set(re.findall(r'(?:src|href)="(web/[^"]+)"', html))
    paths.update(["web/assets/fonts/manrope.woff2", "web/assets/fonts/vazirmatn.woff2"])
    for name in paths:
        # Keep the version in the URL but omit it from the filesystem path.
        path = (ROOT / name.partition("?")[0]).resolve()
        if not path.is_relative_to(ROOT / "web"):
            raise ValueError("Unexpected asset path")
        assets["/" + name] = (CONTENT_TYPES[path.suffix], path.read_bytes())
    return assets
