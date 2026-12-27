# IP Reports

Open [index.html](index.html) directly in a modern browser. No build or server is required. Enter public IPv4 addresses or hostnames, or import TXT, CSV or XLSX lists. Save valid targets in the local browser catalog. This step checks syntax only. The current prototype also supports local CSV review, a synthetic sample and an optional browser response-time test. The original desktop engine is not bundled.

- [Product map and implementation status](docs/product-map.md)
- [Measurement and report rules](docs/measurements.md)
- [Source layout and verification](docs/structure.md)
- [راهنمای فارسی](README.fa.md)

Run `node tests/structure.cjs` and `node tests/targets.cjs` after moving files or editing translations.

Choose Configure analysis to review timing, scope and estimated counts. Download plan saves a local text draft including target names. A static page cannot run this plan. Run `node tests/plan.cjs` to verify the planner.

## Windows local ping

With Python 3.11+ installed on Windows, run [Start-Windows.cmd](Start-Windows.cmd). The launcher creates or reuses .venv without downloading packages. Keep the console open. The browser opens on 127.0.0.1 port 41783. This origin has separate browser storage from file and hosted pages. Press Ctrl+C in the console to close the host.

Enter authorized public IPv4 addresses or hostnames and choose **Configure analysis**. Case and network names are optional. Review the Ping settings, confirm permission and direct testing, then choose **Start test**. When the test finishes, choose **View results**.

DNS uses the first resolved public IPv4 or rejects a nonpublic answer. Requests are sequential. Each round covers the entire list before the interval begins. Other checks remain draft-only. Latency uses Windows reply time. The Python engine calls the Windows ICMP API directly. Timeouts count toward loss. Local failures pause the run. Retry or skip that destination for this round. Skipped samples are excluded from loss.

Pause finishes the outstanding sample. Stop excludes unfinished samples. Refreshing the same tab restores a checkpoint for manual resume when session storage is available. Viewing results or returning to input removes the checkpoint. Export a full JSON report before leaving results to retain raw Ping samples.

## Development

From the repository root, run `.venv\Scripts\python.exe -m desktop.main --no-browser` to skip automatic browser launch. Restart the host after editing web assets. The Windows runtime uses the standard library only. See [requirements.txt](requirements.txt).

Run `.venv\Scripts\python.exe -m unittest discover -s tests -v` for the Python host and loopback tests. Node.js is optional for browser code tests including `node tests/run.cjs`. The app itself does not require Node.js.

## History and comparison

Save report stores the full result in IndexedDB for the current browser and origin. Paused runs have a separate Save and exit action. Reopening a checkpoint requires manual resume. Keep a separate export before clearing site data.

Save a Baseline and then an After change run with matching settings. Select both in History. The local Python host calculates eligible changes. Imported reports and browser measurements support side-by-side viewing only. See [comparison rules](docs/measurements.md).

## Cases and settings

Create a case for a target, link saved reports and record observations or host health JSON. Matching case names link automatically. Case exports include evidence and linked reports.

Settings controls language, network, profile and timeout defaults. Import a local list of IPv4 addresses or CIDR prefixes, one per line, to display membership in results. A JSON backup includes saved reports, cases, catalog, preferences and rules. Restoring replaces the current site's saved data. Keep backups private.

## Report exchange

Use Open report to review a CSV or an IP Reports report JSON locally. The export menu offers three formats.

- Full JSON keeps every row and the original run context, including raw Ping samples if the source contains them. Keep this file private.
- Shareable JSON keeps numeric metrics and known result statuses for the filtered rows. It substitutes destination labels within the file and omits original addresses, provider, location, case and network names, notes, timestamps and raw samples. Labels can refer to different destinations in each export.
- CSV keeps selected columns from the filtered rows, including original destination details. Use it for spreadsheets.

A report JSON contains one report. Use Settings for a backup of all stored app data.
