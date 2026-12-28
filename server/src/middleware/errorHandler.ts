import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { HttpError } from "../lib/httpError.js";
import { logger } from "../lib/logger.js";

export const apiNotFound: RequestHandler = (_request, response) => {
  response.status(404).json({ error: "API route not found." });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message, ...(error.details ? { details: error.details } : {}) });
    return;
  }

  const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 0;
  const type = typeof error === "object" && error !== null && "type" in error ? String(error.type) : "";

  if (status === 413) {
    const isUpload = request.path.startsWith("/api/uploads");
    response.status(413).json({ error: isUpload ? "File exceeds the 10 MB upload limit." : "Request body is too large." });
    return;
  }
  if (type === "entity.parse.failed") {
    response.status(400).json({ error: "Request body must contain valid JSON." });
    return;
  }
  if (error instanceof mongoose.Error.ValidationError) {
    response.status(400).json({ error: "Please correct the submitted fields." });
    return;
  }

  logger.error({ err: error, method: request.method, path: request.path }, "Unhandled request error");
  response.status(500).json({ error: "The request could not be completed. Please try again." });
};
