const destinations = {
  Cloudflare: "https://speed.cloudflare.com/__down?bytes=0",
  Google: "https://www.google.com/generate_204",
  GitHub: "https://github.githubassets.com/favicons/favicon.svg",
};
async function measureDestination(name) {
  const times = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const start = performance.now();
    try {
      await fetch(destinations[name], {
        mode: "no-cors",
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(5000),
      });
      times.push(performance.now() - start);
    } catch {
      // A blocked or timed-out request has no measurable response time.
    }
  }
  times.sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const median =
    times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
  return {
    Target: new URL(destinations[name]).hostname,
    Provider: name,
    Min_ms: times[0],
    Median_ms: median,
    Max_ms: times.at(-1),
    Failure_pct: (4 - times.length) * 25,
  };
}
