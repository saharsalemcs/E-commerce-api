import { rateLimit } from "express-rate-limit";
import config from "../../config/index.js";
import AppError from "../errors/AppError.js";

// Counts per client IP by default. `overrides` changes that or any other option.
export const authRateLimiter = (limit, overrides = {}) =>
  rateLimit({
    windowMs: config.authRateLimit.windowMinutes * 60 * 1000,
    limit,
    // Send the standard `RateLimit` headers instead of the old `X-RateLimit-*`.
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError("Too many requests. Please try again later.", 429)),
    ...overrides,
  });
