const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = ["analysis", "history"]
  .map((name) => fs.readFileSync("web/services/" + name + ".js", "utf8"))
  .join("\n");
const pair = vm.runInNewContext(script + "\npairReports");
const first = { Target: "Example.org.", IPv4: "192.0.2.1", Round: 1 };
const second = { ...first, Target: "example.org", Round: "1" };
const changed = { ...second, IPv4: "192.0.2.2" };
const pairs = pair(
  { rows: [first, first, { ...first, Round: 2 }] },
  { rows: [second, changed] },
);
assert.equal(pairs.length, 4);
assert.equal(pairs[0][1], second);
assert.equal(pairs[1][1], null);
assert.equal(pairs[2][1], null);
assert.equal(pairs[3][0], null);
console.log(
  "History pairing preserves duplicate, unmatched and repeated rows.",
);
