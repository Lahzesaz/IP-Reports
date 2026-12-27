// Browser-side round summaries and session recovery.
const assert = require("node:assert/strict");
const {
  roundRows,
  summarizeSamples,
  recordSample,
  runPosition,
  migrateRun,
} = require("../web/services/samples.js");

function test() {
  const stats = summarizeSamples([10, 14, null, 31, 37]);
  assert.equal(stats.Median_ms, 22.5);
  assert.equal(stats.Loss_pct, 20);
  assert.equal(stats.Jitter_ms, 5);
  assert.equal(summarizeSamples([null, null]).Median_ms, null);
  assert.equal(summarizeSamples([0]).Median_ms, 0);
  const rows = roundRows({
    target: "example.org",
    samples: [1, 3, 7, null],
    perRound: 3,
    state: "stoppedRun",
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[1].Status, "STOPPED");
  assert.equal(rows[1].Ping_received, 0);
  assert.equal(rows[1].Loss_pct, 100);

  const batch = {
    targets: [{ target: "a.example" }, { target: "b.example" }],
    cursor: 0,
    rounds: 2,
    interval: 30,
    perRound: 2,
    entries: [],
    wait: 0,
  };
  const sampleA = { address: "192.0.2.1", ms: 4 };
  const sampleB = { address: "192.0.2.2", ms: 50 };
  recordSample(batch, sampleA);
  recordSample(batch, sampleA);
  assert.equal(batch.wait, 0);
  assert.equal(runPosition(batch).target.target, "b.example");
  recordSample(batch, sampleB);
  recordSample(batch, { ...sampleB, ms: null });
  assert.equal(batch.wait, 30000);
  const restored = migrateRun(JSON.parse(JSON.stringify(batch)));
  restored.wait = 0;
  assert.equal(runPosition(restored).target.address, sampleA.address);
  recordSample(restored, null);
  recordSample(restored, sampleB);
  assert(recordSample(restored, sampleB));
  assert.equal(restored.wait, 0);
  assert.equal(runPosition(restored).sent, 6);
  assert.equal(runPosition(restored).done, 8);
  assert.deepEqual(
    roundRows(restored).map((row) => [
      row.Target,
      row.Round,
      row.Status,
      row.Median_ms,
      row.Loss_pct,
    ]),
    [
      ["a.example", 1, "MEASURED", 4, 0],
      ["b.example", 1, "MEASURED", 50, 50],
      ["a.example", 2, "SKIPPED", null, null],
      ["b.example", 2, "MEASURED", 50, 0],
    ],
  );
  console.log("Run statistics and recovery passed.");
}
test();
