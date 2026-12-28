import { Router } from "express";
import { currentUser, requireAuth } from "../auth/authMiddleware.js";
import { User } from "../auth/userModel.js";
import { conflict, forbidden, notFound } from "../lib/httpError.js";
import { assertObjectId, parseOrThrow } from "../lib/validation.js";
import { StudyGroupMessage } from "./studyGroupMessageModel.js";
import { studyGroupMessageSchema } from "./studyGroupMessageValidation.js";
import { StudyGroup } from "./studyGroupModel.js";
import { StudyGroupTask } from "./studyGroupTaskModel.js";
import { studyGroupTaskInputSchema, studyGroupTaskStatusSchema } from "./studyGroupTaskValidation.js";
import { studyGroupInputSchema } from "./studyGroupValidation.js";

export const studyGroupRoutes = Router();

/** Loads a group and checks that the user belongs to it. */
async function findGroupForMember(groupId: unknown, userId: string, action: string) {
  const id = assertObjectId(groupId, "study group");
  const group = await StudyGroup.findById(id).lean();
  if (!group) throw notFound("Study group not found.");
  if (!group.memberIds.includes(userId)) throw forbidden(`Join this study group to ${action}.`);
  return group;
}

studyGroupRoutes.get("/", async (_request, response) => {
  const groups = await StudyGroup.find().sort({ createdAt: -1 }).limit(200).lean();
  response.json({ data: groups });
});

studyGroupRoutes.post("/", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const input = parseOrThrow(studyGroupInputSchema, request.body, "Please correct the group details.");
  const group = await StudyGroup.create({
    ...input,
    creatorId: user.id,
    creatorName: user.name,
    memberIds: [user.id],
  });
  response.status(201).json({ data: group });
});

studyGroupRoutes.get("/:id", requireAuth, async (request, response) => {
  const group = await findGroupForMember(request.params.id, currentUser(request).id, "view its members and discussion");
  const members = await User.find({ _id: { $in: group.memberIds } }).select("name").lean();
  response.json({
    data: { ...group, members: members.map((member) => ({ id: member._id.toString(), name: member.name })) },
  });
});

studyGroupRoutes.get("/:id/messages", requireAuth, async (request, response) => {
  const group = await findGroupForMember(request.params.id, currentUser(request).id, "view its discussion");
  // Newest 200 messages, returned oldest first for display.
  const messages = await StudyGroupMessage.find({ groupId: group._id }).sort({ createdAt: -1 }).limit(200).lean();
  response.json({ data: messages.reverse() });
});

studyGroupRoutes.post("/:id/messages", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const groupId = assertObjectId(request.params.id, "study group");
  const input = parseOrThrow(studyGroupMessageSchema, request.body, "Enter a message of up to 1000 characters.");
  const group = await findGroupForMember(groupId, user.id, "post in its discussion");

  const message = await StudyGroupMessage.create({
    groupId: group._id,
    authorId: user.id,
    authorName: user.name,
    body: input.body,
  });
  response.status(201).json({ data: message });
});

studyGroupRoutes.get("/:id/tasks", requireAuth, async (request, response) => {
  const group = await findGroupForMember(request.params.id, currentUser(request).id, "view its tasks");
  const tasks = await StudyGroupTask.find({ groupId: group._id }).sort({ isComplete: 1, dueDate: 1, createdAt: -1 }).lean();
  response.json({ data: tasks });
});

studyGroupRoutes.post("/:id/tasks", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const groupId = assertObjectId(request.params.id, "study group");
  const input = parseOrThrow(studyGroupTaskInputSchema, request.body, "Enter a task title and a valid optional due date.");
  const group = await findGroupForMember(groupId, user.id, "add tasks");

  const task = await StudyGroupTask.create({
    groupId: group._id,
    title: input.title,
    dueDate: input.dueDate ?? null,
    createdBy: user.id,
    createdByName: user.name,
  });
  response.status(201).json({ data: task });
});

studyGroupRoutes.patch("/:id/tasks/:taskId", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const groupId = assertObjectId(request.params.id, "study group");
  const taskId = assertObjectId(request.params.taskId, "task");
  const input = parseOrThrow(studyGroupTaskStatusSchema, request.body, "Choose whether the task is complete.");
  const group = await findGroupForMember(groupId, user.id, "update tasks");

  const task = await StudyGroupTask.findOneAndUpdate(
    { _id: taskId, groupId: group._id },
    { $set: { isComplete: input.isComplete } },
    { new: true, runValidators: true },
  ).lean();
  if (!task) throw notFound("Study task not found.");
  response.json({ data: task });
});

studyGroupRoutes.post("/:id/join", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const id = assertObjectId(request.params.id, "study group");

  // Atomic join: only succeeds while the user is not a member and the group has space.
  const group = await StudyGroup.findOneAndUpdate(
    { _id: id, memberIds: { $ne: user.id }, $expr: { $lt: [{ $size: "$memberIds" }, "$maxMembers"] } },
    { $addToSet: { memberIds: user.id } },
    { new: true },
  ).lean();
  if (group) {
    response.json({ data: group });
    return;
  }

  const existing = await StudyGroup.findById(id).lean();
  if (!existing) throw notFound("Study group not found.");
  if (existing.memberIds.includes(user.id)) {
    response.json({ data: existing });
    return;
  }
  throw conflict("This study group is full.");
});

studyGroupRoutes.delete("/:id/membership", requireAuth, async (request, response) => {
  const user = currentUser(request);
  const id = assertObjectId(request.params.id, "study group");
  const group = await StudyGroup.findByIdAndUpdate(id, { $pull: { memberIds: user.id } }, { new: true }).lean();
  if (!group) throw notFound("Study group not found.");
  response.json({ data: group });
});
