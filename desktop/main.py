"""Run from the repository root with python -m desktop.main."""

import argparse
import webbrowser

from desktop.api.server import DashboardServer


def main() -> None:
    parser = argparse.ArgumentParser(description="IP Reports local dashboard")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    with DashboardServer() as server:
        print(f"IP Reports   {server.origin}   |   Ctrl+C to exit", flush=True)
        if not args.no_browser:
            webbrowser.open(server.origin)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
