const express = require('express');
const { validateSchema } = require('../middleware/validate');
const { incidentsQuery } = require('../validators/incidentSchema');
const { listIncidents } = require('../controllers/incidentsController');

const router = express.Router();

router.get('/', validateSchema(incidentsQuery, 'query'), listIncidents);

module.exports = router;
