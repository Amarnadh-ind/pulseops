const AppError = require('../utils/AppError');

// Validates req[source] with a Zod schema and replaces it with the cleaned result.
function validateSchema(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Invalid request data', 400, details));
    }
    req[source] = result.data; // Express 4: req.query is writable
    return next();
  };
}

module.exports = { validateSchema };
