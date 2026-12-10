import { rateLimit } from 'express-rate-limit';

const common = {
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
};

/** Credential endpoints: one shared bucket per client IP. */
export const authLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 60,
});

/** Room/password generation and scene-collection downloads. */
export const apiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 120,
});

/** Static/SPA responses in production. */
export const staticLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 600,
});
