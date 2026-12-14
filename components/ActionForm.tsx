"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "./toast";

/**
 * A <form> for a server action that returns an error string or nothing.
 * Shows a toast either way, can reset itself, and can ask "are you sure?" first.
 */
export function ActionForm({
  action,
  success,
  confirm,
  reset = false,
  className,
  children,
}: {
  action: (form: FormData) => Promise<string | void>;
  success: string;
  confirm?: string;
  reset?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);

  async function run(form: FormData) {
    if (confirm && !window.confirm(confirm)) return;
    try {
      const error = await action(form);
      if (error) return toast(error, { kind: "error" });
      toast(success);
      if (reset) ref.current?.reset();
    } catch {
      toast("Something went wrong. Try again.", { kind: "error" });
    }
  }

  return (
    <form ref={ref} action={run} className={className}>
      {children}
    </form>
  );
}

/** A submit button that shows "…" and disables itself while the action runs. */
export function SubmitButton({
  children,
  className = "btn",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending ? "…" : children}
    </button>
  );
}
