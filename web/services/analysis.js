// The desktop host receives measurements only. Names and notes stay in the tab.
async function enrichMeasurements(rows, entries) {
  if (!localSession) return;
  const keys = [
    "Status",
    "Ping_sent",
    "Loss_pct",
    "Median_ms",
    "Jitter_ms",
    "Local_errors",
    "TCP443",
  ];
  for (let start = 0; start < rows.length; start += 500) {
    const batch = rows.slice(start, start + 500);
    const measurements = batch.map((row, index) => {
      const item = {};
      for (const key of keys) item[key] = row[key];
      if (entries) item.samples = entries[start + index].samples;
      return item;
    });
    const response = await fetch("/analysis", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Session": localSession,
      },
      body: JSON.stringify(measurements),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("Analysis failed");
    const results = await response.json();
    batch.forEach((row, index) => {
      const result = results[index];
      if (entries) Object.assign(row, result);
      else if (
        row.Status === "MEASURED" &&
        !numeric(row.Score) &&
        !numeric(row.Coverage_pct)
      ) {
        row.Score = result.Score;
        row.Coverage_pct = result.Coverage_pct;
      }
    });
  }
}

function destinationName(row) {
  return String(row.Target || row.IPv4 || "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
}

function responseState(row) {
  if (row.Status && row.Status !== "MEASURED") return "unknown";
  if (Number(row.Local_errors) > 0) return "unknown";
  if (
    numeric(row.Ping_sent) &&
    Number(row.Ping_sent) > 0 &&
    numeric(row.Ping_received)
  ) {
    return Number(row.Ping_received) > 0 ? "replied" : "silent";
  }
  if (numeric(row.Median_ms)) return "replied";
  return Number(row.Loss_pct) === 100 ? "silent" : "unknown";
}

function summarizeDestinations(rows) {
  const targets = new Map();
  for (const row of rows) {
    const name = destinationName(row);
    const state = responseState(row);
    // A single reply establishes that the target responded at least once.
    if (
      !targets.has(name) ||
      state === "replied" ||
      targets.get(name) === "unknown"
    )
      targets.set(name, state);
  }
  const counts = {
    replied: 0,
    silent: 0,
    unknown: 0,
    total: targets.size,
    measured: 0,
  };
  for (const state of targets.values()) counts[state]++;
  counts.measured = rows.filter(
    (row) =>
      row.Status === "MEASURED" ||
      (!row.Status && responseState(row) !== "unknown"),
  ).length;
  return counts;
}

function compareRows(a, b, key, direction) {
  if (key === "Target")
    return (
      direction *
      destinationName(a).localeCompare(destinationName(b), "en", {
        numeric: true,
      })
    );
  const left = numeric(a[key]),
    right = numeric(b[key]);
  if (!left || !right) return Number(right) - Number(left);
  return direction * (Number(a[key]) - Number(b[key]));
}

function packetCounts(rows) {
  let sent = 0,
    received = 0;
  for (const row of rows) {
    if (
      responseState(row) === "unknown" ||
      !numeric(row.Ping_sent) ||
      !numeric(row.Ping_received)
    )
      continue;
    if (Number(row.Ping_received) > Number(row.Ping_sent)) continue;
    sent += Number(row.Ping_sent);
    received += Number(row.Ping_received);
  }
  return { sent, received };
}
