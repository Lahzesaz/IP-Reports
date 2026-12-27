function applyPreferences() {
  const prefs = readLocal(preferencesKey, defaults);
  get("networkName").value = prefs.network;
  get("timeout").value = prefs.timeout;
  get("profile").value = prefs.profile;
  get("profile").dispatchEvent(new Event("input", { bubbles: true }));
}

async function showSettings() {
  const settings = readLocal(preferencesKey, defaults);
  get("defaultLanguage").value = language;
  get("defaultNetwork").value = settings.network;
  get("defaultTimeout").value = settings.timeout;
  get("defaultProfile").replaceChildren(
    ...Array.from(
      get("profile").options,
      (option) => new Option(option.text, option.value),
    ),
  );
  get("defaultProfile").value = settings.profile;
  get("settingsNotice").textContent = "";
  refreshRuleCount();
  if (!get("settingsDialog").open) get("settingsDialog").showModal();
  const origin =
    location.protocol === "file:" ? words.localFile : location.origin;
  try {
    const data = await makeBackup();
    get("storageInfo").textContent =
      origin +
      " · " +
      [
        words.catalog + " " + data.catalog.length,
        words.casesTitle + " " + data.cases.length,
        words.archive + " " + data.reports.length,
      ].join(" · ");
  } catch {
    get("settingsNotice").textContent = words.failedStorage;
  }
}

function refreshRuleCount() {
  get("ruleCount").textContent =
    words.rulesCount + " · " + readLocal(rulesKey, []).length;
  get("clearRules").disabled = !ruleIndex.size;
}
async function updateRules(rules) {
  localStorage.setItem(rulesKey, JSON.stringify(rules));
  ruleIndex = indexRules(rules);
  refreshRuleCount();
  get("settingsNotice").textContent = words.settingsSaved;
}

function bindSettings() {
  document
    .querySelectorAll("[data-dismiss]")
    .forEach(
      (button) => (button.onclick = () => button.closest("dialog").close()),
    );
  applyPreferences();
  get("openSettings").onclick = showSettings;
  get("preferences").onsubmit = async (event) => {
    event.preventDefault();
    const prefs = {
      profile: get("defaultProfile").value,
      network: get("defaultNetwork").value.trim(),
      timeout: get("defaultTimeout").valueAsNumber,
    };
    try {
      localStorage.setItem(preferencesKey, JSON.stringify(prefs));
      localStorage.setItem("language", get("defaultLanguage").value);
      language = get("defaultLanguage").value;
      setLanguage();
      applyPreferences();
      await showSettings();
      get("settingsNotice").textContent = words.settingsSaved;
    } catch {
      get("settingsNotice").textContent = words.failedStorage;
    }
  };
  get("importRules").onclick = () => get("rulesFile").click();
  get("rulesFile").onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      const rules = parseRules(await file.text());
      if (!rules.length) throw Error();
      if (ruleIndex.size && !confirm(words.replaceRules)) return;
      await updateRules(rules);
    } catch (error) {
      get("settingsNotice").textContent =
        error instanceof DOMException ? words.failedStorage : words.badRules;
    }
  };
  get("clearRules").onclick = () => {
    if (confirm(words.replaceRules))
      updateRules([]).catch(
        () => (get("settingsNotice").textContent = words.failedStorage),
      );
  };
  get("backupData").onclick = async () => {
    try {
      downloadJson("ip-reports-backup", await makeBackup());
    } catch {
      get("settingsNotice").textContent = words.failedStorage;
    }
  };
  get("restoreData").onclick = () => get("backupFile").click();
  get("backupFile").onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    let data;
    try {
      data = JSON.parse(await file.text());
      if (!validBackup(data)) throw Error();
    } catch {
      get("settingsNotice").textContent = words.badBackup;
      return;
    }
    if (confirm(words.confirmRestore))
      replaceData(data).catch(
        () => (get("settingsNotice").textContent = words.failedStorage),
      );
  };
  get("clearData").onclick = () => {
    if (confirm(words.confirmClear))
      replaceData({
        language,
        preferences: defaults,
        rules: [],
        catalog: [],
        cases: [],
        reports: [],
      }).catch(() => (get("settingsNotice").textContent = words.failedStorage));
  };
}
