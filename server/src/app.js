const express = require('express');
const healthRouter = require('./routes/health');
const servicesRouter = require('./routes/services');
const incidentsRouter = require('./routes/incidents');
const dashboardRouter = require('./routes/dashboard');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

// Builds the Express app only. It does not connect to the database or listen,
// so tests can import it directly. See server.js for startup.
const app = express();

app.use(express.json());
app.use('/health', healthRouter);
app.use('/api/services', servicesRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use(notFound); // unknown route -> 404
app.use(errorHandler); // must be last

module.exports = app;
