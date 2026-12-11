const { z } = require('zod');

// Optional filter: ?status=open or ?status=resolved. Anything else is a 400.
const incidentsQuery = z.object({
  status: z.enum(['open', 'resolved']).optional(),
});

module.exports = { incidentsQuery };
