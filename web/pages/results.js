function translateStatus(status) {
  const key = {
    MEASURED: "measured",
    STOPPED: "stoppedRun",
    SKIPPED: "skipped",
    IN_PROGRESS: "activeRun",
  }[status];
  return words[key] || status;
}
let sortDirection = 1;
function render() {
  updateSort();
  const sortKey = get("sortResults").value;
  get("sortDirection").textContent =
    sortDirection === 1 ? words.ascending : words.descending;
  get("statusFilter").setAttribute("aria-label", words.statusLabel);
  const status = get("statusFilter").value;
  const query = get("search").value.trim().toLowerCase();
  filtered = records.filter((row) => {
    if (status && row.Status !== status) return false;
    if (
      filter &&
      (!numeric(row[fields[3]]) ||
        (filter === 1
          ? Number(row[fields[3]]) !== 0
          : Number(row[fields[3]]) === 0))
    )
      return false;
    return [row.Target, row.IPv4, row.Country, row.Provider]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  if (sortKey)
    filtered.sort((a, b) => compareRows(a, b, sortKey, sortDirection));
  get("noResults").hidden = filtered.length > 0;
  showInsights();
  renderSummaries();
  Array.from(get("filters").children).forEach((button, index) =>
    button.classList.toggle("active", index === filter),
  );
  get("source").textContent =
    (browserTest
      ? words.web
      : records === sample
        ? words.sample
        : words.local) +
    " · " +
    filtered.length +
    " " +
    words.rows;
  get("reset").textContent = words.home;
  get("export").disabled = !filtered.length;
  const countries = new Set(
    filtered
      .map((row) => row.Country?.trim().toLowerCase())
      .filter((name) => Object.hasOwn(earth.centers, name)),
  );
  markers = Array.from(countries, (name) => preparePoint(earth.centers[name]));
  get("countries").textContent = browserTest
    ? words.unknown
    : markers.length + " " + words.mapped;
  drawGlobe();
  get("metrics").replaceChildren(
    ...fields.map((key, i) => {
      if (
        key === "Score" &&
        !filtered.some((row) => numeric(row.Score)) &&
        filtered.some((row) => numeric(row.Ping_sent))
      )
        return replyRateCard(filtered);
      const numbers = filtered
        .map((row) => row[key])
        .filter(numeric)
        .map(Number);
      const card = element("article", words.metrics[i]);
      card.className = "metric";
      const line = element("div", "");
      line.className = "row";
      const average = numbers.length
        ? format(numbers.reduce((a, b) => a + b) / numbers.length) + units[i]
        : "—";
      const value = element("b", average);
      value.dir = "ltr";
      line.append(value);
      const recent = numbers.slice(0, 12);
      const highest = Math.max(1, ...recent);
      const points = recent.map((n, j) => [
        (j * 94) / Math.max(1, recent.length - 1) + 3,
        35 - (30 * n) / highest,
      ]);
      if (points.length > 1) {
        const graphic = element("div", "");
        graphic.innerHTML =
          '<svg viewBox="0 0 100 40" aria-hidden="true">' +
          (i % 2
            ? '<polyline points="' +
              points.join(" ") +
              '" fill="none" stroke="currentColor" stroke-width="2.5"/>'
            : points
                .map(
                  ([x, y]) =>
                    '<rect x="' +
                    (x - 2) +
                    '" y="' +
                    y +
                    '" width="5" height="' +
                    (38 - y) +
                    '" rx="2" fill="currentColor"/>',
                )
                .join("")) +
          "</svg>";
        line.append(graphic.firstChild);
      }
      card.append(
        line,
        element(
          "small",
          words.mean + " · " + numbers.length + " " + words.rows,
        ),
      );
      return card;
    }),
  );
  drawChart();
  const heading = element("tr", "");
  const withRounds = records.some(
    (row) => row.Round !== undefined || row.Status !== undefined || row.IPv4,
  );
  const withCoverage =
    !browserTest && records.some((row) => numeric(row.Coverage_pct));
  const headings = headers();
  if (withRounds)
    headings.push(
      words.roundCount,
      words.sent,
      words.received,
      words.statusLabel,
      "IPv4",
    );
  if (withCoverage) headings.push(words.coverage);
  const showRules = !browserTest && ruleIndex.size > 0;
  if (showRules) headings.push(words.localRules);
  headings.splice(1, 0, words.details);
  heading.append(...headings.map((name) => element("th", name)));
  document.querySelector("#records thead").replaceChildren(heading);
  const body = document.querySelector("#records tbody");
  body.replaceChildren();
  filtered.forEach((row, index) => {
    const tr = body.insertRow();
    const cells = values(row, index);
    if (withRounds) {
      cells[1] = row.Target || row.IPv4;
      cells.push(
        row.Round,
        row.Ping_sent,
        row.Ping_received,
        translateStatus(row.Status),
        row.IPv4,
      );
    }
    if (withCoverage)
      cells.push(
        numeric(row.Coverage_pct)
          ? format(Number(row.Coverage_pct)) + "%"
          : "—",
      );
    if (showRules) {
      const match = matchesLocalRule(row.IPv4 || row.Target);
      cells.push(
        match === null ? "—" : match ? words.ruleMatch : words.noRuleMatch,
      );
    }
    cells.forEach((value, i) => {
      if (i === 1) {
        const button = element("button", words.details);
        button.setAttribute(
          "aria-label",
          words.details + " " + (row.Target || row.IPv4),
        );
        button.onclick = () => openRecord(row);
        tr.insertCell().append(button);
      }
      const cell = tr.insertCell();
      cell.textContent = value === "" ? "—" : (value ?? "—");
      cell.dir = i === 1 ? "ltr" : "auto";
    });
  });
}
function drawChart() {
  const bars = get("bars");
  bars.replaceChildren();
  const index = Number(get("measure").value),
    key = fields[index];
  const items = filtered
    .map((row, i) => ({ row, number: i + 1 }))
    .filter((item) => numeric(item.row[key]))
    .slice(-12);
  get("caption").textContent = items.length ? words.caption : words.empty;
  if (!items.length) return;
  const maximum = Math.max(...items.map((item) => Number(item.row[key])));
  const step =
    index === 0 && !browserTest
      ? 25
      : Math.max(0.01, Math.ceil(maximum * 25) / 100);
  for (let i = 0; i <= 4; i++) {
    const grid = element("div", "");
    grid.className = "grid";
    grid.style.bottom = i * 25 + "%";
    grid.append(element("span", format(step * i)));
    bars.append(grid);
  }
  for (const { row, number } of items) {
    const bar = element("div", "");
    bar.className = "bar";
    bar.tabIndex = 0;
    bar.style.height = Math.max(0.8, (Number(row[key]) * 25) / step) + "%";
    const tooltip =
      (row.Target || row.IPv4) +
      " · " +
      format(Number(row[key])) +
      units[index];
    bar.setAttribute("aria-label", tooltip);
    bar.append(element("label", "#" + number), element("output", tooltip));
    bars.append(bar);
  }
}
function showReport(rows, web = false, context = {}) {
  reportContext = context;
  get("snapshotNote").hidden = true;
  get("saveSnapshot").hidden = rows === sample || Boolean(context.id);
  browserTest = web;
  fields = web ? browserFields : reportFields;
  units[0] = web ? " ms" : " / 100";
  get("start").hidden = true;
  get("overview").hidden = false;
  nav.hidden = false;
  get("network").prepend(globe);
  get("measure").value = "1";

  summaryMode = "providers";
  records = rows;
  filter = 0;
  get("search").value = "";
  get("sortResults").value = "";
  get("statusFilter").value = "";
  sortDirection = 1;
  setLanguage();
  window.scrollTo(0, 0);
}
