function headers(labels = words, web = browserTest) {
  return [
    "#",
    labels.target,
    labels.country,
    labels.provider,
    ...(web ? labels.httpMetrics : labels.metrics).map(
      (name, i) =>
        name +
        " (" +
        (web ? ["ms", "ms", "ms", "%"] : ["100", "ms", "ms", "%"])[i] +
        ")",
    ),
  ];
}
function values(row, index) {
  return [
    index + 1,
    row.IPv4 || row.Target,
    row.Country,
    row.Provider,
    ...fields.map((key) =>
      numeric(row[key]) ? format(Number(row[key])) : "—",
    ),
  ];
}
async function importReport(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";

  let content;
  try {
    content = await file.text();
    if (/\.json$/i.test(file.name)) {
      const report = readReportJson(content);
      showReport(report.rows, report.web, report);
      return;
    }
  } catch {
    alert(words.invalid);
    return;
  }

  const aliases = new Map();
  for (const labels of [...Object.values(translations)]) {
    for (const web of [false, true]) {
      const names = [
        "#",
        "Target",
        "Country",
        "Provider",
        ...(web ? browserFields : reportFields),
      ];
      headers(labels, web).forEach((heading, i) =>
        aliases.set(heading, names[i]),
      );
    }
  }
  const result = Papa.parse(content, {
    transformHeader: (heading) => aliases.get(heading) || heading,
    header: true,
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  const rows = result.data.filter((row) => row.IPv4 || row.Target);
  const web = result.meta.fields?.includes("Failure_pct");
  const keys = web ? browserFields : reportFields;
  if (
    result.errors.length ||
    !rows.length ||
    !rows.some((row) => row.Status || keys.some((key) => numeric(row[key])))
  )
    return alert(words.invalid);
  if (!web) {
    try {
      await enrichMeasurements(rows);
    } catch {
      alert(words.analysisError);
    }
  }
  showReport(rows, web, { name: file.name });
}
function exportReportCsv() {
  const pingReport =
    !browserTest &&
    records.some(
      (row) => row.Status || row.Round || row.IPv4 || numeric(row.Coverage_pct),
    );
  const columns = [
    "Target",
    "IPv4",
    "Round",
    "Status",
    "Ping_sent",
    "Ping_received",
    "Median_ms",
    "Jitter_ms",
    "Loss_pct",
    "Score",
    "Coverage_pct",
    "P95_ms",
    "TCP443",
    "Reason",
    "Local_errors",
    "Provider",
    "Country",
    "Case",
    "Network",
    "Profile",
    "Stage",
  ];
  const data = pingReport
    ? [
        columns,
        ...filtered.map((row) => columns.map((name) => row[name] ?? "")),
      ]
    : [headers(), ...filtered.map(values)];
  downloadCsv(data, records === sample ? "sample.csv" : "ip-report.csv");
}
function downloadCsv(data, filename) {
  const csv = Papa.unparse(data, {
    escapeFormulae: true,
  });
  const link = element("a", "");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
