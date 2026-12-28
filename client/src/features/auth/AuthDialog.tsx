import type { FormEvent } from "react";
import { KeyRound, LoaderCircle, UserPlus, X } from "lucide-react";
import { Field } from "../../components/Field";
import { useDialog } from "../../hooks/useDialog";

export type AuthMode = "login" | "register";

export function AuthDialog({
  mode,
  error,
  isSubmitting,
  onClose,
  onModeChange,
  onSubmit,
}: {
  mode: AuthMode;
  error: string;
  isSubmitting: boolean;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;
  onSubmit: (name: string, email: string, password: string) => Promise<void>;
}) {
  useDialog(() => {
    if (!isSubmitting) onClose();
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    void onSubmit(
      String(formData.get("name") || ""),
      String(formData.get("email") || ""),
      String(formData.get("password") || ""),
    );
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-panel max-w-md" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title">
        <div className="flex items-start justify-between border-b border-slate-800 px-5 py-4 sm:px-6">
          <div>
            <h2 id="auth-dialog-title" className="font-display text-lg font-semibold text-white">{mode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p className="mt-1 text-[11px] text-slate-400">{mode === "login" ? "Sign in to upload and download study notes." : "Create an account to upload and download study notes."}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close sign-in form"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
          {mode === "register" && (
            <Field label="Full name" required>
              <input name="name" required minLength={2} maxLength={80} autoComplete="name" placeholder="Your name" />
            </Field>
          )}
          <Field label="Email" required>
            <input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" />
          </Field>
          <Field label="Password" required hint={mode === "register" ? "Use at least 8 characters." : undefined}>
            <input name="password" type="password" required minLength={mode === "register" ? 8 : undefined} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Enter your password" />
          </Field>
          <button type="submit" className="primary-button w-full" disabled={isSubmitting}>
            {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : mode === "login" ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {isSubmitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
          <p className="text-center text-xs text-slate-400">
            {mode === "login" ? "New to StudyMate?" : "Already have an account?"}{" "}
            <button type="button" className="font-semibold text-sky-300 hover:text-sky-200" onClick={() => onModeChange(mode === "login" ? "register" : "login")}>
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
