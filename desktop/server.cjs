// Windows loopback host for the shared dashboard. No npm dependencies.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const dns = require("node:dns").promises;
const { randomUUID } = require("node:crypto");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { canonicalTarget, publicIPv4 } = require("../web/services/targets.js");

const root = path.resolve(__dirname, "..");
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const assets = new Set(
  [...index.matchAll(/(?:src|href)="(web\/[^"]+)"/g)].map(
    (match) => "/" + match[1],
  ),
);
assets.add("/web/assets/fonts/manrope.woff2");
assets.add("/web/assets/fonts/vazirmatn.woff2");

async function ping(address, timeout) {
  const executable = path.join(
    process.env.SystemRoot,
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  const { stdout } = await promisify(execFile)(
    executable,
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop'; $p=New-Object System.Net.NetworkInformation.Ping; try { $r=$p.Send([ipaddress]$env:IP_REPORTS_ADDRESS,[int]$env:IP_REPORTS_TIMEOUT); if ($r.Status -eq 'Success') { $r.RoundtripTime } elseif ($r.Status -eq 'TimedOut') { 'timeout' } else { throw $r.Status } } finally { $p.Dispose() }",
    ],
    {
      windowsHide: true,
      timeout: timeout + 5000,
      env: {
        ...process.env,
        IP_REPORTS_ADDRESS: address,
        IP_REPORTS_TIMEOUT: String(timeout),
      },
    },
  );
  const value = stdout.trim();
  if (value === "timeout") return null;
  if (!/^\d+$/.test(value)) throw Error("Invalid ping result");
  return Number(value);
}

function createServer(measure = ping, lookup = dns.lookup) {
  const token = randomUUID();
  let busy = false;
  const server = http.createServer(async (req, res) => {
    const host = "127.0.0.1:" + server.address().port;
    function finish(status, body = "", type = "text/plain") {
      res.writeHead(status, {
        "Content-Type": type,
        "Cache-Control": "no-store",
        "X-Frame-Options": "DENY",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      });
      res.end(body);
    }
    if (req.headers.host !== host) return finish(403);
    if (req.method === "GET") {
      if (req.url === "/" || req.url === "/index.html")
        return finish(
          200,
          index.replace(
            "<head>",
            '<head><meta name="local-session" content="' + token + '">',
          ),
          "text/html; charset=utf-8",
        );
      if (!assets.has(req.url)) return finish(404);
      return fs.readFile(path.join(root, req.url), (error, bytes) =>
        error ? finish(404) : finish(200, bytes, types[path.extname(req.url)]),
      );
    }
    if (
      req.method !== "POST" ||
      req.url !== "/sample" ||
      req.headers.origin !== "http://" + host ||
      req.headers["x-session"] !== token
    )
      return finish(403);
    if (busy) return finish(409);
    busy = true;
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1024) return finish(413);
      }
      const { target, timeout, authorized, direct } = JSON.parse(body);
      if (
        authorized !== true ||
        direct !== true ||
        typeof target !== "string" ||
        canonicalTarget(target) !== target ||
        !Number.isInteger(timeout) ||
        timeout < 300 ||
        timeout > 5000
      )
        return finish(400);
      const address = publicIPv4(target)
        ? target
        : (await lookup(target, { family: 4 })).address;
      if (!publicIPv4(address)) return finish(400);
      if (res.destroyed) return;
      const ms = await measure(address, timeout);
      finish(200, JSON.stringify({ address, ms }), "application/json");
    } catch {
      finish(422);
    } finally {
      busy = false;
    }
  });
  return server;
}
module.exports = { createServer, ping };
if (require.main === module) {
  const server = createServer();
  server.listen(41783, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + server.address().port;
    console.log("IP Reports   " + url + "   |   Ctrl+C to exit");
    execFile("explorer.exe", [url], { windowsHide: true }, () => {});
  });
}
