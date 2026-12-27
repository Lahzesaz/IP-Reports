// Expected samples per destination and per selected TCP port in one round.
const profiles = {
  flash: { ping: 3, tcp: 1 },
  quick: { ping: 5, tcp: 2 },
  standard: { ping: 20, tcp: 3 },
  full: { ping: 100, tcp: 3 },
  stability: { ping: 20, tcp: 3 },
};

function parsePorts(value) {
  const parts = value.split(/[,،;؛]/).map((port) => port.trim());
  if (
    parts.some(
      (port) => !/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535,
    )
  )
    return null;
  const ports = [...new Set(parts.map(Number))];
  return ports.length <= 4 ? ports : null;
}

function buildPlan(input) {
  const profile = profiles[input.profile];
  const checks = input.checks;
  const ports = checks.includes("tcp") ? parsePorts(input.ports) : [];
  const rounds = input.profile === "stability" ? input.rounds : 1;
  const interval = rounds > 1 ? input.interval : 0;
  const external =
    checks.includes("bgp") || checks.includes("rpki") || input.publicIp;
  const errors = [];
  const within = (value, min, max) =>
    Number.isInteger(value) && value >= min && value <= max;
  if (!within(input.count, 1, 250)) errors.push("limit");
  if (rounds > 1 && input.count > 30) errors.push("stabilityLimit");
  if (!checks.length) errors.push("needCheck");
  if (!ports) errors.push("badPorts");
  if (
    !within(input.timeout, 300, 5000) ||
    !within(input.workers, 1, 8) ||
    !within(rounds, 1, 12) ||
    (rounds > 1 && !within(interval, 15, 3600))
  )
    errors.push("badTiming");
  if (!input.authorized || !input.direct) errors.push("needConsent");
  if (external && !input.external) errors.push("needExternal");
  const tasks = within(rounds, 1, 12) ? input.count * rounds : null;
  return {
    errors,
    ports,
    rounds,
    interval,
    external,
    pingTotal:
      tasks === null
        ? null
        : checks.includes("ping")
          ? tasks * profile.ping
          : 0,
    tcpTotal:
      !ports || tasks === null ? null : tasks * ports.length * profile.tcp,
    canScore:
      checks.includes("ping") &&
      profile.ping >= 5 &&
      profile.tcp >= 2 &&
      ports?.includes(443),
  };
}
