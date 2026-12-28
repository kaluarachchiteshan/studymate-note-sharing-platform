import type { ReactNode } from "react";

export function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label className="form-field">
      <span>{label}{required && <span className="ml-1 text-rose-300">*</span>}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
