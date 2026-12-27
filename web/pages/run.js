const localSession = document.querySelector(
  'meta[name="local-session"]',
)?.content;
const checkpointKey = "ip-reports.pending";
let currentRun = null;
let runTimer;
let sampling = false;
let lastUpdate = 0;

function showRunOptions(input, plan) {
  const supported =
    input.count > 0 &&
    input.checks.length === 1 &&
    input.checks[0] === "ping" &&
    !input.publicIp;
  get("nativeInfo").textContent = !localSession
    ? words.launchLocal
    : words.pingInfo;
  get("pingOnly").hidden = !localSession || supported;
  get("beginRun").hidden = !localSession || !supported;
  get("beginRun").disabled = plan.errors.length > 0;
}

function saveCheckpoint() {
  try {
    if (!currentRun) sessionStorage.removeItem(checkpointKey);
    else sessionStorage.setItem(checkpointKey, JSON.stringify(currentRun));
  } catch {
    if (currentRun) currentRun.noStorage = true;
  }
}

function restoreRun(snapshot) {
  if (!localSession) return;
  try {
    const saved = snapshot || JSON.parse(sessionStorage.getItem(checkpointKey));
    if (!saved) return;
    currentRun = migrateRun(saved);
    if (
      !currentRun.targets.length ||
      currentRun.targets.some(
        (item) => canonicalTarget(item.target) !== item.target,
      )
    )
      throw Error("Invalid target list");

    if (!finished()) {
      currentRun.state = "interrupted";
      currentRun.resumed = true;
    }
    get("overview").hidden = true;
    nav.hidden = true;
    get("targets").value = currentRun.targets
      .map((item) => item.target)
      .join("\n");
    for (const item of currentRun.targets) metadata.set(item.target, item);
    get("profile").value = saved.profile;
    get("stage").value = saved.stage;
    get("networkName").value = saved.network;
    get("caseName").value = saved.caseName;
    get("timeout").value = saved.timeout;
    if (saved.profile === "stability") {
      get("rounds").value = saved.rounds;
      if (saved.interval) get("interval").value = saved.interval;
    }
    setPingOnly();
    updateReview();
    openRun();
    saveCheckpoint();
  } catch {
    currentRun = null;
  }
}

function finished() {
  return ["completeRun", "stoppedRun"].includes(currentRun.state);
}

function openRun() {
  get("start").hidden = true;
  get("planner").hidden = true;
  get("execution").hidden = false;
  window.scrollTo(0, 0);
  lastUpdate = performance.now();
  renderRun();
  if (!finished()) runTimer = setInterval(tickRun, 250);
}

function renderRun(updateRows = true) {
  const run = currentRun;
  const { target, targetIndex, round, sent, done, total } = runPosition(run);
  const running = run.state === "activeRun";
  get("activeTarget").textContent =
    target.target +
    (target.address && target.address !== target.target
      ? " · " + target.address
      : "");
  get("runPosition").textContent =
    words.roundCount +
    " " +
    round +
    " " +
    words.outOf +
    " " +
    run.rounds +
    " · " +
    words.target +
    " " +
    (targetIndex + 1) +
    " " +
    words.outOf +
    " " +
    run.targets.length;
  get("skipRun").hidden = run.state !== "sampleError";
  get("runState").textContent = words[run.state];
  get("runBar").max = total;
  get("runBar").value = done;
  get("sampleCount").textContent =
    words.pingSamples +
    " · " +
    sent +
    " " +
    words.outOf +
    " " +
    total +
    (done > sent ? " · " + words.omitted + " " + (done - sent) : "");
  get("elapsed").textContent =
    words.elapsed +
    " · " +
    Math.floor(run.elapsed / 1000) +
    " " +
    words.seconds;
  const remaining =
    (total - done) * (run.workTime / Math.max(1, sent)) +
    run.wait +
    Math.max(0, run.rounds - round) * run.interval * 1000;
  get("eta").textContent =
    words.remaining +
    " · " +
    (sent && !finished()
      ? Math.ceil(remaining / 1000) + " " + words.seconds
      : "—");
  get("savePaused").hidden = finished() || running || sampling;
  get("pauseRun").hidden = finished();
  get("pauseRun").disabled = !running && sampling;
  get("pauseRun").textContent = running ? words.pauseRun : words.resumeRun;
  get("stopRun").hidden = finished();
  get("viewRun").hidden = !finished() || !done;
  get("exitRun").hidden = !finished();
  get("runNote").textContent =
    (run.state === "sampleError"
      ? words.errorInfo
      : run.wait > 0 && !finished()
        ? words.roundWait
        : words.liveInfo) + (run.noStorage ? " " + words.noStorage : "");
  if (!updateRows) return;
  const labels = [
    words.target,
    "IPv4",
    words.statusLabel,
    words.roundCount,
    words.sent,
    words.received,
    ...words.metrics.slice(1),
  ];
  get("liveHead").replaceChildren(
    ...labels.map((label) => element("th", label)),
  );
  const body = get("liveRows");
  body.replaceChildren();
  for (const row of roundRows(run)) {
    const tr = body.insertRow();
    for (const text of [row.Target, row.IPv4, translateStatus(row.Status)]) {
      const cell = tr.insertCell();
      cell.dir = "auto";
      cell.textContent = text || "—";
    }
    for (const key of [
      "Round",
      "Ping_sent",
      "Ping_received",
      "Median_ms",
      "Jitter_ms",
      "Loss_pct",
    ]) {
      const cell = tr.insertCell();
      cell.dir = "ltr";
      cell.textContent =
        row[key] === null
          ? "—"
          : format(row[key]) +
            (key.endsWith("_ms") ? " ms" : key === "Loss_pct" ? "%" : "");
    }
  }
}

