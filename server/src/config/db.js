const mongoose = require('mongoose');
const { config } = require('./env');

async function connectDB(uri = config.MONGODB_URI) {
  // Fail after 5s with a clear error instead of hanging for 30s on a bad connection string.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
