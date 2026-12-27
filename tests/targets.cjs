const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const Papa = require("../web/vendor/papaparse.min.js");
const api = vm.runInNewContext(
  fs.readFileSync("web/services/targets.js", "utf8") +
    "\n({reviewTargets, canonicalTarget, readTargetFile})",
  { URL, Papa },
);

async function checkTargets() {
  for (const address of [
    "127.0.0.1",
    "::1",
    "10.0.0.1",
    "192.0.2.1",
    "100.64.1.1",
    "172.31.0.1",
    "0x7f.1",
    "8.08.8.8",
    "bad..org",
    "a-.org",
    "256.1.1.1",
  ]) {
    assert.equal(api.canonicalTarget(address), null, address);
  }
  assert.equal(
    api.canonicalTarget("مثال.ایران"),
    new URL("https://مثال.ایران").hostname,
  );
  const review = api.reviewTargets(
    "8.8.8.8، EXAMPLE.org.؛example.org 192.168.1.1",
    new Map(),
  );
  assert.deepEqual([...review.valid.keys()], ["8.8.8.8", "example.org"]);
  assert.equal(review.invalid.length, 1);
  assert.equal(review.duplicates.length, 1);
  const csv = (text) =>
    api.readTargetFile({ name: "list.csv", text: async () => text });
  const rows = await csv(
    "آدرس IP,شرکت,کشور,شهر\n1.1.1.1,Alpha,Australia,Sydney",
  );
  assert.equal(rows[0].provider, "Alpha");
  assert.equal(rows[0].city, "Sydney");
  await assert.rejects(csv("Target,Median_ms\nexample.org,24"), /reportFile/);
  console.log("Target validation, normalization and CSV checks passed.");
}
checkTargets();
