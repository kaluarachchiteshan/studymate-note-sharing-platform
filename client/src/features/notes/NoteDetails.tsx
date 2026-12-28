import type { MouseEvent, ReactNode } from "react";
import { Clock3, Download, GraduationCap, LoaderCircle, Pencil, Trash2, X } from "lucide-react";
import { useDialog } from "../../hooks/useDialog";
import { friendlyDate } from "../../lib/format";
import type { StudyNote } from "../../lib/types";

export function NoteDetails({ note, canManage, onClose, onEdit, onDelete, onDownload, isDeleting }: {
  note: StudyNote;
  canManage: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDownload: (event: MouseEvent<HTMLAnchorElement>) => void;
  isDeleting: boolean;
}) {
  useDialog(onClose);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-panel max-w-3xl" role="dialog" aria-modal="true" aria-labelledby="note-detail-title">
        <div className="flex items-start justify-between border-b border-slate-800 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5"><span className="badge badge-blue">{note.courseCode || "GENERAL"}</span><span className="badge badge-purple">{note.subject}</span></div>
            <h2 id="note-detail-title" className="mt-2 font-display text-lg font-semibold leading-snug text-white sm:text-xl">{note.title}</h2>
          </div>
          <button type="button" className="icon-button ml-3 shrink-0" onClick={onClose} aria-label="Close note details"><X className="h-4 w-4" /></button>
        </div>
        <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5 sm:p-6">
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <DetailStat icon={<GraduationCap className="h-4 w-4 text-sky-300" />} label="University" value={note.university} />
            <DetailStat icon={<Clock3 className="h-4 w-4 text-violet-300" />} label="Added" value={friendlyDate(note.createdAt)} />
            <DetailStat icon={<Download className="h-4 w-4 text-emerald-300" />} label="Downloads" value={String(note.downloadsCount)} />
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <h3 className="mb-2 text-xs font-semibold text-white">About this note</h3>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-300">{note.description}</p>
            {(note.tags || []).length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{note.tags.map((tag) => <span className="tag-chip" key={tag}>#{tag}</span>)}</div>}
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-xs font-semibold text-white">Preview</h3>
              <span className="text-[10px] text-slate-500">{note.fileName || "No file attached"}{note.fileSize ? ` · ${note.fileSize}` : ""}</span>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">{note.previewText || "No preview text has been added for this resource."}</pre>
            {note.fileUrl && <a className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-sky-300 hover:text-sky-200" href={note.fileUrl} target="_blank" rel="noreferrer" download={note.fileName || undefined} onClick={onDownload}><Download className="h-3.5 w-3.5" />Download notes</a>}
          </div>
          <p className="text-[10px] text-slate-500">Shared by {note.authorName} · {note.authorUniversity}</p>
        </div>
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-4 sm:px-6">
          {canManage ? (
            <button type="button" onClick={onDelete} disabled={isDeleting} className="danger-button">{isDeleting ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}Delete</button>
          ) : <span />}
          <div className="flex gap-2"><button type="button" onClick={onClose} className="secondary-button px-4">Close</button>{canManage && <button type="button" onClick={onEdit} className="primary-button"><Pencil className="h-3.5 w-3.5" />Edit note</button>}</div>
        </div>
      </section>
    </div>
  );
}

function DetailStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3"><div className="flex items-center gap-2 text-[10px] text-slate-500">{icon}{label}</div><p className="mt-2 truncate text-xs font-medium text-slate-200">{value}</p></div>;
}
