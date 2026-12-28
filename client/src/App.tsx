import { useCallback, useEffect, useState } from "react";
import { BookOpen, ClipboardList, FileText, GraduationCap, Layers3, LogIn, LogOut, Menu, Sparkles, Tags, X } from "lucide-react";
import { ErrorAlert, SuccessNotice } from "./components/Alert";
import { AuthDialog, type AuthMode } from "./features/auth/AuthDialog";
import NoteRequests from "./features/noteRequests/NoteRequests";
import NotesPage, { type LibraryStats } from "./features/notes/NotesPage";
import StudyGroups from "./features/studyGroups/StudyGroups";
import { fetchCurrentUser, signIn, signOut, signUp } from "./lib/api";
import { errorMessage } from "./lib/format";
import type { AuthUser } from "./lib/types";

type Section = "notes" | "groups" | "requests";

const sections: { id: Section; label: string; badge?: string; icon: typeof BookOpen }[] = [
  { id: "notes", label: "Note-Sharing Hub", icon: BookOpen },
  { id: "groups", label: "Study Groups", badge: "Open", icon: Layers3 },
  { id: "requests", label: "Note Requests", badge: "Public", icon: ClipboardList },
];

function sectionFromHash(): Section {
  const hash = window.location.hash.replace("#", "");
  return hash === "groups" || hash === "requests" ? hash : "notes";
}

export default function App() {
  const [activeSection, setActiveSection] = useState<Section>(sectionFromHash);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [stats, setStats] = useState<LibraryStats>({ total: 0, subjects: 0 });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authDialogMode, setAuthDialogMode] = useState<AuthMode | null>(null);
  const [authError, setAuthError] = useState("");
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [appError, setAppError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (active) setAppError(errorMessage(error, "Could not check your sign-in status."));
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep the selected section in the URL so refresh and back/forward work.
  useEffect(() => {
    const handleHashChange = () => setActiveSection(sectionFromHash());
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!isMobileSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileSidebarOpen]);

  const openAuth = useCallback((mode: AuthMode) => {
    setAuthError("");
    setAuthDialogMode(mode);
  }, []);

  const navigate = (section: Section) => {
    setActiveSection(section);
    setIsMobileSidebarOpen(false);
    window.history.replaceState(null, "", section === "notes" ? window.location.pathname : `#${section}`);
  };

  const handleAuthSubmit = async (name: string, email: string, password: string) => {
    setIsAuthSubmitting(true);
    setAuthError("");
    try {
      const signedInUser = authDialogMode === "register" ? await signUp(name, email, password) : await signIn(email, password);
      setUser(signedInUser);
      setAuthDialogMode(null);
      setNotice(`Welcome, ${signedInUser.name}!`);
    } catch (error) {
      setAuthError(errorMessage(error, "Could not sign in. Please try again."));
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setAppError("");
    try {
      await signOut();
      setUser(null);
      setNotice("You have signed out.");
    } catch (error) {
      setAppError(errorMessage(error, "Could not sign out. Please try again."));
    }
  };

  return (
    <div className="min-h-screen text-slate-100">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#080d18]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label={isMobileSidebarOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMobileSidebarOpen}
            aria-controls="study-notes-sidebar"
            onClick={() => setIsMobileSidebarOpen((open) => !open)}
          >
            {isMobileSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <button type="button" onClick={() => navigate("notes")} className="flex items-center gap-3 text-left" aria-label="StudyMate Hub home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-950/50">
              <GraduationCap className="h-6 w-6 text-white" />
            </span>
            <span>
              <span className="block font-display text-lg font-bold tracking-tight text-white">StudyMate <span className="text-sky-400">Hub</span></span>
              <span className="hidden text-[10px] font-medium tracking-wide text-slate-500 sm:block">NOTES & PEER LEARNING</span>
            </span>
          </button>
          <div className="header-marquee" aria-hidden="true">
            <span>LEARN TODAY, LEAD TOMORROW</span>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <span className="hidden max-w-[150px] truncate text-xs text-slate-300 md:block" title={user.email}>{user.name}</span>
                <button type="button" onClick={() => void handleSignOut()} className="secondary-button" aria-label="Sign out">
                  <LogOut className="h-3.5 w-3.5" /><span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <button type="button" onClick={() => openAuth("login")} className="secondary-button">
                <LogIn className="h-3.5 w-3.5" />Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        {isMobileSidebarOpen && (
          <button
            type="button"
            className="fixed inset-x-0 bottom-0 top-[72px] z-30 bg-slate-950/70 lg:hidden"
            aria-label="Close navigation menu"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
        )}
        <aside
          id="study-notes-sidebar"
          aria-label="Main navigation"
          className={`${
            isMobileSidebarOpen
              ? "fixed bottom-0 left-0 top-[72px] z-40 block w-[min(85vw,300px)] overflow-y-auto border-r border-slate-800 bg-[#080d18] px-4 py-8 shadow-2xl"
              : "hidden"
          } shrink-0 lg:sticky lg:bottom-auto lg:left-auto lg:top-[72px] lg:z-20 lg:block lg:h-[calc(100vh-72px)] lg:w-[250px] lg:overflow-y-auto lg:border-r lg:border-slate-800/70 lg:bg-transparent lg:px-4 lg:py-8 lg:shadow-none`}
        >
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">Workspace</p>
          <nav>
            {sections.map(({ id, label, badge, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-item w-full text-left ${activeSection === id ? "nav-item-active" : ""}`}
                onClick={() => navigate(id)}
                aria-current={activeSection === id ? "page" : undefined}
              >
                <Icon className="h-4 w-4" />
                {label}
                <span className="ml-auto rounded-md bg-sky-400/15 px-1.5 py-0.5 text-[10px] text-sky-300">{badge ?? stats.total}</span>
              </button>
            ))}
          </nav>

          <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Library overview
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="flex items-center gap-2"><FileText className="h-3.5 w-3.5 text-sky-300" /> Total notes</span>
                <span className="font-mono font-semibold text-slate-200">{stats.total}</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span className="flex items-center gap-2"><Tags className="h-3.5 w-3.5 text-violet-300" /> Subjects</span>
                <span className="font-mono font-semibold text-slate-200">{stats.subjects}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-sky-500/15 bg-gradient-to-br from-sky-950/45 to-indigo-950/30 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-white"><GraduationCap className="h-4 w-4 text-sky-300" /> Learn together</p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">Share a helpful course resource and make revision easier for your classmates.</p>
          </div>
        </aside>

        <main id="main-content" className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-9">
          <div className="mx-auto max-w-[1120px] space-y-6">
            {appError && <ErrorAlert>{appError}</ErrorAlert>}
            {notice && <SuccessNotice>{notice}</SuccessNotice>}

            {activeSection === "groups" ? (
              <StudyGroups user={user} onRequireAuth={() => openAuth("login")} />
            ) : activeSection === "requests" ? (
              <NoteRequests user={user} onRequireAuth={() => openAuth("register")} />
            ) : (
              <NotesPage user={user} onRequireAuth={openAuth} onStatsChange={setStats} />
            )}

            <footer className="border-t border-slate-800/70 py-5 text-center text-[10px] text-slate-600">
              StudyMate Hub · Share notes, study together · © {new Date().getFullYear()}
            </footer>
          </div>
        </main>
      </div>

      {authDialogMode && (
        <AuthDialog
          key={authDialogMode}
          mode={authDialogMode}
          error={authError}
          isSubmitting={isAuthSubmitting}
          onClose={() => setAuthDialogMode(null)}
          onModeChange={openAuth}
          onSubmit={handleAuthSubmit}
        />
      )}
    </div>
  );
}
