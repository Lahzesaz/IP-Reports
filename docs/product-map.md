# IP Reports product map

Baseline: the supplied v2.0 archive, internally marked 2.0-preview. Source references below refer to files inside that archive. The five original tabs are test, results, catalog, cases and settings. Progress was embedded in test. History and comparison were embedded in results. The proposed flow exposes them as distinct steps without duplicating screens.

## Intended journey

Choose or import destinations → validate and review → configure authorized measurements → track progress → inspect results → compare or export. An existing report enters directly at results. Browser timing remains a separate optional diagnostic. The web app can review local reports without any live requests. Direct Ping uses the local Windows launcher.

| ID | Screen and original reference | Current implementation | Completion check |
| --- | --- | --- | --- |
| IP-01 | New analysis, ui/index.html tab-test, core.py parse_targets and import_targets | Implemented locally in [intake](../web/services/targets.js) and [workbook](../web/services/workbook.js) | Manual input, TXT, CSV and XLSX destination import, separate valid, invalid and duplicate counts. Preserve source, provider and location. Distinguish a target list from a completed report. |
| IP-02 | Catalog, tab-catalog, DB.catalog and add_catalog | Implemented in [catalog](../web/pages/catalog.js) | Search, filter by country and provider, select visible entries, add a destination and send selection to IP-01. |
| IP-03 | Test plan, ui/app.js plan and config, core.py validate_config | [Planner](../web/pages/plan.js) and [validation](../web/services/plan.js) support Windows Ping setup and static TXT drafts | Show optional network and case, stage, profile and timing. Require authorization and separate consent for external lookups. |
| IP-04 | Progress, progressPanel, Engine and /api/control | Partial. [Python host for Windows](../desktop/api/server.py) and [run screen](../web/pages/run.js) support sequential Ping across authorized destinations in each round. Resume within the same tab. Retry or skip a failed measurement. Other checks remain pending. | Show tasks completed, elapsed time, ETA, live results, pause, stop, resume and interrupted runs. |
| IP-05 | Dashboard, tab-results, renderResults and flatten | Implemented in [results](../web/pages/results.js), [insights](../web/components/insights.js), [Python analysis](../desktop/engine/analysis.py) and [globe](../web/components/globe.js) | Keep statuses and unresolved rows visible. Add sortable quality, detail, coverage and measured counts. Map known countries only. |
| IP-06 | History and comparison, DB.runs, compare_runs, auto_before | [History](../web/pages/history.js) and [comparison](../desktop/engine/comparison.py) implemented with manual report selection | Reopen, resume or retry a saved run. Explain incompatible pairs before displaying differences. |
| IP-07 | Provider and stability summaries, provider_summary and stability_summary | [Filtered summaries](../web/components/summaries.js) and CSV exports available in both views | Group by provider and by target plus resolved IP across rounds. Show sample counts and missing values. |
| IP-08 | Cases, tab-cases, DB.evidence and export_case | [Cases](../web/pages/cases.js), linked reports, evidence and JSON export implemented | Associate baseline and follow-up runs, manual evidence, route observations and imported host health with a case. Never infer a pass from missing evidence. |
| IP-09 | Settings, tab-settings, Studio.backup and DB.setting | [Settings](../web/pages/settings.js), local rules, JSON backup, restore and app data removal implemented | Show local storage location, backup and rules import. Keep user records local and provide explicit removal. |
| IP-10 | Report exchange, Studio.upload and export_run | [CSV](../web/services/reports.js) and [report JSON](../web/services/report-exchange.js) import and export implemented | Preserve available raw samples in full JSON. Share filtered metrics with per-file destination labels. |
| WEB-01 | Supplemental browser diagnostic | [HTTP](../web/services/http.js) and [start](../web/pages/start.js) | Four requests per selected destination. Report latency and failures independently of IP scoring. |

## Delivery order

1. IP-01 and IP-02 provide primary intake. Above the destination input, users can open the browser test or the Windows Ping guide with a project ZIP download. The online planner also opens the Windows guide. Catalog data stays in browser localStorage. Hostnames receive syntax validation only.
2. In Windows, IP-03 opens with Ping defaults. Start test launches IP-04 after both confirmations. The static site prepares a text draft. IP-04 supports pause, stop and manual recovery after refresh.
3. IP-05, IP-07 and IP-10 preserve result detail and reporting. Verify against synthetic rows based on the [measurement rules](measurements.md).
4. IP-06, IP-08 and IP-09 cover persistence, comparisons, cases and backup. Review package contents before publication.

## Migration boundaries

The original local app uses app.py for the loopback interface and core.py for measurements, SQLite and exports. Its tables cover destinations, providers, runs, tasks, evidence, settings and cache. Keep that data separate from web assets. Original catalog and legacy results require review before any redistribution. Auxiliary shell, PowerShell and host-health tools are outside the current web build.
