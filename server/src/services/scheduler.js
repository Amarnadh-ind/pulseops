const Service = require('../models/Service');
const { config } = require('../config/env');
const { checkService } = require('./checker');
const { processCheckResult } = require('./incidentService');

let timer = null;
let isRunning = false;

// A service is due if it has never been checked, or its interval has elapsed since the last check.
function isDue(service, now) {
  if (!service.lastCheckedAt) return true;
  return service.lastCheckedAt.getTime() + service.intervalSeconds * 1000 <= now.getTime();
}

async function runTick() {
  // One tick at a time: if a slow tick is still running, skip this one instead of overlapping.
  if (isRunning) return;
  isRunning = true;

  try {
    const now = new Date();
    // Cheap pre-filter (>= 30s = the minimum interval), then the exact per-service check.
    const candidates = await Service.find({
      $or: [
        { lastCheckedAt: null },
        { lastCheckedAt: { $lte: new Date(now.getTime() - 30 * 1000) } },
      ],
    });

    for (const service of candidates) {
      if (!isDue(service, now)) continue;
      try {
        const result = await checkService(service);
        await processCheckResult(service, result);
      } catch (err) {
        // One bad service (or one DB hiccup) must not stop the other checks or the timer.
        console.error(`Check failed for ${service.url}:`, err.message);
      }
    }
  } catch (err) {
    console.error('Scheduler tick failed:', err.message);
  } finally {
    isRunning = false;
  }
}

function startScheduler() {
  if (timer) return; // already running
  const tickMs = config.CHECK_TICK_SECONDS * 1000;
  timer = setInterval(runTick, tickMs);
  console.log(`Scheduler started (every ${config.CHECK_TICK_SECONDS}s)`);
}

function stopScheduler() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

module.exports = { startScheduler, stopScheduler };
