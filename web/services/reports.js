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
  const result = Papa.parse(await file.text(), {
    transformHeader: (heading) => aliases.get(heading) || heading,
    header: true,
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  const rows = result.data.filter((row) => row.IPv4 || row.Target);
  const web = result.meta.fields.includes("Failure_pct");
  const keys = web ? browserFields : reportFields;
  if (
    result.errors.length ||
    (!rows.some((row) => keys.some((key) => numeric(row[key]))) &&
      !rows.every(
        (row) => row.Status === "SKIPPED" && row.Round && row.Ping_sent === "0",
      ))
  )
    return alert(words.invalid);
  showReport(rows, web);
}
function exportReport() {
  const pingReport =
    !browserTest &&
    records[0]?.Ping_sent !== undefined &&
    records[0]?.Round !== undefined;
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
  const csv = Papa.unparse(data, {
    escapeFormulae: true,
  });
  const link = element("a", "");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = records === sample ? "sample.csv" : "ip-report.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
