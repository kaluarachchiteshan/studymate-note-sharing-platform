import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { after, before, describe, test } from "node:test";
import request from "supertest";
import { setupTestApp, signUp, validNote, type TestContext } from "./helpers.js";

let ctx: TestContext;

before(async () => {
  ctx = await setupTestApp();
});

after(async () => {
  await ctx.close();
});

describe("health and routing", () => {
  test("reports a healthy database", async () => {
    const response = await request(ctx.app).get("/api/health");
    assert.equal(response.status, 200);
    assert.equal(response.body.database, "connected");
  });

  test("returns JSON 404 for unknown API routes", async () => {
    const response = await request(ctx.app).get("/api/does-not-exist");
    assert.equal(response.status, 404);
    assert.match(response.body.error, /not found/i);
  });

  test("rejects malformed JSON with 400", async () => {
    const response = await request(ctx.app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad json");
    assert.equal(response.status, 400);
  });
});

describe("authentication", () => {
  test("registers, reads the session, signs out", async () => {
    const { agent, user, email } = await signUp(ctx.app, "Asha");
    assert.equal(user.name, "Asha");

    const me = await agent.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, email);

    assert.equal((await agent.post("/api/auth/logout")).status, 204);
    const afterLogout = await agent.get("/api/auth/me");
    assert.equal(afterLogout.status, 200);
    assert.equal(afterLogout.body.data, null);
  });

  test("sets an HttpOnly session cookie", async () => {
    const response = await request(ctx.app)
      .post("/api/auth/register")
      .send({ name: "Cookie Check", email: `cookie_${Date.now()}@example.com`, password: "long enough pw" });
    const cookie = String(response.headers["set-cookie"]);
    assert.match(cookie, /studymate_session=[0-9a-f]{64}/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
  });

  test("rejects duplicate emails and wrong passwords", async () => {
    const { email } = await signUp(ctx.app);
    const duplicate = await request(ctx.app).post("/api/auth/register").send({ name: "Dup", email, password: "another password" });
    assert.equal(duplicate.status, 409);

    const wrong = await request(ctx.app).post("/api/auth/login").send({ email, password: "wrong password!" });
    assert.equal(wrong.status, 401);

    const unknown = await request(ctx.app).post("/api/auth/login").send({ email: "nobody@example.com", password: "whatever123" });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.body.error, wrong.body.error);

    const ok = await request(ctx.app).post("/api/auth/login").send({ email, password: "correct horse battery" });
    assert.equal(ok.status, 200);
  });
});

describe("study notes", () => {
  test("requires sign-in to create", async () => {
    const response = await request(ctx.app).post("/api/notes").send(validNote);
    assert.equal(response.status, 401);
  });

  test("full CRUD with ownership rules", async () => {
    const owner = await signUp(ctx.app, "Owner");
    const other = await signUp(ctx.app, "Other");

    const created = await owner.agent.post("/api/notes").send(validNote);
    assert.equal(created.status, 201);
    const id = created.body.data._id as string;
    assert.equal(created.body.data.authorName, "Owner");

    const read = await request(ctx.app).get(`/api/notes/${id}`);
    assert.equal(read.status, 200);
    assert.equal(read.body.data.title, validNote.title);

    const forbiddenEdit = await other.agent.put(`/api/notes/${id}`).send({ ...validNote, title: "Hijacked title" });
    assert.equal(forbiddenEdit.status, 403);

    const updated = await owner.agent.put(`/api/notes/${id}`).send({ ...validNote, title: "Updated OS revision" });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.title, "Updated OS revision");

    assert.equal((await other.agent.delete(`/api/notes/${id}`)).status, 403);
    assert.equal((await owner.agent.delete(`/api/notes/${id}`)).status, 204);
    assert.equal((await request(ctx.app).get(`/api/notes/${id}`)).status, 404);
  });

  test("validates input and identifiers", async () => {
    const { agent } = await signUp(ctx.app);
    const invalid = await agent.post("/api/notes").send({ ...validNote, title: "x", extra: true });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.details);

    assert.equal((await request(ctx.app).get("/api/notes/not-an-id")).status, 400);
    const unsafeUrl = await agent.post("/api/notes").send({ ...validNote, fileUrl: "javascript:alert(1)" });
    assert.equal(unsafeUrl.status, 400);
  });

  test("lists with search, subject filter, pagination, and subjects summary", async () => {
    const { agent } = await signUp(ctx.app);
    for (let index = 0; index < 5; index += 1) {
      await agent.post("/api/notes").send({ ...validNote, title: `Paged note ${index}`, subject: index < 3 ? "Paging" : "Other" });
    }

    const page = await request(ctx.app).get("/api/notes?search=Paged%20note&limit=2&page=1&sortBy=title");
    assert.equal(page.status, 200);
    assert.equal(page.body.data.length, 2);
    assert.equal(page.body.meta.total, 5);
    assert.equal(page.body.meta.hasMore, true);
    assert.equal(page.body.data[0].title, "Paged note 0");

    const filtered = await request(ctx.app).get("/api/notes?subject=Paging");
    assert.equal(filtered.body.meta.total, 3);

    const regexSafe = await request(ctx.app).get("/api/notes?search=.*(");
    assert.equal(regexSafe.status, 200);

    const subjects = await request(ctx.app).get("/api/notes/subjects");
    assert.ok(subjects.body.data.some((item: { subject: string; count: number }) => item.subject === "Paging" && item.count === 3));
  });
});

