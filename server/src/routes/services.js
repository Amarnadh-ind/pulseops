const express = require('express');
const { validateSchema } = require('../middleware/validate');
const {
  registerServiceSchema,
  serviceIdParams,
  checksQuery,
} = require('../validators/serviceSchema');
const {
  createService,
  listServices,
  getService,
  deleteService,
  listChecks,
} = require('../controllers/servicesController');

const router = express.Router();

router.post('/', validateSchema(registerServiceSchema), createService);
router.get('/', listServices);
router.get('/:id', validateSchema(serviceIdParams, 'params'), getService);
router.delete('/:id', validateSchema(serviceIdParams, 'params'), deleteService);
router.get(
  '/:id/checks',
  validateSchema(serviceIdParams, 'params'),
  validateSchema(checksQuery, 'query'),
  listChecks,
);

module.exports = router;
