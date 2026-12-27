const preferencesKey = "ip-reports.preferences.v1";
const rulesKey = "ip-reports.rules.v1";
const defaults = { profile: "standard", timeout: 1200, network: "" };
const caseStore = {
  list: () =>
    historyTransaction("readonly", (store) => store.getAll(), "cases"),
  save: (item) =>
    historyTransaction("readwrite", (store) => store.put(item), "cases"),
  remove: (id) =>
    historyTransaction("readwrite", (store) => store.delete(id), "cases"),
};

function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function downloadJson(name, data) {
  const link = element("a", "");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  link.download = name + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function ipv4Number(address) {
  const parts = address.split(".");
  if (
    parts.length !== 4 ||
    !parts.every(
      (part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255,
    )
  )
    throw Error("badRules");
  return parts.reduce((value, part) => value * 256 + Number(part), 0);
}

function parseRules(text) {
  const unique = new Set();
  for (const line of text.split(/\r?\n/)) {
    const rule = line.split("#")[0].trim();
    if (!rule) continue;
    const [address, prefix = "32", ...extra] = rule.split("/");
    if (extra.length || !/^\d{1,2}$/.test(prefix) || Number(prefix) > 32)
      throw Error("badRules");
    ipv4Number(address);
    unique.add(rule);
  }
  return [...unique];
}

function indexRules(rules) {
  const index = new Map();
  for (const rule of rules) {
    const [address, prefix = "32"] = rule.split("/");
    const size = 2 ** (32 - Number(prefix));
    if (!index.has(size)) index.set(size, new Set());
    index.get(size).add(Math.floor(ipv4Number(address) / size));
  }
  return index;
}

let ruleIndex = new Map();
try {
  ruleIndex = indexRules(readLocal(rulesKey, []));
} catch {
  // A damaged local list must not prevent access to saved reports.
}
function matchesLocalRule(address) {
  if (!address) return null;
  try {
    const value = ipv4Number(address);
    for (const [size, networks] of ruleIndex) {
      if (networks.has(Math.floor(value / size))) return true;
    }
    return false;
  } catch {
    return null;
  }
}

async function makeBackup() {
  return {
    format: "ip-reports-v1",
    language,
    preferences: readLocal(preferencesKey, defaults),
    rules: readLocal(rulesKey, []),
    catalog: [...catalog.values()],
    cases: await caseStore.list(),
    reports: await historyStore.list(),
  };
}

function validBackup(data) {
  if (data?.format !== "ip-reports-v1" || !["en", "fa"].includes(data.language))
    return false;
  const settings = data.preferences;
  if (
    !settings ||
    !Object.hasOwn(profiles, settings.profile) ||
    typeof settings.network !== "string" ||
    !Number.isInteger(settings.timeout) ||
    settings.timeout < 300 ||
    settings.timeout > 5000
  )
    return false;
  for (const key of ["reports", "cases", "catalog", "rules"])
    if (!Array.isArray(data[key])) return false;
  for (const key of ["reports", "cases"]) {
    const ids = data[key].map((item) => item.id);
    if (
      ids.some((id) => typeof id !== "string" || !id) ||
      new Set(ids).size !== ids.length
    )
      return false;
  }
  if (
    data.catalog.some(
      (item) =>
        canonicalTarget(item.target) !== item.target ||
        Object.values(item).some((value) => typeof value !== "string"),
    )
  )
    return false;
  if (
    data.cases.some(
      (item) =>
        canonicalTarget(item.target) !== item.target ||
        typeof item.expected !== "string" ||
        (item.expected && !publicIPv4(item.expected)) ||
        typeof item.provider !== "string" ||
        typeof item.notes !== "string" ||
        !Array.isArray(item.links) ||
        item.links.some((id) => typeof id !== "string") ||
        !Array.isArray(item.evidence) ||
        item.evidence.some(
          (note) =>
            typeof note?.text !== "string" ||
            !Number.isFinite(note.created) ||
            !["manualEvidence", "routeEvidence", "healthImport"].includes(
              note.kind,
            ) ||
            !["observed", "passed", "failed"].includes(note.status),
        ),
    )
  )
    return false;
  if (data.reports.some((item) => !validReport(item))) return false;
  try {
    const rules = parseRules(data.rules.join("\n"));
    return (
      rules.length === data.rules.length &&
      rules.every((rule, i) => rule === data.rules[i])
    );
  } catch {
    return false;
  }
}

function validReport(item) {
  if (
    typeof item.name !== "string" ||
    !Number.isFinite(item.created) ||
    !validReportRows(item.rows)
  )
    return false;
  if (item.paused && !item.run) return false;
  if (item.run) {
    const run = item.run;
    if (
      !Array.isArray(run.targets) ||
      !run.targets.length ||
      run.targets.length > 250 ||
      run.targets.some(
        (t) =>
          canonicalTarget(t.target) !== t.target ||
          (t.address && !publicIPv4(t.address)),
      ) ||
      !Array.isArray(run.entries) ||
      !Object.hasOwn(profiles, run.profile) ||
      run.perRound !== profiles[run.profile].ping ||
      !Number.isInteger(run.rounds) ||
      run.rounds < 1 ||
      run.rounds > 12 ||
      !Number.isInteger(run.timeout) ||
      run.timeout < 300 ||
      run.timeout > 5000 ||
      !Number.isInteger(run.interval) ||
      run.interval < 0 ||
      run.interval > 3600 ||
      (run.rounds > 1 && (run.targets.length > 30 || run.interval < 15)) ||
      !Number.isInteger(run.cursor) ||
      (item.paused && run.cursor === run.targets.length * run.rounds) ||
      run.entries.length < run.cursor ||
      run.entries.length > run.cursor + 1 ||
      run.cursor < 0 ||
      run.cursor > run.targets.length * run.rounds ||
      run.entries.some(
        (entry) =>
          !Array.isArray(entry.samples) ||
          entry.samples.length > run.perRound ||
          entry.samples.some(
            (ms) => ms !== null && (!Number.isFinite(ms) || ms < 0),
          ),
      )
    )
      return false;
  }
  return true;
}

function validReportRows(rows) {
  return (
    Array.isArray(rows) &&
    !rows.some(
      (row) =>
        !row ||
        Array.isArray(row) ||
        (row.Country != null && typeof row.Country !== "string") ||
        typeof (row.Target || row.IPv4) !== "string" ||
        Object.values(row).some(
          (value) =>
            value != null && !["string", "number"].includes(typeof value),
        ),
    )
  );
}

async function replaceData(data) {
  const values = new Map([
    [catalogKey, JSON.stringify(data.catalog)],
    [preferencesKey, JSON.stringify(data.preferences)],
    [rulesKey, JSON.stringify(data.rules)],
    ["language", data.language],
  ]);
  const previous = new Map(
    [...values.keys()].map((key) => [key, localStorage.getItem(key)]),
  );
  try {
    for (const [key, value] of values) localStorage.setItem(key, value);
    await historyTransaction(
      "readwrite",
      (reports, transaction) => {
        const cases = transaction.objectStore("cases");
        reports.clear();
        cases.clear();
        for (const report of data.reports) reports.add(report);
        for (const item of data.cases) cases.add(item);
        return reports.count();
      },
      ["reports", "cases"],
    );
  } catch (error) {
    for (const [key, value] of previous) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
  sessionStorage.removeItem(checkpointKey);
  location.reload();
}
