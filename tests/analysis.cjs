const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = fs.readFileSync("web/services/analysis.js", "utf8");
const app = fs.readFileSync("web/app.js", "utf8");
const numeric = app.slice(
  app.indexOf("function numeric"),
  app.indexOf("function format"),
);
const dashboard = vm.runInNewContext(
  numeric + script + "\n({summarizeDestinations,compareRows,packetCounts})",
);
const rows = [
  {
    Target: "a.example",
    Status: "MEASURED",
    Ping_sent: "10",
    Ping_received: "0",
    Loss_pct: "100",
  },
  {
    Target: "A.example.",
    Status: "MEASURED",
    Ping_sent: "5",
    Ping_received: "4",
    Median_ms: "12",
  },
  { Target: "b.example", Status: "SKIPPED", Ping_sent: "0" },
  { Target: "c.example", Status: "MEASURED", Ping_sent: 5, Ping_received: 0 },
  { Target: "d.example", Status: "STOPPED", Ping_sent: 1, Ping_received: 0 },
];
const summary = dashboard.summarizeDestinations(rows);
assert.deepEqual(
  { ...summary },
  { total: 4, measured: 3, replied: 1, silent: 1, unknown: 2 },
);
assert.deepEqual(
  { ...dashboard.packetCounts(rows) },
  { sent: 20, received: 4 },
);
for (const direction of [1, -1]) {
  const records = [{ Score: "" }, { Score: 0 }, { Score: "78" }];
  records.sort((a, b) => dashboard.compareRows(a, b, "Score", direction));
  assert.equal(records[2].Score, "");
  assert.equal(records[0].Score, direction === 1 ? 0 : "78");
}
console.log("Destination summaries, weighted reply rate and sorting passed.");

const summaries = vm.runInNewContext(
  numeric +
    script +
    "\n" +
    fs.readFileSync("web/services/summaries.js", "utf8") +
    "\n({providerSummaries,stabilitySummaries})",
);
const firstRound = {
  Target: "a.example",
  IPv4: "192.0.2.1",
  Round: 1,
  Status: "MEASURED",
  Provider: "Example",
  Median_ms: 10,
  Loss_pct: 0,
  TCP443: "2/2",
};
const repeated = [
  firstRound,
  {
    ...firstRound,
    Round: "2",
    Provider: "example",
    Median_ms: 35,
    TCP443: "1/2",
  },
  { ...firstRound, Round: 3, Status: "SKIPPED", Median_ms: "", TCP443: "" },
  {
    ...firstRound,
    Round: 4,
    IPv4: "192.0.2.2",
    Median_ms: 99,
    TCP443: "NOT_TESTED",
  },
];
const stability = summaries.stabilitySummaries(repeated);
assert.equal(stability.length, 1);
assert.equal(stability[0].roundCount, 3);
assert.equal(stability[0].measured, 2);
assert.equal(stability[0].latencyRange, 25);
assert.equal(stability[0].worstLoss, 0);
assert.equal(stability[0].tcpRatio, "3/4");
assert.equal(
  summaries.stabilitySummaries([...repeated, firstRound])[0].latencyRange,
  null,
);
assert.equal(summaries.stabilitySummaries([firstRound, firstRound]).length, 0);
const providers = summaries.providerSummaries(repeated);
assert.equal(providers.length, 1);
assert.equal(providers[0].uniqueTargets, 1);
assert.equal(providers[0].skipped, 1);
assert.equal(providers[0].tcpAll, "1/2");
console.log("Provider grouping and stability summaries passed.");
