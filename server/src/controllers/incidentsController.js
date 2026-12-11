const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');

// One response shape everywhere (id instead of _id).
function toDto(incident) {
  return {
    id: incident._id,
    serviceId: incident.serviceId,
    status: incident.status,
    startedAt: incident.startedAt,
    resolvedAt: incident.resolvedAt,
    durationMs: incident.durationMs,
    reason: incident.reason,
  };
}

const listIncidents = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const incidents = await Incident.find(filter).sort({ startedAt: -1 });
  res.json(incidents.map(toDto));
});

module.exports = { listIncidents };
