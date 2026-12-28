import { stat } from "node:fs/promises";
import { logger } from "../lib/logger.js";
import { Note } from "../notes/noteModel.js";
import { Upload } from "./uploadModel.js";
import { storedNameFromUrl, uploadPath } from "./uploadStorage.js";

/**
 * Files uploaded before upload records existed are attached to notes but have no
 * Upload document. Create one owned by the note's author so they stay downloadable.
 */
export async function backfillUploadRecords() {
  const notes = await Note.find({ fileUrl: /^\/api\/uploads\// }).select("fileUrl fileName fileType authorId").lean();
  let created = 0;

  for (const note of notes) {
    const storedName = storedNameFromUrl(note.fileUrl);
    if (!storedName || (await Upload.exists({ storedName }))) continue;
    try {
      const { size } = await stat(uploadPath(storedName));
      await Upload.create({
        storedName,
        ownerId: note.authorId,
        fileName: note.fileName || storedName.slice(37),
        fileType: note.fileType,
        sizeBytes: Math.max(1, size),
      });
      created += 1;
    } catch {
      // The file is missing on disk; leave the note as is.
    }
  }

  if (created > 0) logger.info(`Registered ${created} previously uploaded files.`);
}
