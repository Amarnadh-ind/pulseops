const dotenv = require('dotenv');

// Loads server/.env if present (run commands from the server folder).
dotenv.config();

const config = {
  PORT: Number(process.env.PORT || 5000),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/pulseops',
  NODE_ENV: process.env.NODE_ENV || 'development',
  // Dev-only switch: lets a service point at localhost/private addresses for local demos.
  ALLOW_PRIVATE_TARGETS: process.env.ALLOW_PRIVATE_TARGETS === 'true',
};

// In production the database URL must be provided explicitly.
if (config.NODE_ENV === 'production' && !process.env.MONGODB_URI) {
  throw new Error('Missing required env var: MONGODB_URI');
}

module.exports = { config };
