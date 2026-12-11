const Service = require('../models/Service');
const Check = require('../models/Check');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// One response shape everywhere (id instead of _id).
function toDto(service, uptime24h = null) {
  return {
    id: service._id,
    name: service.name,
    url: service.url,
    intervalSeconds: service.intervalSeconds,
    status: service.status,
    lastCheckedAt: service.lastCheckedAt,
    lastResponseTimeMs: service.lastResponseTimeMs,
    uptime24h,
    createdAt: service.createdAt,
  };
}

// Uptime over the last 24h = passed checks / total checks, rounded to 1 decimal.
// One aggregation for all the given services; services with no checks in 24h map to null.
async function uptime24hByServiceId(serviceIds) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await Check.aggregate([
    { $match: { serviceId: { $in: serviceIds }, checkedAt: { $gte: since } } },
    {
      $group: {
        _id: '$serviceId',
        total: { $sum: 1 },
        passed: { $sum: { $cond: [{ $eq: ['$ok', true] }, 1, 0] } },
      },
    },
  ]);

  const byId = new Map();
  for (const row of rows) {
    byId.set(String(row._id), Math.round((row.passed / row.total) * 1000) / 10);
  }
  return byId;
}

async function findServiceOr404(id) {
  const service = await Service.findById(id);
  if (!service) throw new AppError('Service not found', 404);
  return service;
}

const createService = asyncHandler(async (req, res) => {
  const service = await Service.create(req.body);
  res.status(201).json(toDto(service));
});

const listServices = asyncHandler(async (req, res) => {
  const services = await Service.find().sort({ createdAt: -1 });
  const uptimes = await uptime24hByServiceId(services.map((service) => service._id));
  res.json(services.map((service) => toDto(service, uptimes.get(String(service._id)) ?? null)));
});

const getService = asyncHandler(async (req, res) => {
  const service = await findServiceOr404(req.params.id);
  const uptimes = await uptime24hByServiceId([service._id]);
  res.json(toDto(service, uptimes.get(String(service._id)) ?? null));
});

const deleteService = asyncHandler(async (req, res) => {
  const service = await findServiceOr404(req.params.id);
  // MongoDB does not cascade, so remove the service's checks and incidents ourselves.
  await Promise.all([
    Check.deleteMany({ serviceId: service._id }),
    Incident.deleteMany({ serviceId: service._id }),
  ]);
  await service.deleteOne();
  res.status(204).send();
});

const listChecks = asyncHandler(async (req, res) => {
  const service = await findServiceOr404(req.params.id);
  const checks = await Check.find({ serviceId: service._id })
    .sort({ checkedAt: -1 })
    .limit(req.query.limit);
  res.json(
    checks.map((check) => ({
      id: check._id,
      serviceId: check.serviceId,
      ok: check.ok,
      statusCode: check.statusCode,
      responseTimeMs: check.responseTimeMs,
      error: check.error,
      checkedAt: check.checkedAt,
    })),
  );
});

module.exports = { createService, listServices, getService, deleteService, listChecks };
