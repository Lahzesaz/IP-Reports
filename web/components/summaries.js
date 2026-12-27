let summaryMode = "providers";
let summaryData = [];

function summaryValue(key, value) {
  if (value == null) return "—";
  if (key === "provider" && !value) return words.unmeasured;
  if (["meanLoss", "worstLoss"].includes(key)) return format(value) + "%";
  if (["meanLatency", "minLatency", "maxLatency", "latencyRange"].includes(key))
    return format(value) + " ms";
  return String(value);
}

function renderSummaries() {
  get("summaries").hidden = browserTest;
  if (browserTest) return;
  const byProvider = summaryMode === "providers";
  for (const id of ["providers", "stability"])
    get(id + "Tab").setAttribute("aria-pressed", id === summaryMode);
  const rows = byProvider
    ? providerSummaries(filtered)
    : stabilitySummaries(filtered);
  const table = get("summaryTable");
  table.hidden = !rows.length;
  get("summaryDownload").disabled = !rows.length;
  get("summaryHelp").textContent = byProvider
    ? words.providerHelp
    : words.stabilityHelp;
  get("summaryEmpty").textContent = rows.length
    ? ""
    : byProvider
      ? words.empty
      : words.needRounds;
  summaryData = [];
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const headings = keys.map((key) => words[key] || key);
  summaryData.push(headings);
  const header = element("tr", "");
  header.append(...headings.map((label) => element("th", label)));
  table.tHead.replaceChildren(header);
  const body = table.tBodies[0];
  body.replaceChildren();
  for (const row of rows) {
    const line = body.insertRow();
    const values = keys.map((key) => summaryValue(key, row[key]));
    summaryData.push(values);
    values.forEach((value, i) => {
      const cell = line.insertCell();
      cell.dir = keys[i] === "provider" ? "auto" : "ltr";
      cell.textContent = value;
    });
  }
}

function bindSummaries() {
  for (const id of ["providers", "stability"]) {
    get(id + "Tab").onclick = () => {
      summaryMode = id;
      renderSummaries();
    };
  }
  get("summaryDownload").onclick = () =>
    downloadCsv(summaryData, summaryMode + ".csv");
}
