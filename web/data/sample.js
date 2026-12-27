const sampleCountries = [
  "Germany",
  "France",
  "India",
  "Turkey",
  "Iran",
  "Singapore",
  "Canada",
  "Germany",
  "Japan",
  "United Kingdom",
  "India",
  "Netherlands",
];
const sample = [34, 48, 92, 56, 28, 119, 135, 42, 158, 69, 87, 51].map(
  (latency, index) => ({
    Target: "192.0.2." + (index + 1),
    Country: sampleCountries[index],
    Provider: "Demo " + ((index % 3) + 1),
    Median_ms: latency,
    Jitter_ms: [3, 7, 12, 5, 2, 14][index % 6],
    Loss_pct: [0, 0, 2, 0, 0, 1][index % 6],
    Score: [96, 92, 76, 89, 98, 79, 73, 93, 65, 84, 81, 91][index],
  }),
);
