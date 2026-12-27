let reportContext = {};
let archiveEntries = [];
let savingPaused = false;

function archiveDate(timestamp) {
  return new Date(timestamp).toLocaleString(
    language === "fa" ? "fa-IR" : "en-GB",
    { dateStyle: "short", timeStyle: "medium" },
  );
}

function openSaveDialog(paused = false) {
  savingPaused = paused;
  const run = paused ? currentRun : reportContext.run;
  get("saveTitle").textContent = paused ? words.savePaused : words.saveSnapshot;
  get("snapshotHelp").textContent = paused ? words.pauseHelp : words.saveHelp;
  const suggestion =
    (paused ? run.caseName : reportContext.name) ||
    (browserTest ? words.web : words.local);
  get("snapshotName").value = (
    suggestion +
    " · " +
    archiveDate(Date.now())
  ).slice(0, 90);
  get("saveError").textContent = "";
  get("saveDialog").showModal();
  get("snapshotName").select();
}

async function saveSnapshot(event) {
  event.preventDefault();
  const name = get("snapshotName").value.trim();
  if (!name) return get("snapshotName").focus();
  const run = savingPaused ? currentRun : reportContext.run;
  const entry = {
    id: crypto.randomUUID(),
    created: Date.now(),
    name,
    web: browserTest,
    run,
    paused: savingPaused,
    redacted: !savingPaused && reportContext.redacted,
    rows: savingPaused ? roundRows(run) : records,
  };
  get("saveNow").disabled = true;
  try {
    await historyStore.add(entry);
    get("saveDialog").close();
    if (savingPaused) {
      clearInterval(runTimer);
      currentRun = null;
      saveCheckpoint();
      get("execution").hidden = true;
      showStart();
      await openArchive();
    } else {
      reportContext = entry;
      get("saveSnapshot").hidden = true;
      get("snapshotNote").textContent = words.savedReport + " · " + name;
      get("snapshotNote").hidden = false;
    }
  } catch {
    get("saveError").textContent = words.failedStorage;
  } finally {
    get("saveNow").disabled = false;
  }
}

function historyButton(label, action) {
  const button = element("button", label);
  button.onclick = action;
  return button;
}

function reopen(entry) {
  get("archiveDialog").close();
  if (entry.paused) {
    showStart();
    restoreRun(structuredClone(entry.run));
    return;
  }
  showReport(entry.rows, entry.web, entry);
  get("snapshotNote").textContent = entry.name;
  get("snapshotNote").hidden = false;
}

function retryReport(entry) {
  const targets = entry.run
    ? entry.run.targets.map((item) => item.target)
    : entry.rows.map((row) => row.Target || row.IPv4);
  get("archiveDialog").close();
  showStart();
  const combined = new Set([...splitTargets(get("targets").value), ...targets]);
  get("targets").value = [...combined].join("\n");
  updateReview();
  get("targets").focus();
}

async function removeSnapshot(entry) {
  if (!confirm(words.removeReport + "\n" + entry.name)) return;
  try {
    await historyStore.remove(entry.id);
    if (reportContext.id === entry.id) {
      reportContext = {
        run: entry.run,
        name: entry.name,
        redacted: entry.redacted,
      };
      get("saveSnapshot").hidden = false;
      get("snapshotNote").hidden = true;
    }
    await openArchive();
  } catch {
    get("historyNotice").textContent = words.failedStorage;
  }
}