describe("file uploads", () => {
  const pdf = Buffer.from("%PDF-1.4\n% test file\n");

  test("uploads, attaches, downloads, and cleans up a file", async () => {
    const { agent } = await signUp(ctx.app);
    const upload = await agent
      .post("/api/uploads")
      .set("Content-Type", "application/octet-stream")
      .set("X-File-Name", encodeURIComponent("my notes.pdf"))
      .send(pdf);
    assert.equal(upload.status, 201);
    assert.equal(upload.body.data.fileName, "my_notes.pdf");

    const note = await agent.post("/api/notes").send({ ...validNote, fileUrl: upload.body.data.url, fileName: "my_notes.pdf" });
    assert.equal(note.status, 201);

    const download = await agent.get(upload.body.data.url).buffer(true);
    assert.equal(download.status, 200);
    assert.match(String(download.headers["content-disposition"]), /my_notes\.pdf/);

    const counted = await agent.post(`/api/notes/${note.body.data._id}/download`);
    assert.equal(counted.body.data.downloadsCount, 1);

    assert.equal((await agent.delete(`/api/notes/${note.body.data._id}`)).status, 204);
    assert.deepEqual(await readdir(ctx.uploadDir), []);
  });

  test("rejects files whose content does not match the extension", async () => {
    const { agent } = await signUp(ctx.app);
    const response = await agent
      .post("/api/uploads")
      .set("Content-Type", "application/octet-stream")
      .set("X-File-Name", "fake.pdf")
      .send(Buffer.from("MZ not a pdf"));
    assert.equal(response.status, 415);
  });

  test("prevents attaching another user's upload", async () => {
    const uploader = await signUp(ctx.app);
    const thief = await signUp(ctx.app);
    const upload = await uploader.agent
      .post("/api/uploads")
      .set("Content-Type", "application/octet-stream")
      .set("X-File-Name", "owned.pdf")
      .send(pdf);
    const response = await thief.agent.post("/api/notes").send({ ...validNote, fileUrl: upload.body.data.url });
    assert.equal(response.status, 400);
  });

  test("requires sign-in to upload", async () => {
    const response = await request(ctx.app)
      .post("/api/uploads")
      .set("Content-Type", "application/octet-stream")
      .set("X-File-Name", "a.pdf")
      .send(pdf);
    assert.equal(response.status, 401);
  });
});

describe("study groups", () => {
  test("create, join, discuss, tasks, capacity, and leave", async () => {
    const creator = await signUp(ctx.app, "Creator");
    const member = await signUp(ctx.app, "Member");
    const outsider = await signUp(ctx.app, "Outsider");

    const created = await creator.agent.post("/api/study-groups").send({
      name: "Control systems crew",
      subject: "Control Systems",
      courseCode: "ec5301",
      maxMembers: 2,
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.courseCode, "EC5301");
    const id = created.body.data._id as string;

    assert.equal((await outsider.agent.get(`/api/study-groups/${id}/messages`)).status, 403);
    assert.equal((await member.agent.post(`/api/study-groups/${id}/join`)).status, 200);
    assert.equal((await outsider.agent.post(`/api/study-groups/${id}/join`)).status, 409);

    const details = await member.agent.get(`/api/study-groups/${id}`);
    assert.equal(details.body.data.members.length, 2);

    assert.equal((await member.agent.post(`/api/study-groups/${id}/messages`).send({ body: "Hello team" })).status, 201);
    const messages = await creator.agent.get(`/api/study-groups/${id}/messages`);
    assert.equal(messages.body.data[0].body, "Hello team");

    const task = await creator.agent.post(`/api/study-groups/${id}/tasks`).send({ title: "Read chapter 4", dueDate: "2027-01-15" });
    assert.equal(task.status, 201);
    const done = await member.agent.patch(`/api/study-groups/${id}/tasks/${task.body.data._id}`).send({ isComplete: true });
    assert.equal(done.body.data.isComplete, true);

    const left = await member.agent.delete(`/api/study-groups/${id}/membership`);
    assert.equal(left.body.data.memberIds.length, 1);
  });
});

describe("note requests", () => {
  test("public board with requester-only fulfilment", async () => {
    const requester = await signUp(ctx.app, "Requester");
    const other = await signUp(ctx.app);

    const created = await requester.agent.post("/api/note-requests").send({
      title: "Need DevOps lab notes",
      subject: "DevOps Engineering",
      courseCode: "ec5207",
      details: "Looking for notes on CI pipelines and containers.",
    });
    assert.equal(created.status, 201);
    const id = created.body.data._id as string;

    const open = await request(ctx.app).get("/api/note-requests?status=open");
    assert.ok(open.body.data.some((item: { _id: string }) => item._id === id));

    assert.equal((await other.agent.patch(`/api/note-requests/${id}/status`).send({ status: "fulfilled" })).status, 403);
    assert.equal((await requester.agent.patch(`/api/note-requests/${id}/status`).send({ status: "fulfilled" })).status, 200);
    assert.equal((await requester.agent.patch(`/api/note-requests/${id}/status`).send({ status: "fulfilled" })).status, 400);
  });
});
