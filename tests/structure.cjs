// Run from the repository root with Node.js. No network or packages required.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const vm = require("node:vm");

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function verifyLink(from, relative) {
  const target = path.resolve(path.dirname(from), relative);
  assert.ok(fs.existsSync(target), from + " references missing " + relative);
  let parent = process.cwd();
  for (const segment of path.relative(parent, target).split(path.sep)) {
    assert.ok(
      fs.readdirSync(parent).includes(segment),
      "Check path case for " + relative,
    );
    parent = path.join(parent, segment);
  }
}

const html = read("index.html");
for (const [, attribute, ref] of html.matchAll(/(src|href)="([^"]+)"/g)) {
  if (attribute === "href" && ref.startsWith("https://")) continue;
  if (ref.startsWith("#")) {
    assert.ok(html.includes('id="' + ref.slice(1) + '"'), ref);
  } else {
    const file = ref.split("?")[0];
    verifyLink("index.html", file);
    if (file.endsWith(".js")) new vm.Script(read(file), { filename: file });
  }
}
const theme = "web/styles/theme.css";
for (const [, font] of read(theme).matchAll(/url\(([^)]+)\)/g))
  verifyLink(theme, font);

for (const file of [
  "README.md",
  "README.fa.md",
  ...fs
    .readdirSync("docs")
    .filter((name) => name.endsWith(".md"))
    .map((name) => "docs/" + name),
]) {
  for (const [, ref] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
    if (!ref.startsWith("https:")) verifyLink(file, ref);
  }
}

function labels(language) {
  return vm.runInNewContext(
    read("web/locales/" + language + ".js") + "\n" + language + "Labels",
  );
}
const en = labels("en");
const fa = labels("fa");
assert.deepEqual(Object.keys(en).sort(), Object.keys(fa).sort());
for (const key of Object.keys(en)) {
  if (Array.isArray(en[key])) assert.equal(en[key].length, fa[key].length, key);
}
for (const [, key] of html.matchAll(/data-text="([^"]+)"/g)) {
  assert.ok(en[key] && fa[key], "Missing label " + key);
}
console.log("Links, script syntax, navigation, fonts and locale keys passed.");
