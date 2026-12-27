const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const buildPlan = vm.runInNewContext(
  fs.readFileSync("web/services/plan.js", "utf8") + "\nbuildPlan",
);
const defaults = {
  profile: "standard",
  count: 2,
  checks: ["ping", "tcp"],
  ports: "80, 443",
  workers: 4,
  timeout: 1200,
  rounds: 3,
  interval: 60,
  authorized: true,
  direct: true,
};
function plan(overrides = {}) {
  return buildPlan({ ...defaults, ...overrides });
}
for (const [profile, ping, tcp] of [
  ["flash", 6, 4],
  ["quick", 10, 8],
  ["standard", 40, 12],
  ["full", 200, 12],
  ["stability", 120, 36],
]) {
  const result = plan({ profile });
  assert.equal(result.errors.length, 0);
  assert.equal(result.pingTotal, ping);
  assert.equal(result.tcpTotal, tcp);
  assert.equal(result.canScore, profile !== "flash");
}
assert.equal(plan({ ports: "80،443,443" }).tcpTotal, 12);
for (const ports of ["", "80,", "0", "65536", "1,2,3,4,5", "80.5"])
  assert(plan({ ports }).errors.includes("badPorts"));
assert.equal(plan({ checks: ["ping"], ports: "" }).tcpTotal, 0);
assert(plan({ checks: [] }).errors.includes("needCheck"));
assert(plan({ count: 251 }).errors.includes("limit"));
assert(
  plan({ profile: "stability", count: 31 }).errors.includes("stabilityLimit"),
);
assert.equal(
  plan({ profile: "stability", count: 31, rounds: 1 }).errors.length,
  0,
);
for (const change of [
  { workers: 9 },
  { timeout: 299 },
  { rounds: 13 },
  { interval: 14 },
  { rounds: 1.5 },
])
  assert(
    plan({ profile: "stability", ...change }).errors.includes("badTiming"),
  );
assert(plan({ checks: ["bgp"] }).errors.includes("needExternal"));
assert(plan({ publicIp: true }).errors.includes("needExternal"));
assert(plan({ authorized: false }).errors.includes("needConsent"));
assert(plan({ direct: false }).errors.includes("needConsent"));
console.log("Profiles, estimates, input limits and permissions passed.");
