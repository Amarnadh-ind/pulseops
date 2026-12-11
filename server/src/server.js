const { config } = require('./config/env');
const { connectDB } = require('./config/db');
const Service = require('./models/Service');
const Incident = require('./models/Incident');
const { startScheduler } = require('./services/scheduler');
const app = require('./app');

async function start() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
    // Make sure the unique indexes exist before accepting requests.
    await Promise.all([Service.init(), Incident.init()]);
    // The scheduler queries the database, so it starts only once connected (never from app.js).
    startScheduler();
    app.listen(config.PORT, () => console.log(`Server running on port ${config.PORT}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
