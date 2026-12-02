/**
 * Dependency-free load generator — FAULT_TOLERANCE_PLAN.md §8.
 *
 * Measures p50/p95/p99 latency and error rate for a set of endpoints under a
 * fixed concurrency. This is NOT a production capacity claim: run it against
 * a staging or local server; results are only comparable per environment.
 *
 * Usage:
 *   node scripts/load-test.mjs <baseUrl> [concurrency] [durationSec]
 *   node scripts/load-test.mjs http://localhost:9002 10 30
 */

const [, , baseUrl = 'http://localhost:9002', concurrencyArg = '10', durationArg = '30'] =
  process.argv;

const CONCURRENCY = Math.max(1, Number(concurrencyArg) || 10);
const DURATION_SEC = Math.max(1, Number(durationArg) || 30);

/** Public, read-only endpoints: no auth, no writes, safe to hammer lightly. */
const TARGETS = [
  { path: '/', weight: 3, label: 'homepage' },
  { path: '/jobs', weight: 4, label: 'jobs feed' },
  { path: '/api/featured-companies', weight: 2, label: 'featured companies' },
  { path: '/api/health/db', weight: 1, label: 'db health' },
];

const WEIGHT_TOTAL = TARGETS.reduce((sum, t) => sum + t.weight, 0);

function pickTarget() {
  let roll = Math.random() * WEIGHT_TOTAL;
  for (const target of TARGETS) {
    roll -= target.weight;
    if (roll <= 0) return target;
  }
  return TARGETS[0];
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

const results = { ok: 0, error: 0, latencies: [], byLabel: new Map() };
const deadline = Date.now() + DURATION_SEC * 1_000;

async function worker(id) {
  while (Date.now() < deadline) {
    const target = pickTarget();
    const started = Date.now();
    let status = 0;
    try {
      const response = await fetch(`${baseUrl}${target.path}`, {
        signal: AbortSignal.timeout(15_000),
        headers: { 'user-agent': `chapel-hill-loadtest/${id}` },
      });
      status = response.status;
      // Drain the body so the socket is reused/closed cleanly.
      await response.arrayBuffer();
    } catch {
      status = 0;
    }
    const latency = Date.now() - started;
    results.latencies.push(latency);
    const bucket = results.byLabel.get(target.label) ?? { ok: 0, error: 0 };
    if (status >= 200 && status < 500) {
      // 429 counts as "system responded" (limiter working), not an outage.
      results.ok++;
      bucket.ok++;
    } else {
      results.error++;
      bucket.error++;
    }
    results.byLabel.set(target.label, bucket);
  }
}

console.log(
  `Load test: ${baseUrl} — concurrency=${CONCURRENCY}, duration=${DURATION_SEC}s, ` +
    `endpoints: ${TARGETS.map((t) => t.path).join(', ')}`,
);

await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1)));

const sorted = [...results.latencies].sort((a, b) => a - b);
const total = results.ok + results.error;
const errorRate = total ? ((results.error / total) * 100).toFixed(2) : '0.00';

console.log('\nResult');
console.log(`  requests      : ${total}`);
console.log(`  ok (2xx-4xx)  : ${results.ok}`);
console.log(`  errors (5xx/0): ${results.error}`);
console.log(`  error rate    : ${errorRate}%`);
console.log(`  latency p50   : ${percentile(sorted, 50)} ms`);
console.log(`  latency p95   : ${percentile(sorted, 95)} ms`);
console.log(`  latency p99   : ${percentile(sorted, 99)} ms`);
console.log('\nPer endpoint');
for (const [label, bucket] of results.byLabel) {
  const bTotal = bucket.ok + bucket.error;
  console.log(`  ${label.padEnd(22)} ${String(bTotal).padStart(6)} req, ${bucket.error} errors`);
}

if (results.error / total > 0.01) {
  console.error('\nFAIL: error rate above the 1% budget (FAULT_TOLERANCE_PLAN.md §8)');
  process.exit(1);
}
console.log('\nPASS: error rate within the 1% budget');
