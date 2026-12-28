import { randomBytes } from "node:crypto";
import { Router, type Response } from "express";
import { env } from "../config/env.js";
import { conflict, unauthorized } from "../lib/httpError.js";
import { parseOrThrow } from "../lib/validation.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { hashSessionToken, optionalAuth, readSessionToken, SESSION_COOKIE, type AuthUser } from "./authMiddleware.js";
import { loginSchema, registerSchema } from "./authValidation.js";
import { hashPassword, verifyPasswordOrDummy } from "./password.js";
import { Session } from "./sessionModel.js";
import { User } from "./userModel.js";

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export const authRoutes = Router();

function publicUser(user: { _id: { toString(): string }; name: string; email: string }): AuthUser {
  return { id: user._id.toString(), name: user.name, email: user.email };
}

function setSessionCookie(response: Response, token: string) {
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: SESSION_DURATION_MS,
  });
}

async function createSession(userId: unknown) {
  const token = randomBytes(32).toString("hex");
  await Session.create({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DURATION_MS),
  });
  return token;
}

// Returns the signed-in user, or null for visitors (200 either way, so the
// client can check its session without logging an error).
authRoutes.get("/me", optionalAuth, (request, response) => {
  response.json({ data: request.authUser ?? null });
});

authRoutes.post("/register", authLimiter, async (request, response) => {
  const input = parseOrThrow(registerSchema, request.body, "Enter a valid name, email, and password with at least 8 characters.");

  try {
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
    });
    setSessionCookie(response, await createSession(user._id));
    response.status(201).json({ data: publicUser(user) });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw conflict("An account with this email already exists.");
    }
    throw error;
  }
});

authRoutes.post("/login", authLimiter, async (request, response) => {
  const input = parseOrThrow(loginSchema, request.body, "Enter a valid email and password.");

  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!(await verifyPasswordOrDummy(input.password, user?.passwordHash)) || !user) {
    throw unauthorized("Email or password is incorrect.");
  }

  setSessionCookie(response, await createSession(user._id));
  response.json({ data: publicUser(user) });
});

authRoutes.post("/logout", async (request, response) => {
  const token = readSessionToken(request);
  if (token) await Session.deleteOne({ tokenHash: hashSessionToken(token) });
  response.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: "lax", secure: env.cookieSecure, path: "/" });
  response.status(204).end();
});
