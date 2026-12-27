function showInsights() {
  get("insights").hidden = browserTest;
  if (browserTest) return;
  const summary = summarizeDestinations(filtered);
  const counts = get("destinationCounts");
  counts.replaceChildren();
  for (const [key, label] of [
    ["total", words.uniqueTargets],
    ["replied", words.replied],
    ["silent", words.noReply],
    ["unknown", words.unmeasured],
  ]) {
    const item = element("div", label);
    item.append(element("b", summary[key]));
    counts.append(item);
  }
  const segments = get("responseBar");
  segments.replaceChildren();
  for (const key of ["replied", "silent", "unknown"]) {
    const segment = element("span", "");
    segment.className = key;
    segment.style.width = (100 * summary[key]) / (summary.total || 1) + "%";
    segments.append(segment);
  }
  get("measuredCount").textContent =
    words.measuredRows +
    " · " +
    summary.measured +
    " " +
    words.outOf +
    " " +
    filtered.length;
  const buckets = [0, 0, 0, 0, 0];
  for (const row of filtered) {
    if (!numeric(row.Median_ms) || responseState(row) !== "replied") continue;
    const index = [50, 100, 150, 250, Infinity].findIndex(
      (limit) => Number(row.Median_ms) < limit,
    );
    buckets[index]++;
  }
  const distribution = get("distribution");
  distribution.replaceChildren();
  const maximum = Math.max(1, ...buckets);
  buckets.forEach((count, index) => {
    const line = element("div", "");
    const limit = ["< 50", "50 – <100", "100 – <150", "150 – <250", "≥ 250"][
      index
    ];
    const bar = element("span", "");
    const fill = element("i", "");
    fill.style.width = (100 * count) / maximum + "%";
    bar.append(fill);
    line.append(element("small", limit + " ms"), bar, element("b", count));
    distribution.append(line);
  });
}

function openRecord(row) {
  const dialog = get("recordDialog");
  get("detailTitle").textContent = row.Target || row.IPv4;
  const details = get("detailFields");
  details.replaceChildren();
  const known = {
    Target: words.target,
    Country: words.country,
    City: words.city,
    Provider: words.provider,
    Status: words.statusLabel,
    Round: words.roundCount,
    Ping_sent: words.sent,
    Ping_received: words.received,
    Coverage_pct: words.coverage,
    Reason: words.reason,
    Case: words.caseName,
    Network: words.networkName,
  };
  fields.forEach((field, index) => (known[field] = words.metrics[index]));
  for (const [key, value] of Object.entries(row)) {
    if (value == null || value === "") continue;
    const label = Object.hasOwn(known, key) ? known[key] : key;
    let text = key === "Status" ? translateStatus(value) : String(value);
    if (numeric(value) && key.endsWith("_ms")) text += " ms";
    if (numeric(value) && key.endsWith("_pct")) text += "%";
    const field = element("dd", text);
    field.dir = "auto";
    details.append(element("dt", label), field);
  }
  get("detailNote").hidden = browserTest || numeric(row.Score);
  dialog.showModal();
}

function updateSort() {
  const sort = get("sortResults");
  const previous = sort.value;
  const options = [
    [words.originalOrder, ""],
    [words.target, "Target"],
  ];
  fields.forEach((field, index) => options.push([words.metrics[index], field]));
  if (!browserTest)
    options.push([words.coverage, "Coverage_pct"], [words.roundCount, "Round"]);
  sort.replaceChildren(
    ...options.map(([label, value]) => new Option(label, value)),
  );
  sort.value = options.some(([, value]) => value === previous) ? previous : "";
  get("sortDirection").disabled = !sort.value;
  const status = get("statusFilter");
  const current = status.value;
  const statuses = [
    ...new Set(records.map((row) => row.Status).filter(Boolean)),
  ];
  status.hidden = !statuses.length;
  status.replaceChildren(
    new Option(words.allStates, ""),
    ...statuses.map((value) => new Option(translateStatus(value), value)),
  );
  status.value = statuses.includes(current) ? current : "";
}

function replyRateCard(rows) {
  const counts = packetCounts(rows);
  const card = element("article", words.replyRate);
  card.className = "metric";
  const line = element("div", "");
  line.className = "row";
  const value = element(
    "b",
    counts.sent ? format((100 * counts.received) / counts.sent) + "%" : "—",
  );
  value.dir = "ltr";
  line.append(value);
  card.append(
    line,
    element(
      "small",
      words.received +
        " " +
        counts.received +
        " " +
        words.outOf +
        " " +
        counts.sent,
    ),
  );
  return card;
}
