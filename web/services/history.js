// Store full snapshots only when requested. A failed write must never clear a run.
function historyTransaction(mode, operation, storeName = "reports") {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ip-reports-history", 2);
    request.onupgradeneeded = () => {
      for (const name of ["reports", "cases"]) {
        if (!request.result.objectStoreNames.contains(name))
          request.result.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      let transaction;
      try {
        transaction = db.transaction(storeName, mode);
        const action = operation(
          transaction.objectStore(
            Array.isArray(storeName) ? storeName[0] : storeName,
          ),
          transaction,
        );
        transaction.oncomplete = () => resolve(action.result);
        transaction.onabort = () => reject(transaction.error);
      } catch (error) {
        if (transaction) transaction.abort();
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

const historyStore = {
  list: async () =>
    (await historyTransaction("readonly", (store) => store.getAll())).sort(
      (a, b) => b.created - a.created,
    ),
  add: (entry) => historyTransaction("readwrite", (store) => store.add(entry)),
  remove: (id) => historyTransaction("readwrite", (store) => store.delete(id)),
};

function pairReports(before, after) {
  const groups = new Map();
  for (const [side, report] of [before, after].entries()) {
    for (const row of report.rows) {
      const key = JSON.stringify([
        destinationName(row),
        row.IPv4 || "",
        String(row.Round || ""),
      ]);
      if (!groups.has(key)) groups.set(key, [[], []]);
      groups.get(key)[side].push(row);
    }
  }
  const pairs = [];
  for (const [left, right] of groups.values()) {
    for (let index = 0; index < Math.max(left.length, right.length); index++) {
      pairs.push([left[index] || null, right[index] || null]);
    }
  }
  return pairs;
}

async function compareSnapshots(before, after, pairs) {
  if (!localSession || !before.run || !after.run)
    return { reasons: ["missingContext"], differences: [] };
  const settings = ({
    caseName,
    network,
    stage,
    state,
    profile,
    timeout,
    perRound,
    rounds,
    interval,
    started,
    resumed,
  }) => ({
    caseName,
    network,
    stage,
    state,
    profile,
    timeout,
    perRound,
    rounds,
    interval,
    started,
    resumed,
  });
  const response = await fetch("/compare", {
    method: "POST",
    headers: { "X-Session": localSession, "Content-Type": "application/json" },
    body: JSON.stringify({
      before: settings(before.run),
      after: settings(after.run),
      pairs,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Comparison failed");
  return response.json();
}
