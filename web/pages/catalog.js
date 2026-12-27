const catalogKey = "ip-reports.catalog.v1";
const metadata = new Map();
const selectedTargets = new Set();
let catalog = new Map();
let visibleTargets = [];
let noticeKey = "";
try {
  const stored = JSON.parse(localStorage.getItem(catalogKey) || "[]");
  for (const row of stored) catalog.set(row.target, row);
} catch {
  noticeKey = "failedStorage";
}

function notifyUser(key) {
  noticeKey = key;
  get("notice").textContent = words[key] || "";
}

function changePage(openCatalog) {
  get("entry").hidden = openCatalog;
  get("catalog").hidden = !openCatalog;
  notifyUser("");
  refreshWorkspace();
}

function updateReview() {
  const { valid, invalid, duplicates } = reviewTargets(
    get("targets").value,
    metadata,
  );
  get("counts").replaceChildren(
    ...[
      ["validCount", valid.size],
      ["badCount", invalid.length],
      ["repeatCount", duplicates.length],
    ].map(([key, count]) => element("span", words[key] + " · " + count)),
  );
  get("issues").hidden = !invalid.length && !duplicates.length;
  get("details").replaceChildren();
  for (const [label, list] of [
    [words.badCount, invalid],
    [words.repeatCount, duplicates],
  ]) {
    if (!list.length) continue;
    const line = element("p", list.join(", "));
    line.dir = "ltr";
    get("details").append(element("b", label), line);
  }
  get("clean").disabled = get("issues").hidden;
  get("saveList").disabled = !valid.size;
  get("clear").disabled = !get("targets").value;
  get("limit").hidden = valid.size <= 250;
  get("configure").disabled =
    !valid.size || valid.size > 250 || invalid.length > 0;
  get("planHint").textContent = invalid.length
    ? words.fixList
    : !valid.size
      ? words.needTarget
      : "";
  return valid;
}

function appendEntries(entries) {
  const added = [];
  for (const row of entries) {
    const target = canonicalTarget(row.target);
    if (target && !metadata.has(target)) metadata.set(target, row);
    added.push(row.target);
  }
  get("targets").value = [get("targets").value, ...added]
    .filter(Boolean)
    .join("\n");
  updateReview();
}
async function loadList(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  try {
    const entries = await readTargetFile(file);
    if (!entries.length) throw Error("badList");
    appendEntries(entries);
    notifyUser("loaded");
  } catch (error) {
    notifyUser(error.message === "reportFile" ? "reportFile" : "badList");
  }
}

function saveCatalog(next) {
  try {
    localStorage.setItem(catalogKey, JSON.stringify([...next.values()]));
  } catch {
    notifyUser("failedStorage");
    return false;
  }
  catalog = next;
  refreshWorkspace();
  return true;
}
function addEntries(rows) {
  const next = new Map(catalog);
  for (const row of rows) {
    if (!next.has(row.target)) next.set(row.target, row);
  }
  if (catalog.size === next.size) {
    notifyUser("exists");
    return false;
  }
  if (!saveCatalog(next)) return false;
  notifyUser("saved");
  return true;
}

