# Measurement and report rules

Reference behavior from core.py in the supplied archive. The Python host calculates final local ping statistics and fills missing scores on MEASURED imports with neither score nor coverage supplied. Existing scores are retained. The static dashboard displays recorded values without a Python dependency.

## Intake and planning

- canonical and parse_targets (21–57) normalize hostnames, preserve first occurrence and distinguish invalid from repeated input. Literal targets must be public IPv4. Syntax validation alone cannot prove a hostname resolves publicly.
- read_excel_catalog and import_targets (61–106) handle workbook metadata, TXT and CSV. CSV destination keys include Target, IP, IPv4 and Hostname. A result file has measurement columns as well.
- PROFILES and validate_config (410–430) define flash, quick, standard, full and stability. The original limit is 250 unique targets, reduced to 30 for multiple rounds. The planning screen also records case, network, authorization and direct test acknowledgement. External lookups are opt-in.
- The original measurement record can include DNS, reverse lookup, ICMP, TCP, route, MTU, ASN, prefix, BGP and RPKI. Metadata-only records and local errors must remain distinct from a measured failure.

## Quality score

ping_stats (290–294) uses valid replies for median and nearest-rank P95. Jitter is the mean absolute difference of adjacent successful samples. A failed sample breaks adjacency. Local or invalid echo errors suppress loss.

score (307–319) returns no score for a non-MEASURED status, local errors or a known median at or below 1 ms. The ping group requires at least five sent samples and known loss.

| Component | Weight | Value |
| --- | ---: | --- |
| Delivery | 25 | 100 − loss percentage |
| Median | 20 | max(0, 100 − max(0, median ms − 50) / 3), when known |
| Jitter | 15 | max(0, 100 − 2 × jitter ms), when known |
| TCP 443 | 40 | 100 × opened / attempts, at least two attempts |

Coverage is the sum of available weights. Below 65, show missing score with coverage. Otherwise divide the weighted sum by coverage and round to one decimal. Ping alone reaches only 60. A flash run cannot earn a score. A missing score is distinct from zero.

Example: 0% loss, 80 ms median, 5 ms jitter and two successful TCP attempts out of two yield 96.5 at full coverage. The same ping observations without TCP yield no score.

## History and reports

- comparable and compare_runs (513–536) join by target, resolved IP and round. Only matched measured records with an IP and no warnings receive after-minus-before deltas. Check stage, completion, case, device, network, configuration, target sets, route, local rules and verified source changes. Keep absent rows visible.
- stability_summary and provider_summary (549–564) aggregate separately. Repeated rounds for one address are not additional unique targets.
- Automatic reports contain results.csv and summary.json. export_run (609–623) adds raw.json, case-evidence.json, providers.csv, stability.csv, comparison.csv, a readme and optional report.xlsx. Redaction is best effort. Review free text and destination details before sharing.
- Detailed CSV exports retain target, resolved IPv4, round, status, counts, P95 and score coverage. Raw samples and evidence are omitted. Keep the source report.
- Browser timings include connection setup where applicable. Opaque responses hide HTTP status. Browser failures include policy blocks and timeouts. Never map Failure_pct to Loss_pct or derive an IP quality score from HTTP times.

## Dashboard scope

Counts follow current filters. A destination is a normalized target name or IPv4 fallback. One eligible reply in the displayed rounds takes priority over a timeout, which takes priority over unknown status. Missing, skipped, stopped and locally invalid measurements do not establish failure. Reply rate uses total valid replies divided by total packets sent. The latency histogram counts individual responding rows. The comparison chart shows the first twelve valid rows in current sort order. Missing values always sort last.

## IP-06 comparison scope

Select two saved reports manually. Pair normalized target, resolved IPv4 and round. Preserve unmatched rows. The local host checks phase, time order, completion, case, network name, profile, sample count, timeout and schedule. A missing pair blocks all changes. Skipped observations and missing metrics get no delta. Loss changes use percentage points. Browser-only and imported reports lack trusted execution settings, so they show raw comparisons only. Restored sessions are excluded from deltas. Route, device and public source identity are not independently verified.

## IP-07 filtered summaries

Provider names ignore case and surrounding spaces. Averages use valid measured rows, giving each observation equal weight. TCP 443 counts fully successful observations over tested observations. Unknown providers share one group.

Stability groups a normalized target and its recorded IPv4 across distinct positive round numbers. Repeated copies of the same round are excluded from metrics. The latency range requires at least two valid medians. TCP 443 counts successful attempts over all attempts in measured rounds. Results describe the sampled rounds only.
