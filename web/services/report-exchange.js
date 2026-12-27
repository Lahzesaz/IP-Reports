const reportFormat = "ip-reports-report-v1";

// Keep only numbers and known statuses in a shareable report.
const shareableMetrics = [
  "Round",
  "Ping_sent",
  "Ping_received",
  "Median_ms",
  "Jitter_ms",
  "Loss_pct",
  "Score",
  "Coverage_pct",
  "P95_ms",
  "Min_ms",
  "Max_ms",
  "Failure_pct",
  "Local_errors",
];
const shareableStatuses = ["MEASURED", "STOPPED", "SKIPPED", "IN_PROGRESS"];

function fullReport(rows, web, context) {
  return {
    format: reportFormat,
    name: context.name || "",
    created: context.created ?? Date.now(),
    web,
    rows,
    run: context.run,
    redacted: context.redacted || undefined,
  };
}

function sharedReport(rows, web) {
  const destinations = new Map();
  return {
    format: reportFormat,
    name: "",
    web,
    redacted: true,
    rows: rows.map((row) => {
      const key = JSON.stringify([row.Target || row.IPv4, row.IPv4 || ""]);
      if (!destinations.has(key))
        destinations.set(
          key,
          "destination-" + (destinations.size + 1) + ".invalid",
        );
      const result = { Target: destinations.get(key) };
      if (shareableStatuses.includes(row.Status)) result.Status = row.Status;
      for (const metric of shareableMetrics) {
        const value = row[metric];
        if (numeric(value)) result[metric] = Number(value);
      }
      return result;
    }),
  };
}

function readReportJson(content) {
  const report = JSON.parse(content);
  if (
    report?.format !== reportFormat ||
    typeof report.web !== "boolean" ||
    !report.rows?.length ||
    !validReport({ ...report, created: report.created ?? 0 }) ||
    report.paused ||
    (report.run && !["completeRun", "stoppedRun"].includes(report.run.state))
  )
    throw Error("Invalid report");

  // A report opens locally. Its archive identity is assigned only on save.
  return {
    name: report.name,
    created: report.created,
    rows: report.rows,
    run: report.run,
    web: report.web,
    redacted: report.redacted === true,
  };
}
