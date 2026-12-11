const Service = require('../models/Service');
const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');

const getSummary = asyncHandler(async (req, res) => {
  const [total, up, down, unknown, openIncidents] = await Promise.all([
    Service.countDocuments(),
    Service.countDocuments({ status: 'up' }),
    Service.countDocuments({ status: 'down' }),
    Service.countDocuments({ status: 'unknown' }),
    Incident.countDocuments({ status: 'open' }),
  ]);
  res.json({ total, up, down, unknown, openIncidents });
});

module.exports = { getSummary };
