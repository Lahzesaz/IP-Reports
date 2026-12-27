function showStart() {
  browserTest = false;
  get("overview").hidden = true;
  nav.hidden = true;
  get("start").hidden = false;
  get("entry").hidden = false;
  get("catalog").hidden = true;
  get("visual").append(globe);
  markers = [];
  get("countries").textContent = "";
  get("progress").textContent = "";
  history.replaceState(null, "", location.pathname + location.search);
  updateNavigation();
  setLanguage();
  window.scrollTo(0, 0);
}
async function runTest(event) {
  event.preventDefault();
  const selected = get("destination").value;
  const names = selected === "all" ? Object.keys(destinations) : [selected];
  const controls = document.querySelectorAll(
    "#start button, #destination, #language",
  );
  controls.forEach((control) => (control.disabled = true));
  get("progress").textContent = words.running + "…";
  const results = await Promise.all(names.map(measureDestination));
  controls.forEach((control) => (control.disabled = false));
  get("progress").textContent = "";
  refreshWorkspace();
  showReport(results, true);
}
