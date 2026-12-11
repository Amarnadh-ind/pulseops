// Forces safe test settings BEFORE any server module is required.
//
// src/config/env.js snapshots process.env once at require time and then calls
// dotenv.config() for server/.env. dotenv never overwrites variables that
// are already set, so the values below always win: a real server/.env (for
// example ALLOW_PRIVATE_TARGETS=true for the local demo, or a real Atlas
// URI) can never leak into the tests. Test suites connect to an in-memory
// MongoDB with an explicit URI and never use the dummy URI set here.
process.env.NODE_ENV = 'test';
process.env.ALLOW_PRIVATE_TARGETS = 'false';
process.env.FAILURE_THRESHOLD = '2';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/pulseops-test-never-used';
