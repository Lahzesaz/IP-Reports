# Source layout

The root entry stays at the same path for local files and project hosting. Both screens share one HTML document. Classic scripts load in the order listed in index.html so local use requires no fetch for templates or translations.

| Path | Responsibility |
| --- | --- |
| [index.html](../index.html) | Document, shared navigation, start and overview markup, script order |
| [web/app.js](../web/app.js) | Shared state, language switching, navigation and event binding |
| [web/pages/start.js](../web/pages/start.js) | Start view and browser test progress |
| [web/pages/catalog.js](../web/pages/catalog.js) | IP-01 review, IP-02 local storage, filters and selection |
| [web/services/targets.js](../web/services/targets.js) | Address validation, deduplication and table headings |
| [web/services/workbook.js](../web/services/workbook.js) | XLSX cell extraction with bundled fflate |
| [web/styles/targets.css](../web/styles/targets.css) | Intake and catalog layout |
| [web/pages/plan.js](../web/pages/plan.js) | IP-03 form, live summary and bilingual text download |
| [web/services/plan.js](../web/services/plan.js) | Profiles, bounds, permissions and estimated counts |
| [web/styles/plan.css](../web/styles/plan.css) | Responsive analysis plan layout |
| [Start-Windows.cmd](../Start-Windows.cmd) and [desktop/main.py](../desktop/main.py) | Prepare the project environment and start the Windows app |
| [desktop/api/server.py](../desktop/api/server.py) | Loopback session, HTTP endpoints and single measurement lock |
| [desktop/api/assets.py](../desktop/api/assets.py) | Dashboard HTML and allowed local files |
| [desktop/engine/targets.py](../desktop/engine/targets.py) | Validate requests and resolved public IPv4 addresses |
| [desktop/engine/ping.py](../desktop/engine/ping.py) | Windows ICMP adapter. A timeout is distinct from a local error |
| [tests/test_desktop.py](../tests/test_desktop.py) | Python unit and HTTP tests, plus a Windows loopback check |
| [web/pages/run.js](../web/pages/run.js) | IP-04 progress, session checkpoint and controls |
| [web/services/samples.js](../web/services/samples.js) | Per-target and per-round progress, checkpoint migration, statistics and missing replies |
| [web/styles/run.css](../web/styles/run.css) | Run controls and status layout |
| [desktop/engine/analysis.py](../desktop/engine/analysis.py) | IP-05 final round statistics and quality weights |
| [web/services/analysis.js](../web/services/analysis.js) | Local analysis request, target aggregation and sorting |
| [web/components/insights.js](../web/components/insights.js) | Response counts, latency histogram and record detail |
| [web/styles/insights.css](../web/styles/insights.css) | Responsive insight cards, filters and detail dialog |
| [web/services/summaries.js](../web/services/summaries.js) | IP-07 grouping and statistics for the filtered dashboard |
| [web/components/summaries.js](../web/components/summaries.js) and [styles](../web/styles/summaries.css) | Provider and stability tables with CSV export |
| [web/pages/results.js](../web/pages/results.js) | Report state, cards, chart, filters and table |
| [web/components/globe.js](../web/components/globe.js) | Canvas projection, animation, pointer and keyboard input |
| [web/services/reports.js](../web/services/reports.js) | CSV validation, localized headers and export |
| [web/services/report-exchange.js](../web/services/report-exchange.js) | Full report JSON and shareable metrics |
| [web/services/http.js](../web/services/http.js) | Optional browser timing for fixed destinations |
| [web/locales](../web/locales) | English and Persian labels, same keys in both files |
| [web/styles/theme.css](../web/styles/theme.css) | Shared typography, colors, layout and responsive rules |
| [web/assets](../web/assets) | Brand artwork and bundled font files |
| [web/data](../web/data) | Synthetic examples and derived world-atlas geography |
| [web/vendor](../web/vendor) and [web/licenses](../web/licenses) | Papa Parse, fflate and third-party notices |
| [tests](../tests) | Repeatable checks using synthetic data |
| [docs](.) | Product status, measurements and source map |

## History and comparison

- [web/services/history.js](../web/services/history.js) stores snapshots in IndexedDB and pairs visible observations.
- [web/pages/history.js](../web/pages/history.js) and [web/styles/history.css](../web/styles/history.css) provide report selection, resume and comparison views.
- [desktop/engine/comparison.py](../desktop/engine/comparison.py) validates local run compatibility and computes changes. The desktop directory contains the local runtime launched on Windows. The same browser interface serves both runtime modes.
- Run `node tests/history.cjs` and the Python suite to check matching and compatibility.

## Cases and settings

- [Cases](../web/pages/cases.js) links saved reports by case name or explicit report ID. Evidence is stored with its source and timestamp. Deleting a case preserves history.
- [Settings](../web/pages/settings.js) manages defaults, local IP membership and browser data. [Management styles](../web/styles/management.css) are shared by both dialogs.
- [Storage](../web/services/storage.js) validates JSON backups and indexes IPv4 prefixes. IndexedDB stores cases and history. Browser local storage holds preferences, rules and catalog data. Importing a backup replaces the saved data for this origin.

## Change workflow

1. Locate the feature ID in the [product map](product-map.md). Update its status and file links when work moves.
2. Keep screen behavior in pages, reusable UI in components and file or network operations in services. Add both language keys together. Keep the two screens on the shared theme.
3. Keep local host code in desktop/. Keep runtime data, .tools/, personal catalogs, backups and raw exports outside the published files. The archive is a reference, never a deployment artifact.
4. Run `.venv\Scripts\python.exe -m unittest discover -s tests` for the desktop. For the browser, run `node tests/structure.cjs`, `node tests/targets.cjs`, `node tests/plan.cjs`, `node tests/run.cjs`, `node tests/storage.cjs` and `node tests/analysis.cjs` from the root. Open index.html, switch languages, use the sample, filter, export, reimport and return home. Check keyboard navigation and a 360 px viewport. No external test is needed for this check.
5. Review the file list and confirm the status table before publishing. No publishing workflow is configured yet.
