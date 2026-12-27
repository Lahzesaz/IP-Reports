// Aggregate the current dashboard selection in both static and local views.
function groupRows(rows, keyFor) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyFor(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}

function measuredRow(row) {
  return row.Status
    ? row.Status === "MEASURED"
    : responseState(row) !== "unknown";
}

function tcpCounts(rows) {
  let opened = 0,
    attempts = 0,
    tested = 0,
    successful = 0;
  for (const row of rows) {
    const match = /^(\d{1,9})\/(\d{1,9})$/.exec(
      String(row.TCP443 || "").trim(),
    );
    if (!match) continue;
    const hits = Number(match[1]),
      tries = Number(match[2]);
    if (!tries || hits > tries) continue;
    tested++;
    if (hits === tries) successful++;
    opened += hits;
    attempts += tries;
  }
  return { opened, attempts, tested, successful };
}

function validMetric(rows, key) {
  return rows
    .filter(
      (row) =>
        measuredRow(row) &&
        !(Number(row.Local_errors) > 0) &&
        numeric(row[key]),
    )
    .map((row) => Number(row[key]))
    .filter((value) => key !== "Loss_pct" || value <= 100);
}

function averageOf(values) {
  return values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null;
}

function providerSummaries(rows) {
  const groups = groupRows(rows, (row) =>
    String(row.Provider || "")
      .trim()
      .toLowerCase(),
  );
  const result = [];
  for (const group of groups.values()) {
    const measured = group.filter(measuredRow).length;
    const skipped = group.filter((row) => row.Status === "SKIPPED").length;
    const suspect = group.filter((row) => row.Status === "SUSPECT").length;
    const tcp = tcpCounts(group);
    result.push({
      provider: String(group[0].Provider || "").trim(),
      uniqueTargets: new Set(group.map(destinationName)).size,
      observations: group.length,
      measured,
      skipped,
      suspect,
      remainingRows: group.length - measured - skipped - suspect,
      meanLatency: averageOf(validMetric(group, "Median_ms")),
      meanLoss: averageOf(validMetric(group, "Loss_pct")),
      tcpAll: tcp.tested ? tcp.successful + "/" + tcp.tested : null,
    });
  }
  return result.sort((a, b) => a.provider.localeCompare(b.provider));
}

function stabilitySummaries(rows) {
  const groups = groupRows(rows, (row) =>
    JSON.stringify([destinationName(row), String(row.IPv4 || "").trim()]),
  );
  const result = [];
  for (const group of groups.values()) {
    // Duplicate observations cannot establish an additional round.
    const numbered = group.filter(
      (row) => Number.isSafeInteger(Number(row.Round)) && Number(row.Round) > 0,
    );
    const rounds = groupRows(numbered, (row) => Number(row.Round));
    if (rounds.size < 2) continue;
    const measured = [];
    for (const entries of rounds.values()) {
      if (entries.length === 1 && measuredRow(entries[0]))
        measured.push(entries[0]);
    }
    const latencies = validMetric(measured, "Median_ms");
    const losses = validMetric(measured, "Loss_pct");
    const tcp = tcpCounts(measured);
    const low = latencies.length ? Math.min(...latencies) : null;
    const high = latencies.length ? Math.max(...latencies) : null;
    result.push({
      target: destinationName(group[0]),
      IPv4: group[0].IPv4 || null,
      roundCount: rounds.size,
      measured: measured.length,
      minLatency: low,
      maxLatency: high,
      latencyRange: latencies.length >= 2 ? high - low : null,
      worstLoss: losses.length ? Math.max(...losses) : null,
      tcpRatio: tcp.attempts ? tcp.opened + "/" + tcp.attempts : null,
    });
  }
  return result.sort(
    (a, b) =>
      a.target.localeCompare(b.target, "en", { numeric: true }) ||
      String(a.IPv4).localeCompare(String(b.IPv4)),
  );
}
