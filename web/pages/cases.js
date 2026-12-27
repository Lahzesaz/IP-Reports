let caseFiles = [];
let caseReports = [];
let selectedCase = null;

async function loadCases() {
  caseFiles = await caseStore.list();
  get("knownCases").replaceChildren(
    ...caseFiles.map((item) => new Option(item.id, item.id)),
  );
}

function caseLinks(item) {
  return caseReports.filter(
    (report) =>
      item.links.includes(report.id) ||
      report.run?.caseName === item.id ||
      report.rows.some((row) => row.Case === item.id),
  );
}

function showCase(item) {
  selectedCase = item;
  get("caseChoice").value = item?.id || "";
  get("caseId").value = item?.id || "";
  get("caseDetails").inert = false;
  get("caseId").readOnly = !!item;
  get("caseTarget").value = item?.target || "";
  get("caseExpected").value = item?.expected || "";
  get("caseCompany").value = item?.provider || "";
  get("caseNotes").value = item?.notes || "";
  get("caseNotice").textContent = "";
  get("caseDetails").hidden = !item;
  get("removeCase").hidden = !item;
  get("evidenceNote").value = "";
  get("evidenceStatus").value = "observed";
  if (!item) return;
  const linked = caseLinks(item);
  const available = caseReports.filter((report) => !linked.includes(report));
  get("attachChoice").replaceChildren(
    ...available.map((report) => new Option(report.name, report.id)),
  );
  get("attachReport").disabled = !available.length;
  get("attachChoice").hidden = !available.length;
  const list = get("linkedReports");
  list.replaceChildren();
  for (const report of linked) {
    const row = element("div", "");
    const stage = { Before: words.baseline, AfterDirect: words.followUp }[
      report.run?.stage
    ];
    row.append(
      element("span", [report.name, stage].filter(Boolean).join(" · ")),
    );
    row.append(
      historyButton(words.viewRun, () => {
        get("casesDialog").close();
        reopen(report);
      }),
    );
    if (item.links.includes(report.id))
      row.append(
        historyButton(words.detach, () =>
          saveCase({
            ...item,
            links: item.links.filter((id) => id !== report.id),
          }),
        ),
      );
    list.append(row);
  }
  if (!linked.length) list.textContent = words.historyEmpty;
  const evidence = get("evidenceList");
  evidence.replaceChildren();
  for (const note of item.evidence) {
    const block = element("details", "");
    block.append(
      element(
        "summary",
        [words[note.kind], words[note.status], archiveDate(note.created)].join(
          " · ",
        ),
      ),
    );
    const content = element("pre", note.text);
    content.dir = "auto";
    block.append(
      content,
      historyButton(words.removeEntry, () => {
        if (confirm(words.confirmEvidence))
          saveCase({
            ...item,
            evidence: item.evidence.filter((value) => value !== note),
          });
      }),
    );
    evidence.append(block);
  }
}

function populateCases(id) {
  get("caseChoice").replaceChildren(
    new Option(words.newCase, ""),
    ...caseFiles.map((item) => new Option(item.id, item.id)),
  );
  showCase(caseFiles.find((item) => item.id === id));
}

async function saveCase(item) {
  try {
    await caseStore.save(item);
    await loadCases();
    populateCases(item.id);
    get("caseNotice").textContent = words.caseSaved;
  } catch {
    get("caseNotice").textContent = words.failedStorage;
  }
}

function planCase(stage) {
  const item = selectedCase;
  if (
    get("targets").value.trim() &&
    get("targets").value.trim() !== item.target &&
    !confirm(words.replaceList)
  )
    return;
  get("casesDialog").close();
  changePage(false);
  get("targets").value = item.target;
  metadata.set(item.target, {
    ...catalog.get(item.target),
    target: item.target,
    provider: item.provider,
  });
  updateReview();
  get("caseName").value = item.id;
  get("stage").value = stage;
  get("stage").dispatchEvent(new Event("input", { bubbles: true }));
  get("configure").click();
}

function bindCases() {
  get("caseForm").oninput = () => {
    if (!selectedCase) return;
    get("caseDetails").inert = true;
    get("caseNotice").textContent = words.saveCaseFirst;
  };
  loadCases().catch(() => notifyUser("failedStorage"));
  get("openCases").onclick = async () => {
    try {
      await loadCases();
      caseReports = (await historyStore.list()).filter(
        (entry) => !entry.paused,
      );
      populateCases(caseFiles[0]?.id);
      get("casesDialog").showModal();
    } catch {
      notifyUser("failedStorage");
    }
  };
  get("newCase").onclick = () => {
    showCase();
    get("caseId").focus();
  };
  get("caseChoice").onchange = (event) =>
    showCase(caseFiles.find((item) => item.id === event.target.value));
  get("caseForm").onsubmit = (event) => {
    event.preventDefault();
    const id = get("caseId").value.trim();
    const target = canonicalTarget(get("caseTarget").value);
    const expected = get("caseExpected").value.trim();
    if (!target || (expected && !publicIPv4(expected))) {
      get("caseNotice").textContent = words.badAddress;
      return;
    }
    if (!id || (!selectedCase && caseFiles.some((item) => item.id === id))) {
      get("caseNotice").textContent = words.caseConflict;
      return;
    }
    saveCase({
      id,
      target,
      expected,
      provider: get("caseCompany").value.trim(),
      notes: get("caseNotes").value,
      links: selectedCase?.links || [],
      evidence: selectedCase?.evidence || [],
    });
  };
  get("removeCase").onclick = async () => {
    if (!confirm(words.confirmCase)) return;
    try {
      await caseStore.remove(selectedCase.id);
      await loadCases();
      populateCases(caseFiles[0]?.id);
    } catch {
      get("caseNotice").textContent = words.failedStorage;
    }
  };
  get("caseBefore").onclick = () => planCase("Before");
  get("caseAfter").onclick = () => planCase("AfterDirect");
  get("attachReport").onclick = () =>
    saveCase({
      ...selectedCase,
      links: [...selectedCase.links, get("attachChoice").value],
    });
  get("addEvidence").onclick = () => {
    const text = get("evidenceNote").value.trim();
    if (!text) {
      get("evidenceNote").focus();
      return;
    }
    const note = {
      text,
      kind: get("evidenceKind").value,
      status: get("evidenceStatus").value,
      created: Date.now(),
    };
    saveCase({ ...selectedCase, evidence: [note, ...selectedCase.evidence] });
  };
  get("healthImport").onclick = () => get("healthFile").click();
  get("healthFile").onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const item = selectedCase;
    try {
      const data = JSON.parse(await file.text());
      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        !Object.keys(data).length
      )
        throw Error();
      if (item !== selectedCase) return;
      const note = {
        created: Date.now(),
        kind: "healthImport",
        status: "observed",
        text: JSON.stringify(data, null, 2),
      };
      await saveCase({ ...item, evidence: [note, ...item.evidence] });
    } catch {
      get("caseNotice").textContent = words.badJson;
    }
  };
  get("exportCase").onclick = () =>
    downloadJson("ip-case", {
      case: selectedCase,
      reports: caseLinks(selectedCase),
    });
}
