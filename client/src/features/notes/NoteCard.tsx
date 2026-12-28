import type { MouseEvent } from "react";
import { Clock3, Download, GraduationCap, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { friendlyDate } from "../../lib/format";
import type { StudyNote } from "../../lib/types";

export function NoteCard({
  note,
  canManage,
  isPending,
  onPreview,
  onEdit,
  onDelete,
  onDownload,
}: {
  note: StudyNote;
  canManage: boolean;
  isPending: boolean;
  onPreview: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDownload: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <article className="note-card group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <span className="badge badge-blue">{note.courseCode || "GENERAL"}</span>
          <span className="badge badge-purple">{note.subject}</span>
        </div>
        <span className="rounded-md border border-slate-700/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-400">{note.fileType}</span>
      </div>
      <button type="button" onClick={onPreview} className="mt-4 block text-left">
        <h3 className="line-clamp-2 font-display text-[15px] font-semibold leading-snug text-slate-100 transition-colors group-hover:text-sky-200">{note.title}</h3>
        <p className="mt-2 line-clamp-3 min-h-[3.4em] text-[11px] leading-relaxed text-slate-400">{note.description}</p>
      </button>
      <div className="mt-4 flex min-h-6 flex-wrap gap-1.5">
        {(note.tags || []).slice(0, 3).map((tag) => <span key={tag} className="tag-chip">#{tag}</span>)}
        {(note.tags || []).length > 3 && <span className="tag-chip">+{note.tags.length - 3}</span>}
      </div>
      <div className="mt-4 border-t border-slate-800/90 pt-3">
        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
          <span className="flex min-w-0 items-center gap-1.5 truncate"><GraduationCap className="h-3.5 w-3.5 shrink-0 text-slate-500" />{note.university}</span>
          <span className="flex shrink-0 items-center gap-1"><Clock3 className="h-3 w-3" />{friendlyDate(note.createdAt)}</span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="max-w-[130px] truncate text-[10px] font-medium text-slate-300">{note.authorName}</span>
          {note.fileUrl ? (
            <a
              href={note.fileUrl}
              target="_blank"
              rel="noreferrer"
              download={note.fileName || undefined}
              onClick={onDownload}
              aria-label={`Download notes: ${note.title}`}
              title="Download notes"
              className="flex items-center gap-1 text-[10px] text-slate-500 transition hover:text-sky-300"
            >
              <Download className="h-3 w-3 text-sky-400" />{note.downloadsCount}
            </a>
          ) : (
            <span className="flex items-center gap-1 text-[10px] text-slate-500" title="No file attached">
              <Download className="h-3 w-3 text-slate-600" />{note.downloadsCount}
            </span>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onPreview} className="secondary-button flex-1">View details</button>
          {canManage && (
            <>
              <button type="button" onClick={onEdit} className="icon-button" aria-label={`Edit ${note.title}`}><Pencil className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={onDelete} disabled={isPending} className="icon-button icon-button-danger" aria-label={`Delete ${note.title}`}>
                {isPending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
