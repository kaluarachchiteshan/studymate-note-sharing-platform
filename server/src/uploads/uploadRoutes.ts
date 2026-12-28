import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import express, { Router, type Request } from "express";
import { currentUser, requireAuth } from "../auth/authMiddleware.js";
import { env } from "../config/env.js";
import { badRequest, HttpError, notFound } from "../lib/httpError.js";
import { uploadLimiter } from "../middleware/rateLimit.js";
import { Upload } from "./uploadModel.js";
import { STORED_NAME_PATTERN, uploadPath } from "./uploadStorage.js";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const allowedTypes = {
  ".pdf": "pdf",
  ".doc": "doc",
  ".docx": "doc",
  ".txt": "text",
} as const;

// Leading bytes that each binary format must start with. Text files have no signature.
const signatures: Partial<Record<keyof typeof allowedTypes, number[][]>> = {
  ".pdf": [[0x25, 0x50, 0x44, 0x46]], // %PDF
  ".doc": [[0xd0, 0xcf, 0x11, 0xe0]], // OLE compound file
  ".docx": [[0x50, 0x4b, 0x03, 0x04]], // ZIP container
};

function decodeFileName(request: Request) {
  const encodedName = request.get("x-file-name");
  if (!encodedName) return "";
  try {
    return basename(decodeURIComponent(encodedName));
  } catch {
    return "";
  }
}

function matchesSignature(extension: keyof typeof allowedTypes, file: Buffer) {
  const expected = signatures[extension];
  if (!expected) return !file.subarray(0, 4096).includes(0); // plain text must not contain NUL bytes
  return expected.some((bytes) => bytes.every((byte, index) => file[index] === byte));
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const uploadRoutes = Router();

uploadRoutes.post(
  "/",
  requireAuth,
  uploadLimiter,
  express.raw({ type: "application/octet-stream", limit: MAX_UPLOAD_BYTES }),
  async (request, response) => {
    const user = currentUser(request);
    const fileName = decodeFileName(request);
    const extension = extname(fileName).toLowerCase() as keyof typeof allowedTypes;
    const fileType = allowedTypes[extension];
    const file: unknown = request.body;

    if (!Buffer.isBuffer(file) || file.length === 0) throw badRequest("Select a non-empty file to upload.");
    if (!fileType) throw new HttpError(415, "Only PDF, Word, and text files can be uploaded.");
    if (!matchesSignature(extension, file)) throw new HttpError(415, "The file contents do not match its extension.");

    const safeBaseName = basename(fileName, extname(fileName)).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 170) || "note";
    const safeFileName = `${safeBaseName}${extension}`;
    const storedName = `${randomUUID()}-${safeFileName}`;

    await mkdir(env.UPLOAD_DIR, { recursive: true });
    await writeFile(uploadPath(storedName), file, { flag: "wx" });
    await Upload.create({ storedName, ownerId: user.id, fileName: safeFileName, fileType, sizeBytes: file.length });

    response.status(201).json({
      data: {
        url: `/api/uploads/${encodeURIComponent(storedName)}`,
        fileName: safeFileName,
        fileSize: formatFileSize(file.length),
        fileType,
      },
    });
  },
);

uploadRoutes.get("/:fileName", requireAuth, async (request, response) => {
  const { fileName } = request.params;
  if (typeof fileName !== "string" || !STORED_NAME_PATTERN.test(fileName)) {
    throw badRequest("Invalid uploaded file name.");
  }

  const upload = await Upload.findOne({ storedName: fileName }).lean();
  if (!upload) throw notFound("Uploaded file not found.");

  await new Promise<void>((resolve, reject) => {
    response.download(uploadPath(fileName), upload.fileName, { dotfiles: "deny" }, (error) => {
      if (!error) return resolve();
      if ("code" in error && error.code === "ENOENT") return reject(notFound("Uploaded file not found."));
      reject(error);
    });
  });
});
