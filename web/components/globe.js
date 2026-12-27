const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const spin = document.querySelector("#spin");
const radians = Math.PI / 180;
let longitude = 44,
  latitude = 26,
  markers = [],
  dragStart;
let rotating = !matchMedia("(prefers-reduced-motion: reduce)").matches;
function preparePoint([lon, lat]) {
  return {
    lon: lon * radians,
    y: Math.sin(lat * radians),
    width: Math.cos(lat * radians),
  };
}
const land = earth.dots.map(preparePoint);
function drawGlobe() {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return;
  const radius = Math.min(width * 0.52, height * 0.64);
  const x = width / 2,
    y = height * 0.24 + radius;
  const ratio = Math.min(devicePixelRatio, 2);
  if (
    canvas.width !== Math.round(width * ratio) ||
    canvas.height !== Math.round(height * ratio)
  ) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const gradient = context.createRadialGradient(
    x - radius * 0.22,
    y - radius * 0.36,
    0,
    x,
    y,
    radius,
  );
  gradient.addColorStop(0, "#3975df");
  gradient.addColorStop(0.74, "#193d93");
  gradient.addColorStop(0.98, "#113586");
  gradient.addColorStop(1, "#68ffff");
  context.fillStyle = gradient;
  context.shadowBlur = 35;
  context.shadowColor = "#48caff99";
  context.beginPath();
  context.arc(x, y, radius, 0, 7);
  context.fill();
  context.shadowBlur = 0;
  const tilt = latitude * radians;
  function plot(point, highlight) {
    const angle = point.lon - longitude * radians;
    const depth = point.width * Math.cos(angle);
    const visible = depth * Math.cos(tilt) + point.y * Math.sin(tilt);
    if (visible <= 0) return;
    const px = x + radius * point.width * Math.sin(angle);
    const py = y - radius * (point.y * Math.cos(tilt) - depth * Math.sin(tilt));
    if (highlight) {
      const glow = context.createRadialGradient(px, py, 1, px, py, 15);
      glow.addColorStop(0, "#ff5900");
      glow.addColorStop(1, "#ff550000");
      context.fillStyle = glow;
      context.fillRect(px - 15, py - 15, 30, 30);
      context.fillStyle = "#ff6010";
      context.beginPath();
      context.arc(px, py, 3.5, 0, 7);
      context.fill();
    } else {
      const size = radius * 0.0055 * Math.sqrt(visible);
      context.moveTo(px + size, py);
      context.arc(px, py, size, 0, 7);
    }
  }
  context.fillStyle = "#75f9ff";
  context.beginPath();
  for (const point of land) plot(point, false);
  context.fill();
  for (const marker of markers) plot(marker, true);
}
function updateSpin() {
  spin.textContent = rotating ? "Ⅱ" : "▶";
  spin.title = rotating ? words.pause : words.play;
  spin.setAttribute("aria-label", spin.title);
}
spin.onclick = () => {
  rotating = !rotating;
  updateSpin();
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  dragStart = { x: e.clientX, y: e.clientY, longitude, latitude };
  rotating = false;
  updateSpin();
};
canvas.onlostpointercapture = () => (dragStart = null);
canvas.onpointermove = (e) => {
  if (!dragStart) return;
  longitude = dragStart.longitude - (e.clientX - dragStart.x) * 0.35;
  latitude = Math.max(
    -90,
    Math.min(90, dragStart.latitude + (e.clientY - dragStart.y) * 0.35),
  );
  drawGlobe();
};
canvas.onkeydown = (e) => {
  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  rotating = false;
  updateSpin();
  longitude += { ArrowLeft: -10, ArrowRight: 10 }[e.key] || 0;
  latitude = Math.max(
    -90,
    Math.min(90, latitude + ({ ArrowUp: 10, ArrowDown: -10 }[e.key] || 0)),
  );
  drawGlobe();
};
new ResizeObserver(drawGlobe).observe(canvas);
let previous = 0;
function animate(time) {
  if (time - previous >= 40) {
    if (rotating && canvas.getBoundingClientRect().bottom > 0) {
      longitude += Math.min(100, time - previous) * 0.004;
      drawGlobe();
    }
    previous = time;
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
