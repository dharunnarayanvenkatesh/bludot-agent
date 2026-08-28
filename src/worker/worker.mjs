const workerName = process.env.WORKER_NAME ?? "event-worker";
const intervalMs = Number(process.env.WORKER_HEARTBEAT_MS ?? 30000);

console.log(`${workerName} started`);
console.log(`DATABASE_URL configured: ${Boolean(process.env.DATABASE_URL)}`);
console.log(`REDIS_URL configured: ${Boolean(process.env.REDIS_URL)}`);

const timer = setInterval(() => {
  console.log(`${workerName} heartbeat: ready for tracking-event and risk jobs`);
}, intervalMs);

function shutdown(signal) {
  console.log(`${workerName} received ${signal}; shutting down`);
  clearInterval(timer);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