function changeRunState(state) {
  currentRun.state = state;
  lastUpdate = performance.now();
  saveCheckpoint();
  renderRun();
  if (finished()) clearInterval(runTimer);
}

function tickRun() {
  const run = currentRun;
  if (run.state !== "activeRun") return;
  const now = performance.now();
  const delta = now - lastUpdate;
  lastUpdate = now;
  run.elapsed += delta;
  run.wait = Math.max(0, run.wait - delta);
  if (!sampling && !run.wait) requestSample(run);
  renderRun(false);
}

async function requestSample(run) {
  sampling = true;
  const start = performance.now();
  const { target } = runPosition(run);
  try {
    const response = await fetch("/sample", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Session": localSession,
      },
      body: JSON.stringify({
        target: target.address || target.target,
        timeout: run.timeout,
        authorized: true,
        direct: true,
      }),
      signal: AbortSignal.timeout(run.timeout + 10000),
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    if (currentRun !== run || finished()) return;
    run.workTime += performance.now() - start;
    if (recordSample(run, result)) changeRunState("completeRun");
    else saveCheckpoint();
  } catch {
    if (currentRun === run && !finished()) changeRunState("sampleError");
  } finally {
    sampling = false;
    if (currentRun) renderRun();
  }
}

function setPingOnly() {
  for (const box of document.querySelectorAll("#checks input"))
    box.checked = box.id === "ping";
}
function bindRun() {
  get("pingOnly").onclick = () => {
    setPingOnly();
    renderPlan();
  };
  get("beginRun").onclick = () => {
    const plan = renderPlan();
    if (!localSession || plan.errors.length || get("beginRun").hidden) return;
    const input = readPlan();
    currentRun = {
      started: Date.now(),
      targets: plannedTargets.map((target) => {
        const info = metadata.get(target) || catalog.get(target);
        return { target, country: info?.country, provider: info?.provider };
      }),
      stage: get("stage").value,
      profile: input.profile,
      network: get("networkName").value,
      caseName: get("caseName").value,
      timeout: input.timeout,
      perRound: profiles[input.profile].ping,
      rounds: plan.rounds,
      interval: plan.interval,
      entries: [],
      cursor: 0,
      state: "activeRun",
      elapsed: 0,
      workTime: 0,
      wait: 0,
    };
    saveCheckpoint();
    openRun();
  };
  get("pauseRun").onclick = () => {
    if (!localSession || finished()) return;
    changeRunState(
      currentRun.state === "activeRun" ? "pausedRun" : "activeRun",
    );
  };
  get("skipRun").onclick = () => {
    if (currentRun.state !== "sampleError" || sampling) return;
    changeRunState(
      recordSample(currentRun, null) ? "completeRun" : "activeRun",
    );
  };
  get("stopRun").onclick = () => changeRunState("stoppedRun");
  function leave() {
    clearInterval(runTimer);
    currentRun = null;
    saveCheckpoint();
    get("execution").hidden = true;
  }
  get("savePaused").onclick = () => openSaveDialog(true);
  get("viewRun").onclick = async () => {
    const rows = roundRows(currentRun);
    const run = currentRun;
    get("viewRun").disabled = true;
    try {
      await enrichMeasurements(rows, run.entries);
    } catch {
      alert(words.analysisError);
    } finally {
      get("viewRun").disabled = false;
    }
    if (currentRun !== run) return;
    leave();
    showReport(rows, false, { run, name: run.caseName });
  };
  get("exitRun").onclick = () => {
    leave();
    showStart();
  };
}