function fillFilter(key) {
  const select = get(key + "Filter");
  const previous = select.value;
  const options = new Set(
    [...catalog.values()].map((row) => row[key]).filter(Boolean),
  );
  select.replaceChildren(
    new Option(words[key], ""),
    ...[...options].sort().map((value) => new Option(value, value)),
  );
  select.value = options.has(previous) ? previous : "";
  select.setAttribute("aria-label", words[key]);
}
function updateSelection() {
  get("selected").textContent = words.chosen + " · " + selectedTargets.size;
  for (const id of ["use", "delete", "deselect"])
    get(id).disabled = !selectedTargets.size;
  get("selectAll").disabled = !visibleTargets.length;
}
function renderCatalog() {
  const query = get("find").value.toLowerCase().trim();
  const provider = get("providerFilter").value;
  const country = get("countryFilter").value;
  visibleTargets = [...catalog.values()].filter(
    (row) =>
      (!country || row.country === country) &&
      (!provider || row.provider === provider) &&
      [row.target, row.provider, row.country, row.city]
        .join(" ")
        .toLowerCase()
        .includes(query),
  );
  const body = get("catalogRows");
  body.replaceChildren();
  get("noRows").hidden = visibleTargets.length > 0;
  for (const row of visibleTargets) {
    const line = body.insertRow();
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.setAttribute("aria-label", row.target);
    checkbox.checked = selectedTargets.has(row.target);
    checkbox.onchange = () => {
      if (checkbox.checked) selectedTargets.add(row.target);
      else selectedTargets.delete(row.target);
      updateSelection();
    };
    line.insertCell().append(checkbox);
    for (const key of ["target", "provider", "country", "city", "source"]) {
      const cell = line.insertCell();
      cell.dir = key === "target" ? "ltr" : "auto";
      cell.textContent = row[key] || "—";
    }
  }
  updateSelection();
}
function refreshWorkspace() {
  get("total").textContent = catalog.size;
  get("inputTab").setAttribute("aria-pressed", get("catalog").hidden);
  get("catalogTab").setAttribute("aria-pressed", !get("catalog").hidden);
  for (const [id, key] of Object.entries({
    address: "target",
    company: "provider",
    region: "country",
    city: "city",
    find: "search",
  })) {
    get(id).placeholder = words[key];
    get(id).setAttribute("aria-label", words[key]);
  }
  notifyUser(noticeKey);
  updateReview();
  if (get("catalog").hidden) return;
  fillFilter("provider");
  fillFilter("country");
  renderCatalog();
}

function bindCatalog() {
  get("inputTab").onclick = () => changePage(false);
  get("catalogTab").onclick = () => changePage(true);
  get("targets").oninput = () => {
    notifyUser("");
    updateReview();
  };
  get("loadTargets").onclick = () => get("listFile").click();
  get("listFile").onchange = loadList;
  get("clean").onclick = () => {
    get("targets").value = [...updateReview().keys()].join("\n");
    updateReview();
  };
  get("clear").onclick = () => {
    metadata.clear();
    get("targets").value = "";
    notifyUser("");
    updateReview();
  };
  get("saveList").onclick = () => addEntries(updateReview().values());
  get("addOne").onclick = () => {
    get("single").hidden = !get("single").hidden;
    get("address").focus();
  };
  get("single").onsubmit = (event) => {
    event.preventDefault();
    const target = canonicalTarget(get("address").value);
    if (!target) return notifyUser("badAddress");
    if (
      addEntries([
        {
          target,
          provider: get("company").value.trim(),
          country: get("region").value.trim(),
          city: get("city").value.trim(),
        },
      ])
    )
      get("single").reset();
  };
  get("find").oninput = renderCatalog;
  get("providerFilter").onchange = get("countryFilter").onchange =
    renderCatalog;
  get("selectAll").onclick = () => {
    for (const row of visibleTargets) selectedTargets.add(row.target);
    renderCatalog();
  };
  get("deselect").onclick = () => {
    selectedTargets.clear();
    renderCatalog();
  };
  get("use").onclick = () => {
    const present = updateReview();
    const entries = [...selectedTargets]
      .filter((target) => !present.has(target))
      .map((target) => catalog.get(target));
    appendEntries(entries);
    selectedTargets.clear();
    changePage(false);
    get("targets").focus();
  };
  get("delete").onclick = () => {
    if (!confirm(words.confirmDelete + " (" + selectedTargets.size + ")"))
      return;
    const next = new Map(catalog);
    for (const target of selectedTargets) next.delete(target);
    if (saveCatalog(next)) {
      selectedTargets.clear();
      renderCatalog();
      notifyUser("deleted");
    }
  };
}
