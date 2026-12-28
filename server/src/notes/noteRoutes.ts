import { Router } from "express";
import { z } from "zod";
import { currentUser, requireAuth } from "../auth/authMiddleware.js";
import { badRequest, forbidden, notFound } from "../lib/httpError.js";
import { assertObjectId, escapeRegex, parseOrThrow, queryString } from "../lib/validation.js";
import { Upload } from "../uploads/uploadModel.js";
import { removeUpload, storedNameFromUrl } from "../uploads/uploadStorage.js";
import { Note } from "./noteModel.js";
import { noteInputSchema } from "./noteValidation.js";

export const noteRoutes = Router();

const sortOptions = {
  recent: { createdAt: -1, _id: -1 },
  popular: { upvotes: -1, createdAt: -1, _id: -1 },
  downloads: { downloadsCount: -1, createdAt: -1, _id: -1 },
  title: { title: 1, _id: 1 },
} as const;

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(24),
});

const INVALID_FORM = "Please correct the form fields.";

/** Ensures a note only links to an uploaded file that the current user uploaded. */
async function assertOwnsUpload(fileUrl: string, userId: string, previousUrl?: string) {
  const storedName = storedNameFromUrl(fileUrl);
  if (!fileUrl.startsWith("/api/uploads/") || fileUrl === previousUrl) return;
  if (!storedName || !(await Upload.exists({ storedName, ownerId: userId }))) {
    throw badRequest(INVALID_FORM, { fileUrl: ["Upload the file again before saving the note."] });
  }
}

/** Removes an uploaded file once no note references it any more. */
async function releaseUpload(fileUrl: string | null | undefined) {
  const storedName = storedNameFromUrl(fileUrl);
  if (storedName && !(await Note.exists({ fileUrl }))) await removeUpload(storedName);
}

noteRoutes.get("/", async (request, response) => {
  const search = queryString(request.query.search);
  const subject = queryString(request.query.subject, 80);
  const courseCode = queryString(request.query.courseCode, 30);
  const sortKey = queryString(request.query.sortBy, 20);
  const sortBy = Object.hasOwn(sortOptions, sortKey) ? (sortKey as keyof typeof sortOptions) : "recent";
  const { page, limit } = listQuerySchema.parse(request.query);
  const filters: Record<string, unknown> = {};

  if (subject && subject !== "All") filters.subject = subject;
  if (courseCode) filters.courseCode = { $regex: escapeRegex(courseCode), $options: "i" };
  if (search) {
    const term = { $regex: escapeRegex(search), $options: "i" };
    filters.$or = [{ title: term }, { description: term }, { subject: term }, { courseCode: term }, { tags: term }];
  }

  const [notes, total] = await Promise.all([
    Note.find(filters).sort(sortOptions[sortBy]).skip((page - 1) * limit).limit(limit).lean(),
    Note.countDocuments(filters),
  ]);
  response.json({ data: notes, meta: { page, limit, total, hasMore: page * limit < total } });
});

noteRoutes.get("/subjects", async (_request, response) => {
  const subjects = await Note.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$subject", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 30 },
  ]);
  response.json({ data: subjects.map(({ _id, count }) => ({ subject: _id, count })) });
});

noteRoutes.get("/:id", async (request, response) => {
  const id = assertObjectId(request.params.id, "note");
  const note = await Note.findById(id).lean();
  if (!note) throw notFound("Study note not found.");
  response.json({ data: note });
});

noteRoutes.post("/", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const input = parseOrThrow(noteInputSchema, request.body, INVALID_FORM);
  await assertOwnsUpload(input.fileUrl, user.id);

  const note = await Note.create({
    ...input,
    authorId: user.id,
    authorName: user.name,
    authorUniversity: input.university,
  });
  response.status(201).json({ data: note });
});

noteRoutes.post("/:id/download", requireAuth, async (request, response) => {
  const id = assertObjectId(request.params.id, "note");
  const note = await Note.findOneAndUpdate(
    { _id: id, fileUrl: { $ne: "" } },
    { $inc: { downloadsCount: 1 } },
    { new: true, projection: { downloadsCount: 1 } },
  ).lean();
  if (!note) {
    if (await Note.exists({ _id: id })) throw badRequest("This note has no file to download.");
    throw notFound("Study note not found.");
  }
  response.json({ data: { downloadsCount: note.downloadsCount } });
});

noteRoutes.put("/:id", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const id = assertObjectId(request.params.id, "note");
  const input = parseOrThrow(noteInputSchema, request.body, INVALID_FORM);

  const existing = await Note.findById(id).select("authorId fileUrl").lean();
  if (!existing) throw notFound("Study note not found.");
  if (existing.authorId !== user.id) throw forbidden("You can only edit notes you shared.");
  await assertOwnsUpload(input.fileUrl, user.id, existing.fileUrl);

  const note = await Note.findOneAndUpdate(
    { _id: id, authorId: user.id },
    { $set: { ...input, authorUniversity: input.university } },
    { new: true, runValidators: true },
  );
  if (!note) throw notFound("Study note not found.");
  if (existing.fileUrl !== note.fileUrl) await releaseUpload(existing.fileUrl);
  response.json({ data: note });
});

noteRoutes.delete("/:id", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const id = assertObjectId(request.params.id, "note");

  const note = await Note.findOneAndDelete({ _id: id, authorId: user.id });
  if (!note) {
    if (await Note.exists({ _id: id })) throw forbidden("You can only delete notes you shared.");
    throw notFound("Study note not found.");
  }
  await releaseUpload(note.fileUrl);
  response.status(204).end();
});
