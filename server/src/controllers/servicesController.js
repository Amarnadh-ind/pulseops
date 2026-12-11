const Service = require('../models/Service');
const Check = require('../models/Check');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// One response shape everywhere (id instead of _id). uptime24h is filled in once checks exist.
function toDto(service) {
  return {
    id: service._id,
    name: service.name,
    url: service.url,
    intervalSeconds: service.intervalSeconds,
    status: service.status,
    lastCheckedAt: service.lastCheckedAt,
    lastResponseTimeMs: service.lastResponseTimeMs,
    uptime24h: null,
    createdAt: service.createdAt,
  };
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
  res.json(services.map(toDto));
});

const getService = asyncHandler(async (req, res) => {
  res.json(toDto(await findServiceOr404(req.params.id)));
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
  res.json(checks);
});

module.exports = { createService, listServices, getService, deleteService, listChecks };
