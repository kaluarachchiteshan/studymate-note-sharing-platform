import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { AlertCircle, ArrowDownWideNarrow, BookOpen, ChevronDown, LoaderCircle, Plus, Search, Sparkles, X } from "lucide-react";
import { ErrorAlert, SuccessNotice } from "../../components/Alert";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { createNote, deleteNote, fetchNotes, fetchSubjects, recordNoteDownload, updateNote } from "../../lib/api";
import { errorMessage } from "../../lib/format";
import type { AuthUser, NoteFilters, NoteInput, StudyNote, SubjectSummary } from "../../lib/types";
import type { AuthMode } from "../auth/AuthDialog";
import { NoteCard } from "./NoteCard";
import { NoteDetails } from "./NoteDetails";
import { NoteEditor } from "./NoteEditor";
import { NOTES_PAGE_SIZE } from "./noteConstants";

export interface LibraryStats {
  total: number;
  subjects: number;
}

export default function NotesPage({
  user,
  onRequireAuth,
  onStatsChange,
}: {
  user: AuthUser | null;
  onRequireAuth: (mode: AuthMode) => void;
  onStatsChange: (stats: LibraryStats) => void;
}) {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [subject, setSubject] = useState("All");
  const [sortBy, setSortBy] = useState<NoteFilters["sortBy"]>("recent");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [editorNote, setEditorNote] = useState<StudyNote | null | "new">(null);
  const [detailNote, setDetailNote] = useState<StudyNote | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const requestId = useRef(0);

  const search = useDebouncedValue(searchInput, 300);
  const filters = useMemo<NoteFilters>(() => ({ search, subject, sortBy }), [search, subject, sortBy]);

  const loadSubjects = useCallback(async () => {
    try {
      const result = await fetchSubjects();
      setSubjects(result);
      onStatsChange({ total: result.reduce((sum, item) => sum + item.count, 0), subjects: result.length });
    } catch {
      // The subject list is a convenience; the notes list reports connection errors.
    }
  }, [onStatsChange]);

  /** Loads the first page for the current filters, replacing the list. */
  const loadNotes = useCallback(async (signal?: AbortSignal) => {
    const current = ++requestId.current;
    setIsLoading(true);
    setLoadError("");
    try {
      const result = await fetchNotes(filters, 1, NOTES_PAGE_SIZE, signal);
      if (current !== requestId.current) return;
      setNotes(result.data);
      setTotal(result.meta.total);
      setHasMore(result.meta.hasMore);
      setPage(1);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (current === requestId.current) setLoadError(errorMessage(error, "Could not load study notes."));
    } finally {
      if (current === requestId.current) setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    void loadNotes(controller.signal);
    return () => controller.abort();
  }, [loadNotes]);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const loadMore = async () => {
    setIsLoadingMore(true);
    setLoadError("");
    try {
      const result = await fetchNotes(filters, page + 1, NOTES_PAGE_SIZE);
      setNotes((current) => {
        const seen = new Set(current.map((note) => note._id));
        return [...current, ...result.data.filter((note) => !seen.has(note._id))];
      });
      setTotal(result.meta.total);
      setHasMore(result.meta.hasMore);
      setPage(result.meta.page);
    } catch (error) {
      setLoadError(errorMessage(error, "Could not load more notes."));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const refresh = async () => {
    await Promise.all([loadNotes(), loadSubjects()]);
  };

  const subjectChips = useMemo(() => {
    const names = subjects.map((item) => item.subject);
    if (subject !== "All" && !names.includes(subject)) names.unshift(subject);
    return ["All", ...names];
  }, [subjects, subject]);

  const openCreateForm = () => {
    setActionError("");
    if (!user) {
      onRequireAuth("register");
      return;
    }
    setEditorNote("new");
  };

  const openEditForm = (note: StudyNote) => {
    if (note.authorId !== user?.id) return;
    setActionError("");
    setEditorNote(note);
    setDetailNote(null);
  };

  const handleSave = async (input: NoteInput) => {
    setPendingId(editorNote === "new" ? "new" : editorNote?._id || "");
    setActionError("");
    try {
      if (editorNote === "new") {
        await createNote(input);
        setNotice("Study note shared.");
      } else if (editorNote) {
        await updateNote(editorNote._id, input);
        setNotice("Study note updated.");
      }
      setEditorNote(null);
      await refresh();
    } finally {
      setPendingId("");
    }
  };

  const handleDelete = async (note: StudyNote) => {
    if (!window.confirm(`Delete "${note.title}"? This action cannot be undone.`)) return;

    setPendingId(note._id);
    setActionError("");
    try {
      await deleteNote(note._id);
      setNotice("Study note deleted.");
      if (detailNote?._id === note._id) setDetailNote(null);
      await refresh();
    } catch (error) {
      setActionError(errorMessage(error, "Could not delete this note."));
    } finally {
      setPendingId("");
    }
  };

  const handleDownload = async (note: StudyNote, event: MouseEvent<HTMLAnchorElement>) => {
    if (!user) {
      event.preventDefault();
      onRequireAuth("login");
      return;
    }

    setActionError("");
    try {
      const { downloadsCount } = await recordNoteDownload(note._id);
      setNotes((current) => current.map((item) => (item._id === note._id ? { ...item, downloadsCount } : item)));
      setDetailNote((current) => (current?._id === note._id ? { ...current, downloadsCount } : current));
    } catch (error) {
      setActionError(errorMessage(error, "Could not record this download."));
    }
  };

  return (
    <>
      <section className="hero-panel">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-sky-400/20 bg-sky-400/[0.08] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300">
            <Sparkles className="h-3 w-3" /> Your course library
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[30px]">A better way to study together.</h1>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-400 sm:text-sm">Discover class notes, find a useful explanation, or share what helped you learn.</p>
        </div>
        <div className="hero-decoration" aria-hidden="true"><BookOpen className="h-20 w-20" /></div>
      </section>

      {actionError && <ErrorAlert>{actionError}</ErrorAlert>}
      {notice && <SuccessNotice>{notice}</SuccessNotice>}

      <section className="panel space-y-4" aria-label="Study note filters">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="search-field flex-1">
            <Search className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="sr-only">Search notes</span>
            <input
              type="search"
              value={searchInput}
              maxLength={120}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by title, subject, course code, or tag..."
            />
            {searchInput && <button type="button" onClick={() => setSearchInput("")} aria-label="Clear search"><X className="h-4 w-4" /></button>}
          </label>
          <label className="select-field">
            <ArrowDownWideNarrow className="h-4 w-4 shrink-0 text-sky-300" />
            <span className="sr-only">Sort notes</span>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value as NoteFilters["sortBy"])}>
              <option value="recent">Recently added</option>
              <option value="popular">Most popular</option>
              <option value="downloads">Most downloaded</option>
              <option value="title">Title A-Z</option>
            </select>
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          </label>
        </div>

        <div className="flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap">
          <span className="mr-1 shrink-0 text-[11px] font-medium text-slate-500">Subject</span>
          {subjectChips.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSubject(item)}
              className={`filter-chip ${subject === item ? "filter-chip-active" : ""}`}
              aria-pressed={subject === item}
            >
              {item}
            </button>
          ))}
          <span className="ml-auto hidden shrink-0 text-[11px] text-slate-500 sm:inline">{total} {total === 1 ? "note" : "notes"}</span>
        </div>
      </section>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Study notes</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">Browse and manage shared learning resources</p>
        </div>
        <button type="button" onClick={openCreateForm} className="primary-button"><Plus className="h-4 w-4" /> Share a note</button>
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border border-rose-500/25 bg-rose-950/30 p-5 text-sm text-rose-200">
          <div className="flex items-center gap-2 font-semibold"><AlertCircle className="h-4 w-4" /> Couldn’t load the notes</div>
          <p className="mt-2 text-xs text-rose-200/75">{loadError}</p>
          <button type="button" className="mt-3 text-xs font-semibold underline" onClick={() => void refresh()}>Try again</button>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading notes">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50" />)}
        </div>
      ) : notes.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {notes.map((note) => (
              <NoteCard
                key={note._id}
                note={note}
                canManage={note.authorId === user?.id}
                isPending={pendingId === note._id}
                onPreview={() => setDetailNote(note)}
                onEdit={() => openEditForm(note)}
                onDelete={() => void handleDelete(note)}
                onDownload={(event) => void handleDownload(note, event)}
              />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <button type="button" className="secondary-button px-5" disabled={isLoadingMore} onClick={() => void loadMore()}>
                {isLoadingMore && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {isLoadingMore ? "Loading..." : `Load more (${total - notes.length} remaining)`}
              </button>
            </div>
          )}
        </>
      ) : !loadError ? (
        <div className="empty-state">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-slate-400"><BookOpen className="h-6 w-6" /></span>
          <h3 className="mt-4 font-display text-base font-semibold text-white">No notes match those filters</h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">Try another search or subject, or share the first note for this course.</p>
          <button type="button" onClick={openCreateForm} className="primary-button mt-5"><Plus className="h-4 w-4" /> Share a note</button>
        </div>
      ) : null}

      {editorNote && (
        <NoteEditor
          key={editorNote === "new" ? "new-note" : editorNote._id}
          note={editorNote === "new" ? null : editorNote}
          isSaving={Boolean(pendingId)}
          onClose={() => setEditorNote(null)}
          onSave={handleSave}
        />
      )}
      {detailNote && (
        <NoteDetails
          note={detailNote}
          canManage={detailNote.authorId === user?.id}
          onClose={() => setDetailNote(null)}
          onEdit={() => openEditForm(detailNote)}
          onDelete={() => void handleDelete(detailNote)}
          onDownload={(event) => void handleDownload(detailNote, event)}
          isDeleting={pendingId === detailNote._id}
        />
      )}
    </>
  );
}
