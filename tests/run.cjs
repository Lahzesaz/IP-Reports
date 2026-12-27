// Exercise the local host with an injected resolver and sampler. No external traffic.
const assert = require("node:assert/strict");
const { createServer } = require("../desktop/server.cjs");
const {
  roundRows,
  summarizeSamples,
  recordSample,
  runPosition,
  migrateRun,
} = require("../web/services/samples.js");

async function test() {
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
  let calls = 0;
  const server = createServer(
    async (address, timeout) => {
      calls++;
      assert.equal(address, "8.8.8.8");
      assert.equal(timeout, 900);
      return 12;
    },
    async (name) => ({
      address: name === "example.org" ? "8.8.8.8" : "127.0.0.1",
    }),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    const html = await (await fetch(origin)).text();
    const token = html.match(/name="local-session" content="([^"]+)"/)[1];
    const sample = (data = {}, session = token, source = origin) =>
      fetch(origin + "/sample", {
        method: "POST",
        headers: { "X-Session": session, Origin: source },
        body: JSON.stringify({
          target: "example.org",
          timeout: 900,
          authorized: true,
          direct: true,
          ...data,
        }),
      });
    assert.equal((await fetch(origin + "/desktop/server.cjs")).status, 404);
    assert.equal((await sample({}, "invalid")).status, 403);
    assert.equal((await sample({}, token, "https://example.org")).status, 403);
    for (const invalid of [
      { target: "127.0.0.1" },
      { target: "private.example" },
      { timeout: 200 },
      { authorized: false },
      { direct: false },
    ])
      assert.equal((await sample(invalid)).status, 400);
    assert.equal(calls, 0);
    assert.deepEqual(await (await sample()).json(), {
      address: "8.8.8.8",
      ms: 12,
    });
    assert.equal(calls, 1);
    console.log(
      "Run statistics, loopback boundaries and sample handling passed.",
    );
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
test();
