import { unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { Upload } from "./uploadModel.js";

export const UPLOAD_URL_PREFIX = "/api/uploads/";
export const STORED_NAME_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,180}$/i;

export function uploadPath(storedName: string) {
  return resolve(env.UPLOAD_DIR, storedName);
}

/** Returns the stored file name when the URL points at a file uploaded to this server. */
export function storedNameFromUrl(fileUrl: string | null | undefined) {
  if (!fileUrl?.startsWith(UPLOAD_URL_PREFIX)) return null;
  try {
    const storedName = decodeURIComponent(fileUrl.slice(UPLOAD_URL_PREFIX.length));
    return STORED_NAME_PATTERN.test(storedName) ? storedName : null;
  } catch {
    return null;
  }
}

/** Deletes an uploaded file and its record. Missing files are ignored. */
export async function removeUpload(storedName: string) {
  await Upload.deleteOne({ storedName });
  try {
    await unlink(uploadPath(storedName));
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
      logger.warn({ err: error, storedName }, "Could not delete uploaded file");
    }
  }
}
