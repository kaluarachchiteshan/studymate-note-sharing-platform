import mongoose from "mongoose";
import type { z } from "zod";
import { badRequest } from "./httpError.js";

/** Returns the id when it is a valid MongoDB ObjectId, otherwise throws a 400 error. */
export function assertObjectId(value: unknown, label: string): string {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
    throw badRequest(`Invalid ${label} ID.`);
  }
  return value;
}

/** Parses input with a Zod schema, throwing a 400 error with field details on failure. */
export function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown, message: string): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details: Record<string, string[]> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.length > 0 ? issue.path.join(".") : "_";
      (details[key] ??= []).push(issue.message);
    }
    throw badRequest(message, details);
  }
  return result.data;
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function queryString(value: unknown, maxLength = 120) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}
