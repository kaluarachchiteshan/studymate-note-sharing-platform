import type { Server } from "node:http";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./db/connect.js";
import { logger } from "./lib/logger.js";
import { migrateLegacyNotes } from "./notes/migrateLegacyNotes.js";
import { backfillUploadRecords } from "./uploads/backfillUploads.js";
import { seedNotesIfEmpty } from "./seedNotes.js";

let server: Server | undefined;

async function start() {
  await connectDatabase(env.MONGODB_URI);
  await migrateLegacyNotes();
  await backfillUploadRecords();
  if (env.SEED_DEMO_DATA) await seedNotesIfEmpty();

  const app = createApp();
  server = app.listen(env.PORT, env.HOST, () => {
    logger.info(`StudyMate API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });
}

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  const timeout = setTimeout(() => process.exit(1), 10_000);
  timeout.unref();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  await disconnectDatabase();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});

start().catch((error: unknown) => {
  logger.fatal({ err: error }, "Could not start the API. Check that MongoDB is running and MONGODB_URI is correct.");
  process.exit(1);
});
