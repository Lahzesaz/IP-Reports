// Validate literal addresses without performing DNS lookups.
function publicIPv4(value) {
  const parts = value.split(".");
  if (
    parts.length !== 4 ||
    !parts.every(
      (part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255,
    )
  )
    return false;
  const [a, b, c] = parts.map(Number);
  if ([0, 10, 127].includes(a) || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if ((a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31))
    return false;
  if (a === 192) {
    if (b === 0 && c === 0) return ["192.0.0.9", "192.0.0.10"].includes(value);
    if (b === 168 || (b === 0 && c === 2) || (b === 88 && c === 99))
      return false;
  }
  if (a === 198 && ([18, 19].includes(b) || (b === 51 && c === 100)))
    return false;
  return !(a === 203 && b === 0 && c === 113);
}
function canonicalTarget(raw) {
  const value = raw.trim().toLowerCase().replace(/\.$/, "");
  if (/^[\d.]+$/.test(value)) return publicIPv4(value) ? value : null;
  if (!value.includes(".") || /[^\p{L}\p{M}\p{N}.\-]/u.test(value)) return null;
  try {
    const name = new URL("https://" + value).hostname;
    if (name.length > 253 || /^[\d.]+$/.test(name)) return null;
    return name
      .split(".")
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
      ? name
      : null;
  } catch {
    return null;
  }
}
function splitTargets(text) {
  return text.split(/[\s,;،؛]+/).filter(Boolean);
}
function reviewTargets(text, metadata) {
  const valid = new Map(),
    invalid = [],
    duplicates = [];
  for (const raw of splitTargets(text)) {
    const target = canonicalTarget(raw);
    if (!target) invalid.push(raw);
    else if (valid.has(target)) duplicates.push(raw);
    else valid.set(target, { ...metadata.get(target), target });
  }
  return { valid, invalid, duplicates };
}
const targetColumns = {
  target: [
    "target",
    "ip",
    "ipv4",
    "ip address",
    "ipv4 آزمایشی",
    "آدرس ip",
    "مقصد",
  ],
  host: ["host", "hostname", "نام میزبان", "نام میزبان / ابزار"],
  provider: ["provider", "vps_provider", "ارائه دهنده", "شرکت"],
  country: ["country", "region", "کشور"],
  city: ["city", "شهر / منطقه", "شهر"],
  source: ["source", "url", "provider_evidence_url", "منبع / url", "منبع"],
  confidence: ["confidence", "provider_attribution", "درجه اعتبار"],
  notes: ["notes", "محدودیت / نوع هدف", "یادداشت"],
};
function readTargetTable(rows) {
  let columns;
  const entries = [];
  for (const row of rows) {
    if (!columns) {
      const labels = row.map((cell) =>
        cell.trim().toLowerCase().replaceAll("\u200c", " "),
      );
      const found = {};
      for (const [key, names] of Object.entries(targetColumns))
        found[key] = labels.findIndex((label) => names.includes(label));
      if (found.target < 0 && found.host < 0) continue;
      if (
        labels.some(
          (label) =>
            [
              "score",
              "median_ms",
              "failure_pct",
              "loss_pct",
              "ping_sent",
            ].includes(label) || label.endsWith("(ms)"),
        )
      )
        throw Error("reportFile");
      columns = found;
      continue;
    }
    const entry = {};
    for (const [key, i] of Object.entries(columns))
      entry[key] = row[i]?.trim() || "";
    entry.target = entry.target || entry.host;
    delete entry.host;
    if (!entry.target) continue;
    if (/^https?:\/\//i.test(entry.target)) {
      try {
        entry.target = new URL(entry.target).hostname;
      } catch {
        throw Error("badList");
      }
    }
    if (
      splitTargets(entry.target).length !== 1 ||
      splitTargets(entry.target)[0] !== entry.target
    )
      throw Error("badList");
    entries.push(entry);
  }
  if (!columns && rows.every((row) => row.length === 1))
    return rows.flatMap((row) =>
      splitTargets(row[0]).map((target) => ({ target })),
    );
  return entries;
}
async function readTargetFile(file) {
  const type = file.name.split(".").pop().toLowerCase();
  if (type === "xlsx")
    return readWorkbook(new Uint8Array(await file.arrayBuffer())).flatMap(
      readTargetTable,
    );
  const text = await file.text();
  if (type === "txt") return splitTargets(text).map((target) => ({ target }));
  if (type !== "csv") throw Error("badList");
  const parsed = Papa.parse(text, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
  });
  if (parsed.errors.some((error) => error.type === "Quotes"))
    throw Error("badList");
  return readTargetTable(parsed.data);
}

if (typeof module !== "undefined")
  module.exports = { canonicalTarget, publicIPv4 };
