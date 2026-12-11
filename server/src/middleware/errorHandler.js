const AppError = require('../utils/AppError');

function send(res, status, message, details = []) {
  return res.status(status).json({ error: { message, details } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Errors we raised on purpose (404, 400 with details, ...)
  if (err instanceof AppError) {
    return send(res, err.statusCode, err.message, err.details);
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return send(res, 400, 'Malformed JSON body');
  }

  // Mongo unique index violation (duplicate URL)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return send(res, 409, field === 'url' ? 'URL already registered' : 'Duplicate value');
  }

  // Invalid ObjectId that slipped past validation
  if (err.name === 'CastError') {
    return send(res, 400, 'Invalid service ID');
  }

  console.error('Unhandled error:', err);
  return send(res, 500, 'Internal server error');
}

module.exports = errorHandler;
