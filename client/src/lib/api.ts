import type { ApiFailure, AuthUser, NoteFilters, NoteInput, NoteRequest, NoteRequestInput, Paginated, StudyGroup, StudyGroupDetails, StudyGroupInput, StudyGroupMessage, StudyGroupTask, StudyNote, SubjectSummary } from "./types";

export class ApiRequestError extends Error {
  constructor(message: string, readonly status: number, readonly details?: ApiFailure["details"]) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/** Combines the summary error with the first field-level message, when present. */
function describeFailure(failure: ApiFailure | null, status: number) {
  if (!failure?.error) {
    if (status === 429) return "Too many requests. Please wait a moment and try again.";
    if (status >= 500) return "The server could not complete the request. Please try again.";
    return `Request failed (${status}).`;
  }
  const firstDetail = failure.details && Object.entries(failure.details).find(([, messages]) => messages?.length);
  return firstDetail ? `${failure.error} (${firstDetail[0]}: ${firstDetail[1]![0]})` : failure.error;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (typeof init?.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiRequestError("Cannot reach the StudyMate server. Check your connection and try again.", 0);
  }

  if (!response.ok) {
    const failure = (await response.json().catch(() => null)) as ApiFailure | null;
    throw new ApiRequestError(describeFailure(failure, response.status), response.status, failure?.details);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function fetchCurrentUser() {
  const result = await request<{ data: AuthUser | null }>("/api/auth/me");
  return result.data;
}

export async function signIn(email: string, password: string) {
  const result = await request<{ data: AuthUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return result.data;
}

export async function signUp(name: string, email: string, password: string) {
  const result = await request<{ data: AuthUser }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
  return result.data;
}

export function signOut() {
  return request<void>("/api/auth/logout", { method: "POST" });
}

export async function uploadNoteFile(file: File) {
  const result = await request<{
    data: {
      url: string;
      fileName: string;
      fileSize: string;
      fileType: NoteInput["fileType"];
    };
  }>("/api/uploads", {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "X-File-Name": encodeURIComponent(file.name),
    },
    body: file,
  });
  return result.data;
}

export function fetchNotes(filters: NoteFilters, page: number, limit: number, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.subject !== "All") params.set("subject", filters.subject);
  params.set("sortBy", filters.sortBy);
  params.set("page", String(page));
  params.set("limit", String(limit));
  return request<Paginated<StudyNote>>(`/api/notes?${params.toString()}`, { signal });
}

export async function fetchSubjects() {
  const result = await request<{ data: SubjectSummary[] }>("/api/notes/subjects");
  return result.data;
}

export async function createNote(input: NoteInput) {
  const result = await request<{ data: StudyNote }>("/api/notes", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function updateNote(id: string, input: NoteInput) {
  const result = await request<{ data: StudyNote }>(`/api/notes/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function recordNoteDownload(id: string) {
  const result = await request<{ data: { downloadsCount: number } }>(`/api/notes/${encodeURIComponent(id)}/download`, {
    method: "POST",
  });
  return result.data;
}

export function deleteNote(id: string) {
  return request<void>(`/api/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function fetchStudyGroups() {
  const result = await request<{ data: StudyGroup[] }>("/api/study-groups");
  return result.data;
}

export async function createStudyGroup(input: StudyGroupInput) {
  const result = await request<{ data: StudyGroup }>("/api/study-groups", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function joinStudyGroup(id: string) {
  const result = await request<{ data: StudyGroup }>(`/api/study-groups/${id}/join`, {
    method: "POST",
  });
  return result.data;
}

export async function leaveStudyGroup(id: string) {
  const result = await request<{ data: StudyGroup }>(`/api/study-groups/${id}/membership`, {
    method: "DELETE",
  });
  return result.data;
}

export async function fetchStudyGroupDetails(id: string) {
  const result = await request<{ data: StudyGroupDetails }>(`/api/study-groups/${id}`);
  return result.data;
}

export async function fetchStudyGroupMessages(id: string) {
  const result = await request<{ data: StudyGroupMessage[] }>(`/api/study-groups/${id}/messages`);
  return result.data;
}

export async function postStudyGroupMessage(id: string, body: string) {
  const result = await request<{ data: StudyGroupMessage }>(`/api/study-groups/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
  return result.data;
}

export async function fetchStudyGroupTasks(id: string) {
  const result = await request<{ data: StudyGroupTask[] }>(`/api/study-groups/${id}/tasks`);
  return result.data;
}

export async function createStudyGroupTask(id: string, title: string, dueDate: string) {
  const result = await request<{ data: StudyGroupTask }>(`/api/study-groups/${id}/tasks`, {
    method: "POST",
    body: JSON.stringify({ title, dueDate }),
  });
  return result.data;
}

export async function updateStudyGroupTaskStatus(id: string, taskId: string, isComplete: boolean) {
  const result = await request<{ data: StudyGroupTask }>(`/api/study-groups/${id}/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify({ isComplete }),
  });
  return result.data;
}

export async function fetchNoteRequests(status: NoteRequest["status"] = "open") {
  const result = await request<{ data: NoteRequest[] }>(`/api/note-requests?status=${status}`);
  return result.data;
}

export async function createNoteRequest(input: NoteRequestInput) {
  const result = await request<{ data: NoteRequest }>("/api/note-requests", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.data;
}

export async function fulfillNoteRequest(id: string) {
  const result = await request<{ data: NoteRequest }>(`/api/note-requests/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status: "fulfilled" }),
  });
  return result.data;
}
