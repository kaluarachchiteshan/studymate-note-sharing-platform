import { resolve } from "node:path";
import compression from "compression";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { pinoHttp } from "pino-http";
import { authRoutes } from "./auth/authRoutes.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { apiNotFound, errorHandler } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { noteRequestRoutes } from "./noteRequests/noteRequestRoutes.js";
import { noteRoutes } from "./notes/noteRoutes.js";
import { studyGroupRoutes } from "./studyGroups/studyGroupRoutes.js";
import { uploadRoutes } from "./uploads/uploadRoutes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  if (env.TRUST_PROXY) app.set("trust proxy", 1);

  app.use(pinoHttp({
    logger,
    autoLogging: { ignore: (request) => request.url === "/api/health" },
    customLogLevel: (_request, response, error) => {
      if (error || response.statusCode >= 500) return "error";
      if (response.statusCode >= 400) return "warn";
      return "info";
    },
  }));
  // Over plain HTTP (local Docker), browsers must not be told to upgrade to HTTPS.
  app.use(helmet(env.cookieSecure ? {} : {
    hsts: false,
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }));
  app.use(cors({ origin: env.clientOrigins, credentials: true }));
  app.use(compression());

  app.get("/api/health", (_request, response) => {
    const databaseConnected = mongoose.connection.readyState === 1;
    response.status(databaseConnected ? 200 : 503).json({
      status: databaseConnected ? "ok" : "degraded",
      database: databaseConnected ? "connected" : "disconnected",
      uptime: Math.round(process.uptime()),
    });
  });

  app.use("/api", apiLimiter);
  // Uploads are mounted before the JSON parser because they stream a raw request body.
  app.use("/api/uploads", uploadRoutes);
  app.use(express.json({ limit: "32kb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/notes", noteRoutes);
  app.use("/api/note-requests", noteRequestRoutes);
  app.use("/api/study-groups", studyGroupRoutes);
  app.use("/api", apiNotFound);

  if (env.isProduction) {
    app.use(express.static(env.clientBuildDir, { index: false, maxAge: "1h" }));
    app.get("/{*splat}", (_request, response, next) => {
      response.sendFile(resolve(env.clientBuildDir, "index.html"), (error) => {
        if (error) next(error);
      });
    });
  }

  app.use((_request, response) => {
    response.status(404).json({ error: "Route not found." });
  });
  app.use(errorHandler);

  return app;
}
