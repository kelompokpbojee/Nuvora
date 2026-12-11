// Lightweight load smoke test against a running dev/production server.
// Measures latency of public health endpoint; no financial data is sent.
const base = process.env.NUVORA_BASE_URL || "http://localhost:3000";
const total = Number(process.env.NUVORA_LOAD_TOTAL || 100);
const concurrency = Number(process.env.NUVORA_LOAD_CONCURRENCY || 10);

const latencies = [];
const failures = [];
let index = 0;

async function worker() {
  while (index < total) {
    const current = index++;
    const start = performance.now();
    try {
      const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(10_000) });
      await res.arrayBuffer();
      if (!res.ok) failures.push(`${current}: HTTP ${res.status}`);
      latencies.push(performance.now() - start);
    } catch (error) {
      failures.push(`${current}: ${error instanceof Error ? error.message : "error"}`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));

latencies.sort((a, b) => a - b);
const pct = (p) => latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length))] : 0;
console.log(`Requests: ${total}, concurrency: ${concurrency}`);
console.log(`p50: ${pct(50).toFixed(1)} ms | p95: ${pct(95).toFixed(1)} ms | max: ${(latencies.at(-1) ?? 0).toFixed(1)} ms`);
console.log(`Failures: ${failures.length}`);
if (failures.length) {
  console.log(failures.slice(0, 5).join("\n"));
  process.exit(1);
}
if (pct(95) > 5000) {
  console.error("p95 melebihi 5000 ms pada lingkungan pengujian ini.");
  process.exit(1);
}
console.log("Uji beban ringan LULUS.");
