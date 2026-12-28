import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Express } from "express";
import mongoose from "mongoose";
import request from "supertest";

const testDbUri = process.env.MONGODB_URI_TEST || "mongodb://127.0.0.1:27017/studymate_test";

export interface TestContext {
  app: Express;
  uploadDir: string;
  close: () => Promise<void>;
}

/** Boots the API against an isolated test database and temporary upload folder. */
export async function setupTestApp(): Promise<TestContext> {
  const uploadDir = await mkdtemp(join(tmpdir(), "studymate-uploads-"));
  process.env.NODE_ENV = "test";
  process.env.UPLOAD_DIR = uploadDir;
  process.env.SEED_DEMO_DATA = "false";

  const dbName = `studymate_test_${process.pid}_${Date.now()}`;
  const uri = new URL(testDbUri);
  uri.pathname = `/${dbName}`;
  await mongoose.connect(uri.toString(), { serverSelectionTimeoutMS: 5000 });

  const { createApp } = await import("../src/app.js");
  const app = createApp();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  return {
    app,
    uploadDir,
    close: async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
      await rm(uploadDir, { recursive: true, force: true });
    },
  };
}

let counter = 0;

/** Registers a new account and returns an agent that keeps its session cookie. */
export async function signUp(app: Express, name = "Test Student") {
  counter += 1;
  const agent = request.agent(app);
  const email = `student${counter}_${Date.now()}@example.com`;
  const response = await agent.post("/api/auth/register").send({ name, email, password: "correct horse battery" });
  if (response.status !== 201) throw new Error(`Sign-up failed: ${response.status} ${JSON.stringify(response.body)}`);
  return { agent, user: response.body.data as { id: string; name: string; email: string }, email };
}

export const validNote = {
  title: "Operating systems revision",
  description: "Process scheduling, paging, and deadlock prevention summaries.",
  subject: "Operating Systems",
  courseCode: "EC5205",
  university: "University of Ruhuna",
  tags: ["OS", "Exam"],
};
