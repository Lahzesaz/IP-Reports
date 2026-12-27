# IP Reports

Open [index.html](index.html) directly in a modern browser. No build or server is required. Enter public IPv4 addresses or hostnames, or import TXT, CSV or XLSX lists. Save valid targets in the local browser catalog. This step checks syntax only. The current prototype also supports local CSV review, a synthetic sample and an optional browser response-time test. The original desktop engine is not bundled.

- [Product map and implementation status](docs/product-map.md)
- [Measurement and report rules](docs/measurements.md)
- [Source layout and verification](docs/structure.md)
- [راهنمای فارسی](README.fa.md)

Run `node tests/structure.cjs` and `node tests/targets.cjs` after moving files or editing translations.

Choose Configure analysis to review timing, scope and estimated counts. Download plan saves a local text draft including target names. No network test runs from this screen. Run `node tests/plan.cjs` to verify the planner.
