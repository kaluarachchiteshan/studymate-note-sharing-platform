import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

const skip = () => env.isTest;

/** Broad limit for all API traffic from one client. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip,
  message: { error: "Too many requests. Please slow down and try again shortly." },
});

/** Strict limit for credential endpoints to slow down password guessing. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip,
  message: { error: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip,
  message: { error: "Upload limit reached. Please try again later." },
});
