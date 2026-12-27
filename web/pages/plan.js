let plannedTargets = [];

function readPlan() {
  return {
    count: plannedTargets.length,
    profile: get("profile").value,
    checks: Array.from(
      document.querySelectorAll("#checks input[name=check]:checked"),
      (box) => box.value,
    ),
    ports: get("ports").value,
    timeout: get("timeout").valueAsNumber,
    workers: get("workers").disabled ? 1 : get("workers").valueAsNumber,
    rounds: get("rounds").valueAsNumber,
    interval: get("interval").valueAsNumber,
    publicIp: get("publicIp").checked,
    authorized: get("authorized").checked,
    direct: get("direct").checked,
    external: get("external").checked,
  };
}

function renderPlan() {
  const input = readPlan();
  const workers = get("workers");
  const serial = Boolean(
    localSession &&
    input.checks.length === 1 &&
    input.checks[0] === "ping" &&
    !input.publicIp,
  );
  if (serial !== workers.disabled) {
    if (serial) {
      workers.dataset.previous = workers.value;
      workers.value = "1";
    } else workers.value = workers.dataset.previous ?? "4";
    workers.disabled = serial;
  }
  input.workers = workers.valueAsNumber;
  const plan = buildPlan(input);
  get("portField").hidden = !input.checks.includes("tcp");
  document
    .querySelectorAll(".repeat")
    .forEach((label) => (label.hidden = input.profile !== "stability"));
  get("interval").disabled = plan.rounds === 1;
  get("externalField").hidden = !plan.external;
  if (!plan.external) get("external").checked = false;
  get("targetSummary").textContent = words.targetsLabel + " · " + input.count;
  const estimates = [
    [
      words.roundCount,
      Number.isInteger(plan.rounds) && plan.rounds >= 1 && plan.rounds <= 12
        ? plan.rounds
        : null,
    ],
    [words.pingSamples, plan.pingTotal],
    [words.tcpAttempts, plan.tcpTotal],
  ];
  get("estimates").replaceChildren(
    ...estimates.map(([label, count]) => {
      const item = element("div", label);
      item.append(element("b", count ?? "—"));
      return item;
    }),
  );
  get("scoreHint").textContent = plan.canScore
    ? words.scorePossible
    : words.scoreUnavailable;
  get("planStatus").textContent = plan.errors
    .map((key) => words[key])
    .join(" ");
  get("downloadPlan").disabled = plan.errors.length > 0;
  showRunOptions(input, plan);
  return plan;
}

function downloadPlan(event) {
  event.preventDefault();
  const plan = renderPlan();
  if (plan.errors.length) return;
  const input = readPlan();
  const lines = ["IP Reports — " + words.planTitle, words.planOnly, ""];
  function add(key, value) {
    lines.push(words[key] + " · " + value);
  }
  add("caseName", get("caseName").value.trim() || "—");
  add("networkName", get("networkName").value.trim() || "—");
  for (const key of ["stage", "profile"])
    add(key, get(key).selectedOptions[0].textContent);
  add("checkTitle", input.checks.join(", ").toUpperCase());
  if (plan.ports.length) add("ports", plan.ports.join(", "));
  if (input.publicIp) lines.push(words.publicIp);
  add("timeoutLabel", input.timeout);
  add("workersLabel", input.workers);
  add("roundCount", plan.rounds);
  if (plan.interval) add("intervalLabel", plan.interval);
  add("pingSamples", plan.pingTotal);
  add("tcpAttempts", plan.tcpTotal);
  lines.push(
    words.estimateInfo,
    get("scoreHint").textContent,
    "",
    words.authorized,
    words.direct,
  );
  if (plan.external) lines.push(words.external);
  lines.push("");
  add("targetsLabel", input.count);
  lines.push(...plannedTargets);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", lines.join("\r\n")], {
      type: "text/plain;charset=utf-8",
    }),
  );
  link.download = "ip-analysis-plan.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function applyProfile() {
  const full = get("profile").value === "full";
  for (const box of document.querySelectorAll("#checks input[name=check]")) {
    box.checked =
      ["ping", "tcp"].includes(box.value) ||
      (full && ["trace", "mtu", "ptr"].includes(box.value));
  }
  get("publicIp").checked = false;
}

function bindPlanner() {
  get("configure").onclick = () => {
    plannedTargets = [...updateReview().keys()];
    if (get("configure").disabled) return;
    get("plannedTargets").textContent = plannedTargets.join("\n");
    get("start").hidden = true;
    get("planner").hidden = false;
    for (const key of ["authorized", "direct", "external"])
      get(key).checked = false;
    renderPlan();
    window.scrollTo(0, 0);
    get("planTitle").focus();
  };
  get("backToList").onclick = () => {
    get("planner").hidden = true;
    get("start").hidden = false;
    refreshWorkspace();
    get("targets").focus();
  };
  get("planForm").oninput = (event) => {
    const id = event.target.id;
    if (id === "stage") {
      const stage = get("stage").value;
      if (stage === "Stability") get("profile").value = "stability";
      else if (
        ["Before", "AfterDirect"].includes(stage) ||
        get("profile").value === "stability"
      )
        get("profile").value = "standard";
      applyProfile();
    }
    if (id === "profile") {
      if (get("profile").value === "stability")
        get("stage").value = "Stability";
      else if (get("stage").value === "Stability")
        get("stage").value = "PrePurchase";
      applyProfile();
    }
    if (id === "rpki" && get("rpki").checked) get("bgp").checked = true;
    if (id === "bgp" && !get("bgp").checked) get("rpki").checked = false;
    if (["publicIp", "rpki", "bgp"].includes(id))
      get("external").checked = false;
    renderPlan();
  };
  get("planForm").onsubmit = downloadPlan;
}
