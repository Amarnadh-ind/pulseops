const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../../src/config/db');
const Service = require('../../src/models/Service');
const Check = require('../../src/models/Check');
const Incident = require('../../src/models/Incident');

let mongoServer = null;

// Starts a throwaway in-memory MongoDB, connects Mongoose to it with an
// explicit URI (never the configured MONGODB_URI), and waits for the unique
// indexes — exactly as src/server.js does — so duplicate-URL 409s and the
// one-open-incident rule behave the same as in production.
async function startTestDb() {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await Promise.all([Service.init(), Incident.init()]);
}

async function stopTestDb() {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

// Empties every collection so each test starts from a clean database.
async function clearDb() {
  await Promise.all([Service.deleteMany({}), Check.deleteMany({}), Incident.deleteMany({})]);
}

module.exports = { startTestDb, stopTestDb, clearDb, mongoose };
