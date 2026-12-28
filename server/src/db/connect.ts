import mongoose from "mongoose";
import { logger } from "../lib/logger.js";

mongoose.set("strictQuery", true);

export async function connectDatabase(uri: string) {
  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  logger.info("Connected to MongoDB");
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
