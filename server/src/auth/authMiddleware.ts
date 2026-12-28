import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../lib/httpError.js";
import { Session } from "./sessionModel.js";
import { User } from "./userModel.js";

export const SESSION_COOKIE = "studymate_session";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export function readSessionToken(request: Request) {
  const cookieHeader = request.get("cookie") || "";
  const sessionCookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = sessionCookie?.slice(SESSION_COOKIE.length + 1);
  return token && /^[0-9a-f]{64}$/.test(token) ? token : "";
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function resolveUser(request: Request): Promise<AuthUser | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  const session = await Session.findOne({
    tokenHash: hashSessionToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;

  const user = await User.findById(session.userId).select("name email").lean();
  if (!user) return null;

  return { id: user._id.toString(), name: user.name, email: user.email };
}

/** Rejects the request with 401 unless it carries a valid session cookie. */
export async function requireAuth(request: Request, _response: Response, next: NextFunction) {
  const user = await resolveUser(request);
  if (!user) {
    throw unauthorized(readSessionToken(request) ? "Your session has expired. Please sign in again." : undefined);
  }
  request.authUser = user;
  next();
}

/** Attaches the signed-in user when present, without requiring one. */
export async function optionalAuth(request: Request, _response: Response, next: NextFunction) {
  request.authUser = (await resolveUser(request)) ?? undefined;
  next();
}

/** Returns the authenticated user. Only call after requireAuth. */
export function currentUser(request: Request): AuthUser {
  if (!request.authUser) throw unauthorized();
  return request.authUser;
}
