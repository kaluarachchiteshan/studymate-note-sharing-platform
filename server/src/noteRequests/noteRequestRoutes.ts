import { Router } from "express";
import { currentUser, requireAuth } from "../auth/authMiddleware.js";
import { badRequest, forbidden, notFound } from "../lib/httpError.js";
import { assertObjectId, parseOrThrow } from "../lib/validation.js";
import { NoteRequest } from "./noteRequestModel.js";
import { noteRequestInputSchema, noteRequestStatusSchema } from "./noteRequestValidation.js";

export const noteRequestRoutes = Router();

noteRequestRoutes.get("/", async (request, response) => {
  const status = request.query.status === "fulfilled" ? "fulfilled" : "open";
  const requests = await NoteRequest.find({ status }).sort({ createdAt: -1 }).limit(200).lean();
  response.json({ data: requests });
});

noteRequestRoutes.post("/", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const input = parseOrThrow(noteRequestInputSchema, request.body, "Please correct the note request details.");
  const noteRequest = await NoteRequest.create({ ...input, requesterId: user.id, requesterName: user.name });
  response.status(201).json({ data: noteRequest });
});

noteRequestRoutes.patch("/:id/status", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const id = assertObjectId(request.params.id, "note request");
  const input = parseOrThrow(noteRequestStatusSchema, request.body, "Invalid note request status.");

  const existing = await NoteRequest.findById(id).select("requesterId status").lean();
  if (!existing) throw notFound("Note request not found.");
  if (existing.requesterId !== user.id) throw forbidden("Only the requester can mark this request fulfilled.");
  if (existing.status !== "open") throw badRequest("This request is already fulfilled.");

  const noteRequest = await NoteRequest.findOneAndUpdate(
    { _id: id, requesterId: user.id, status: "open" },
    { $set: { status: input.status } },
    { new: true, runValidators: true },
  ).lean();
  if (!noteRequest) throw badRequest("This request is already fulfilled.");
  response.json({ data: noteRequest });
});
