import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { Field } from "../../components/Field";
import { useDialog } from "../../hooks/useDialog";
import { uploadNoteFile } from "../../lib/api";
import type { NoteInput, StudyNote } from "../../lib/types";
import { courseSubjects, emptyNote, MAX_UPLOAD_BYTES, tagsFromInput } from "./noteConstants";

export function NoteEditor({
  note,
  isSaving,
  onClose,
  onSave,
}: {
  note: StudyNote | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: NoteInput) => Promise<void>;
}) {
  const [form, setForm] = useState<NoteInput>(() => note ? {
    title: note.title,
    description: note.description,
    subject: note.subject,
    courseCode: note.courseCode,
    university: note.university,
    tags: note.tags,
    fileUrl: note.fileUrl,
    fileName: note.fileName,
    fileSize: note.fileSize,
    fileType: note.fileType,
    previewText: note.previewText,
  } : emptyNote);
  const [tagsValue, setTagsValue] = useState(form.tags.join(", "));
  const [formError, setFormError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useDialog(() => {
    if (!isSaving && !isUploading) onClose();
  });

  const setField = <K extends keyof NoteInput>(key: K, value: NoteInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setUploadError("");
    setUploadSuccess("");
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("Choose a file that is 10 MB or smaller.");
      return;
    }

    setIsUploading(true);
    try {
      const uploadedFile = await uploadNoteFile(file);
      setForm((current) => ({
        ...current,
        fileUrl: uploadedFile.url,
        fileName: uploadedFile.fileName,
        fileSize: uploadedFile.fileSize,
        fileType: uploadedFile.fileType,
      }));
      setUploadSuccess(`File uploaded successfully: ${uploadedFile.fileName}`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The file could not be uploaded.");
    } finally {
      setIsUploading(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    try {
      await onSave({ ...form, tags: tagsFromInput(tagsValue) });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Please check the fields and try again.");
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-panel max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="note-editor-title">
        <div className="flex items-start justify-between border-b border-slate-800 px-5 py-4 sm:px-6">
          <div>
            <h2 id="note-editor-title" className="font-display text-lg font-semibold text-white">{note ? "Edit study note" : "Share a study note"}</h2>
            <p className="mt-1 text-[11px] text-slate-400">Required fields are marked. Updates are saved in MongoDB.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close form"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={(event) => void submit(event)} className="max-h-[75vh] space-y-4 overflow-y-auto p-5 sm:p-6">
          {formError && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Note title" required>
              <input required minLength={3} maxLength={120} value={form.title} onChange={(event) => setField("title", event.target.value)} placeholder="e.g. Graph algorithms revision guide" />
            </Field>
            <Field label="Course code" required>
              <input required minLength={2} maxLength={30} value={form.courseCode} onChange={(event) => setField("courseCode", event.target.value)} placeholder="CS161" />
            </Field>
            <Field label="Subject" required>
              <input required minLength={2} maxLength={80} list="course-subjects" value={form.subject} onChange={(event) => setField("subject", event.target.value)} placeholder="Choose or enter a subject" />
              <datalist id="course-subjects">
                {courseSubjects.map((subject) => <option key={subject} value={subject} />)}
              </datalist>
            </Field>
            <Field label="University" required>
              <input required minLength={2} maxLength={120} value={form.university} onChange={(event) => setField("university", event.target.value)} placeholder="University of Ruhuna, Faculty of Engineering" />
            </Field>
          </div>
          <Field label="Description" required>
            <textarea required minLength={10} maxLength={1000} rows={3} value={form.description} onChange={(event) => setField("description", event.target.value)} placeholder="What topics does this resource cover?" />
          </Field>
          <Field label="Tags" hint="Separate tags with commas; use up to 10.">
            <input value={tagsValue} onChange={(event) => setTagsValue(event.target.value)} placeholder="Algorithms, Graphs, Exam Prep" />
          </Field>
          <Field label="Upload a file" hint="PDF, Word (.doc/.docx), or text file. Maximum size: 10 MB.">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              onChange={(event) => void handleFileChange(event)}
              disabled={isUploading || isSaving}
              className="sr-only"
            />
            <button
              type="button"
              className="secondary-button w-fit"
              onClick={() => {
                if (!fileInputRef.current) return;
                fileInputRef.current.value = "";
                fileInputRef.current.click();
              }}
              disabled={isUploading || isSaving}
            >
              {isUploading ? "Uploading..." : uploadSuccess ? "Change file" : "Choose file"}
            </button>
            {isUploading && <span role="status" className="text-xs text-sky-300">Uploading file...</span>}
            {uploadError && <span role="alert" className="text-xs text-rose-300">{uploadError}</span>}
            {uploadSuccess && <span role="status" className="flex items-center gap-1 text-xs text-emerald-300"><Check className="h-3.5 w-3.5 shrink-0" />{uploadSuccess}</span>}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="File name">
              <input maxLength={180} value={form.fileName} onChange={(event) => setField("fileName", event.target.value)} placeholder="CS161_notes.pdf" />
            </Field>
            <Field label="File type">
              <select value={form.fileType} onChange={(event) => setField("fileType", event.target.value as NoteInput["fileType"])}>
                <option value="pdf">PDF</option>
                <option value="doc">DOC</option>
                <option value="text">Text</option>
              </select>
            </Field>
            <Field label="File size">
              <input maxLength={30} value={form.fileSize} onChange={(event) => setField("fileSize", event.target.value)} placeholder="2.4 MB" />
            </Field>
            <Field label="File URL" hint="Optional public http(s) link, or upload a file above.">
              <input type="text" maxLength={500} value={form.fileUrl} onChange={(event) => setField("fileUrl", event.target.value)} placeholder="https://example.com/notes.pdf" />
            </Field>
          </div>
          <Field label="Preview text" hint="Optional short extract shown in note details.">
            <textarea maxLength={10000} rows={4} value={form.previewText} onChange={(event) => setField("previewText", event.target.value)} placeholder="Add a short excerpt to help students preview the note..." />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button type="button" className="secondary-button px-4" onClick={onClose} disabled={isSaving || isUploading}>Cancel</button>
            <button type="submit" className="primary-button" disabled={isSaving || isUploading}>
              {isSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {isSaving ? "Saving..." : note ? "Save changes" : "Create note"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
