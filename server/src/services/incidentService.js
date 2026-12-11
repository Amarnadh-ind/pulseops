const Check = require('../models/Check');
const Incident = require('../models/Incident');
const { config } = require('../config/env');

function buildReason(result) {
  return result.error || (result.statusCode ? `HTTP ${result.statusCode}` : 'Check failed');
}

// Runs the incident state machine (ARCHITECTURE section 7) after every check:
// - every check is saved as a Check document and updates the service's last-checked fields
// - FAILURE_THRESHOLD failures in a row open ONE incident and mark the service down
// - a pass resets the counter, marks the service up, and resolves any open incident
async function processCheckResult(service, result) {
  const now = new Date();

  await Check.create({
    serviceId: service._id,
    ok: result.ok,
    statusCode: result.statusCode,
    responseTimeMs: result.responseTimeMs,
    error: result.error,
    checkedAt: now,
  });

  service.lastCheckedAt = now;
  service.lastResponseTimeMs = result.responseTimeMs;

  if (!result.ok) {
    service.consecutiveFailures += 1;

    if (service.consecutiveFailures >= config.FAILURE_THRESHOLD) {
      const openIncident = await Incident.findOne({ serviceId: service._id, status: 'open' });
      if (!openIncident) {
        try {
          await Incident.create({
            serviceId: service._id,
            status: 'open',
            startedAt: now,
            reason: buildReason(result),
          });
        } catch (err) {
          // Code 11000 = another tick/process already opened the one allowed open incident.
          // The partial unique index caught the race; that is success, not a failure.
          if (err.code !== 11000) throw err;
        }
      }
      service.status = 'down';
    }
  } else {
    service.consecutiveFailures = 0;
    service.status = 'up';

    const openIncident = await Incident.findOne({ serviceId: service._id, status: 'open' });
    if (openIncident) {
      openIncident.status = 'resolved';
      openIncident.resolvedAt = now;
      openIncident.durationMs = now - openIncident.startedAt;
      await openIncident.save();
    }
  }

  await service.save();
  return service;
}

module.exports = { processCheckResult };
