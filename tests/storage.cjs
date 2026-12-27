const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = vm.createContext({ URL });
for (const name of ["targets", "plan", "storage"]) {
  vm.runInContext(
    fs.readFileSync("web/services/" + name + ".js", "utf8"),
    context,
  );
}

const { parseRules, matchesLocalRule, validBackup } = context;
context.rules = parseRules("8.8.8.0/24 # range\n1.1.1.1\n1.1.1.1");
assert.equal(context.rules.length, 2);
vm.runInContext("ruleIndex = indexRules(rules)", context);
assert.equal(matchesLocalRule("8.8.8.255"), true);
assert.equal(matchesLocalRule("8.8.9.0"), false);
assert.equal(matchesLocalRule("1.1.1.1"), true);
assert.equal(matchesLocalRule("1.1.1.2"), false);
assert.equal(matchesLocalRule("example.org"), null);
for (const rule of ["1.2.3.256", "8.8.8.8/33", "8.8.8.8/24/1"]) {
  assert.throws(() => parseRules(rule), /badRules/);
}

const backup = {
  format: "ip-reports-v1",
  language: "fa",
  preferences: { profile: "standard", timeout: 1200, network: "" },
  rules: context.rules,
  catalog: [],
  cases: [
    {
      id: "A",
      target: "example.org",
      expected: "",
      provider: "",
      notes: "",
      links: ["1"],
      evidence: [],
    },
  ],
  reports: [
    { id: "1", name: "First", created: 1, rows: [{ Target: "example.org" }] },
  ],
};
assert.equal(validBackup(backup), true);
for (const change of [
  { format: "unknown" },
  { preferences: { ...backup.preferences, profile: "unknown" } },
  { rules: ["# comment\n8.8.8.8"] },
  { rules: ["1.2.3.4/99"] },
  { cases: [...backup.cases, ...backup.cases] },
  { reports: [{ ...backup.reports[0], paused: true }] },
]) {
  assert.equal(validBackup({ ...backup, ...change }), false);
}
console.log("Local rules and backup validation passed.");