function renderArchive() {
  const query = get("historySearch").value.toLowerCase().trim();
  const list = get("snapshots");
  list.replaceChildren();
  const visible = archiveEntries.filter((entry) =>
    [entry.name, entry.run?.network, entry.run?.caseName]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  get("archiveCount").textContent = visible.length + " " + words.historyItems;
  get("historyNotice").textContent = visible.length ? "" : words.historyEmpty;
  for (const entry of visible) {
    const item = element("div", "");
    const description = element("div", "");
    const label = element("b", entry.name);
    label.dir = "auto";
    const kind = entry.paused
      ? words.pausedRun
      : entry.web
        ? words.web
        : entry.run
          ? words[entry.run.state]
          : words.local;
    const stage = { Before: words.baseline, AfterDirect: words.followUp }[
      entry.run?.stage
    ];
    const info = [
      kind,
      stage,
      entry.run?.network,
      archiveDate(entry.created),
      entry.rows.length + " " + words.rows,
    ];
    description.append(
      label,
      element("small", info.filter(Boolean).join(" · ")),
    );
    const actions = element("div", "");
    actions.append(
      historyButton(entry.paused ? words.resumeRun : words.viewRun, () =>
        reopen(entry),
      ),
    );
    if (!entry.web && !entry.redacted)
      actions.append(
        historyButton(words.reuseTargets, () => retryReport(entry)),
      );
    actions.append(
      historyButton(words.removeEntry, () => removeSnapshot(entry)),
    );
    item.append(description, actions);
    list.append(item);
  }
}

async function openArchive() {
  get("comparePanel").hidden = true;
  get("compareResults").hidden = true;
  get("snapshots").replaceChildren();
  get("historySearch").value = "";
  get("historySearch").placeholder = words.historySearch;
  get("archiveCount").textContent = "";
  get("historyNotice").textContent = "";
  if (!get("archiveDialog").open) get("archiveDialog").showModal();
  try {
    archiveEntries = await historyStore.list();
    renderArchive();
    const reports = archiveEntries.filter(
      (entry) => !entry.paused && !entry.redacted,
    );
    if (reports.length < 2) return;
    for (const id of ["leftReport", "rightReport"]) {
      get(id).replaceChildren(
        ...reports.map(
          (entry) =>
            new Option(
              entry.name + " · " + archiveDate(entry.created),
              entry.id,
            ),
        ),
      );
    }
    get("leftReport").selectedIndex = 1;
    get("comparePanel").hidden = false;
  } catch {
    get("historyNotice").textContent = words.failedStorage;
  }
}

function renderComparison(pairs, analysis, web) {
  get("compareResults").hidden = false;
  const note = get("compareNote");
  note.textContent = analysis.reasons.length
    ? analysis.reasons.map((key) => words[key]).join(" ")
    : words.comparisonNote;
  const metrics = web ? browserFields : reportFields.slice(1);
  const labels = web ? words.httpMetrics : words.metrics.slice(1);
  const controls = get("comparisonMetrics");
  function display(key) {
    Array.from(controls.children).forEach((button) =>
      button.classList.toggle("dark", button.value === key),
    );
    const heading = element("tr", "");
    const headings = [
      words.target,
      "IPv4",
      words.roundCount,
      words.baseline,
      words.followUp,
      words.change,
    ];
    heading.append(...headings.map((text) => element("th", text)));
    get("pairHead").replaceChildren(heading);
    const body = get("pairBody");
    body.replaceChildren();
    pairs.forEach(([left, right], index) => {
      const row = left || right;
      const line = body.insertRow();
      for (const value of [row.Target || row.IPv4, row.IPv4, row.Round]) {
        const cell = line.insertCell();
        cell.dir = "ltr";
        cell.textContent = value || "—";
      }
      for (const item of [left, right]) {
        const cell = line.insertCell();
        if (!item) {
          cell.textContent = words.absent;
          continue;
        }
        const value = element(
          "b",
          numeric(item[key])
            ? format(Number(item[key])) + (key.endsWith("pct") ? "%" : " ms")
            : "—",
        );
        value.dir = "ltr";
        cell.append(value);
        if (item.Status)
          cell.append(element("small", translateStatus(item.Status)));
      }
      const delta = analysis.differences[index]?.[key];
      const cell = line.insertCell();
      if (delta == null) {
        cell.textContent = "—";
        return;
      }
      cell.dir = "ltr";
      cell.className = delta < 0 ? "better" : delta > 0 ? "worse" : "";
      cell.textContent =
        (delta > 0 ? "+" : "") +
        format(delta) +
        (key === "Loss_pct" ? " pp" : " ms");
    });
  }
  controls.replaceChildren(
    ...metrics.map((key, index) => {
      const button = historyButton(labels[index], () => display(key));
      button.value = key;
      return button;
    }),
  );
  display("Median_ms");
}

async function compareSelected() {
  const left = archiveEntries.find(
    (entry) => entry.id === get("leftReport").value,
  );
  const right = archiveEntries.find(
    (entry) => entry.id === get("rightReport").value,
  );
  get("compareResults").hidden = true;
  if (left.id === right.id || left.web !== right.web) {
    get("historyNotice").textContent = words.pickTwo;
    return;
  }
  get("historyNotice").textContent = "";
  const pairs = pairReports(left, right);
  get("comparePair").disabled = true;
  try {
    const analysis = await compareSnapshots(left, right, pairs);
    if (
      get("leftReport").value === left.id &&
      get("rightReport").value === right.id
    )
      renderComparison(pairs, analysis, left.web);
  } catch {
    get("historyNotice").textContent = words.analysisError;
  } finally {
    get("comparePair").disabled = false;
  }
}

function bindHistory() {
  get("showArchive").onclick = get("reportArchive").onclick = openArchive;
  get("saveSnapshot").onclick = () => openSaveDialog();
  get("snapshotForm").onsubmit = saveSnapshot;
  get("cancelSave").onclick = () => get("saveDialog").close();
  get("closeArchive").onclick = () => get("archiveDialog").close();
  get("historySearch").oninput = renderArchive;
  get("reversePair").onclick = () => {
    const left = get("leftReport"),
      right = get("rightReport");
    const value = left.value;
    left.value = right.value;
    right.value = value;
    get("compareResults").hidden = true;
  };
  get("leftReport").onchange = get("rightReport").onchange = () => {
    get("compareResults").hidden = true;
  };
  get("comparePair").onclick = compareSelected;
}
