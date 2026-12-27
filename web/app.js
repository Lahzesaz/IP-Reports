const translations = { en: enLabels, fa: faLabels };
const get = (id) => document.getElementById(id);
const reportFields = ["Score", "Median_ms", "Jitter_ms", "Loss_pct"];
const browserFields = ["Min_ms", "Median_ms", "Max_ms", "Failure_pct"];
let browserTest = false,
  fields = reportFields;
const globe = document.querySelector(".globe");
const nav = document.querySelector("nav");
const units = [" / 100", " ms", " ms", "%"];
let language = navigator.language.startsWith("fa") ? "fa" : "en";
try {
  const savedLanguage = localStorage.getItem("language");
  if (["en", "fa"].includes(savedLanguage)) language = savedLanguage;
} catch {
  // Keep the browser default when storage is disabled.
}
let words,
  records = sample,
  filtered = [],
  filter = 0;
function numeric(value) {
  return (
    value !== undefined &&
    value !== null &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}
function format(value) {
  return Number(value.toFixed(2)).toString();
}
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function setLanguage() {
  words = { ...translations[language] };
  if (browserTest) {
    words.metrics = words.httpMetrics;
    words.filters = words.httpFilters;
    words.privacy = words.note;
    words.drag = words.rotate;
  }
  if (get("overview").hidden) words.drag = words.rotate;
  get("destination").dir =
    get("destination").value === "all"
      ? language === "fa"
        ? "rtl"
        : "ltr"
      : "ltr";
  document.documentElement.lang = language;
  document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
  document
    .querySelectorAll("[data-text]")
    .forEach((node) => (node.textContent = words[node.dataset.text]));
  get("language").textContent = language === "fa" ? "English" : "فارسی";
  get("search").placeholder = words.search;
  canvas.setAttribute("aria-label", words.drag);
  updateSpin();
  const selected = get("measure").value || "1";
  get("measure").replaceChildren(
    ...words.metrics.map((name, i) => new Option(name, i)),
  );
  get("measure").value = selected;
  get("measure").setAttribute("aria-label", words.chart);
  get("filters").replaceChildren(
    ...words.filters.map((name, index) => {
      const button = element("button", name);
      button.onclick = () => {
        filter = index;
        render();
      };
      return button;
    }),
  );
  if (!get("execution").hidden) renderRun();
  else if (!get("planner").hidden) renderPlan();
  else if (!get("overview").hidden) render();
  else refreshWorkspace();
}
get("language").onclick = () => {
  language = language === "en" ? "fa" : "en";
  try {
    localStorage.setItem("language", language);
  } catch {
    noticeKey = "failedStorage";
  }
  setLanguage();
};
get("measure").onchange = drawChart;
get("search").oninput = render;
get("statusFilter").onchange = render;
get("sortResults").onchange = () => {
  sortDirection = get("sortResults").value === "Score" ? -1 : 1;
  render();
};
get("sortDirection").onclick = () => {
  sortDirection *= -1;
  render();
};
get("reset").onclick = get("home").onclick = showStart;
get("upload").onclick = () => get("file").click();
get("demo").onclick = () => showReport(sample);
for (const button of document.querySelectorAll('button[aria-haspopup="dialog"]')) {
  button.onclick = () => get(button.getAttribute("aria-controls")).showModal();
}
get("planGuide").hidden = Boolean(localSession);
get("test").onsubmit = async (event) => {
  await runTest(event);
  get("webGuide").close();
};
get("destination").onchange = setLanguage;

get("import").onclick = () => get("file").click();
get("file").onchange = importReport;
get("export").onclick = () => {
  get("exportCsv").disabled = !filtered.length;
  get("exportShared").disabled = !filtered.length;
  get("exportDialog").showModal();
};
get("exportCsv").onclick = exportReportCsv;
get("exportFull").onclick = () =>
  downloadJson(
    "ip-report-full",
    fullReport(records, browserTest, reportContext),
  );
get("exportShared").onclick = () =>
  downloadJson("ip-report-shared", sharedReport(filtered, browserTest));
function updateNavigation() {
  document
    .querySelectorAll("nav a")
    .forEach((link) =>
      link.classList.toggle(
        "active",
        link.hash === (location.hash || "#overview"),
      ),
    );
}
window.onhashchange = updateNavigation;
bindCatalog();
bindPlanner();
bindRun();
bindHistory();
bindSummaries();
bindCases();
showStart();
bindSettings();
restoreRun();
