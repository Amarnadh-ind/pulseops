const { z } = require('zod');
const { validateRegistrationUrl } = require('../utils/ssrf');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid service ID');

// Zod strips unknown keys, so only these fields ever reach the database.
const registerServiceSchema = z.object({
  name: z.string().trim().min(1).max(60),
  url: z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      for (const message of validateRegistrationUrl(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    }),
  intervalSeconds: z.number().int().min(30).max(3600).optional(),
});

const serviceIdParams = z.object({ id: objectId });

const checksQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

module.exports = { registerServiceSchema, serviceIdParams, checksQuery };
