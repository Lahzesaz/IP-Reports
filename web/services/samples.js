// Null means a timeout. Local errors never enter the sample history.
function summarizeSamples(samples) {
  const replies = samples
    .filter((value) => value !== null)
    .sort((a, b) => a - b);
  const mid = Math.floor(replies.length / 2);
  const median =
    replies.length % 2 ? replies[mid] : (replies[mid - 1] + replies[mid]) / 2;
  const changes = [];
  for (let i = 1; i < samples.length; i++) {
    if (samples[i] !== null && samples[i - 1] !== null)
      changes.push(Math.abs(samples[i] - samples[i - 1]));
  }
  return {
    Ping_sent: samples.length,
    Ping_received: replies.length,
    Median_ms: replies.length ? median : null,
    Loss_pct: samples.length
      ? (100 * (samples.length - replies.length)) / samples.length
      : null,
    Jitter_ms: changes.length
      ? changes.reduce((sum, value) => sum + value, 0) / changes.length
      : null,
  };
}

// Each round visits the same explicit list in order. Never mix sample sequences.
function runPosition(run) {
  const count = run.targets.length;
  const total = count * run.rounds;
  const index = Math.min(run.cursor, total - 1);
  const round = Math.floor(index / count) + 1;
  const targetIndex = index % count;
  const sent = run.entries.reduce(
    (sum, entry) => sum + entry.samples.length,
    0,
  );
  const done =
    run.cursor * run.perRound + (run.entries[run.cursor]?.samples.length || 0);
  return {
    round,
    targetIndex,
    target: run.targets[targetIndex],
    sent,
    done,
    total: total * run.perRound,
  };
}

function recordSample(run, result) {
  const index = run.cursor;
  const entry = (run.entries[index] ??= { samples: [] });
  if (result) {
    run.targets[index % run.targets.length].address = result.address;
    entry.samples.push(result.ms);
  } else entry.skipped = true;

  if (entry.skipped || entry.samples.length === run.perRound) {
    run.cursor++;
    if (run.cursor === run.targets.length * run.rounds) return true;
    if (run.cursor % run.targets.length === 0) run.wait = run.interval * 1000;
  }
  return false;
}

function migrateRun(run) {
  if (run.targets) return run;
  const { target, address, country, provider, samples, ...settings } = run;
  const restored = {
    ...settings,
    targets: [{ target, address, country, provider }],
    entries: [],
    cursor: 0,
  };
  for (const ms of samples) recordSample(restored, { address, ms });
  restored.wait = run.wait || 0;
  return restored;
}

function roundRows(run) {
  if (!run.targets) run = migrateRun(run);
  return run.entries.map((entry, index) => {
    const item = run.targets[index % run.targets.length];
    const status = entry.skipped
      ? "SKIPPED"
      : entry.samples.length === run.perRound
        ? "MEASURED"
        : run.state === "stoppedRun"
          ? "STOPPED"
          : "IN_PROGRESS";
    return {
      Target: item.target,
      Status: status,
      Case: run.caseName,
      Network: run.network,
      Profile: run.profile,
      Stage: run.stage,
      Country: item.country,
      Provider: item.provider,
      IPv4: item.address,
      Round: Math.floor(index / run.targets.length) + 1,
      ...summarizeSamples(entry.samples),
    };
  });
}
if (typeof module !== "undefined")
  module.exports = {
    summarizeSamples,
    roundRows,
    runPosition,
    recordSample,
    migrateRun,
  };
