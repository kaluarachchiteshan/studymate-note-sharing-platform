import type { NoteInput } from "../../lib/types";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const NOTES_PAGE_SIZE = 24;

/** Suggested subjects for the note form. Filters use the subjects stored in the database. */
export const courseSubjects = [
  "EC4307 Web Application Development",
  "EC5202 Digital System Design with HDL",
  "EC5203 Machine Learning",
  "EC5205 Operating System and Network Programming",
  "EC5207 DevOps Engineering",
  "EC5301 Control Systems Design",
  "EC5406 Software Project",
  "Labs_25th Batch",
  "Software Testing & Quality Assurance",
];

export const emptyNote: NoteInput = {
  title: "",
  description: "",
  subject: "",
  courseCode: "",
  university: "University of Ruhuna, Faculty of Engineering",
  tags: [],
  fileUrl: "",
  fileName: "",
  fileSize: "",
  fileType: "pdf",
  previewText: "",
};

export function tagsFromInput(value: string) {
  return [...new Set(value.split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 10);
}
