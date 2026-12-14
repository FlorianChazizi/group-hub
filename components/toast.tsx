"use client";

import { useEffect, useState } from "react";

type Toast = { id: number; message: string; kind: "ok" | "error"; undo?: () => void };

const EVENT = "gh-toast";

/** Show a toast from any client component: toast("Saved"), toast("Oops", { kind: "error" }). */
export function toast(message: string, opts: { kind?: "ok" | "error"; undo?: () => void } = {}) {
  window.dispatchEvent(
    new CustomEvent<Toast>(EVENT, {
      detail: { id: Date.now() + Math.random(), message, kind: opts.kind ?? "ok", undo: opts.undo },
    }),
  );
}

/** Rendered once in the layout. Shows the latest toast above the tab bar for 4 seconds. */
export function Toaster() {
  const [current, setCurrent] = useState<Toast | null>(null);

  useEffect(() => {
    const onToast = (e: Event) => setCurrent((e as CustomEvent<Toast>).detail);
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setCurrent(null), current.undo ? 5000 : 3000);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;
  return (
    <div className={`toast ${current.kind}`} role="status" key={current.id}>
      <span>{current.message}</span>
      {current.undo && (
        <button
          type="button"
          className="link"
          onClick={() => {
            current.undo?.();
            setCurrent(null);
          }}
        >
          Undo
        </button>
      )}
    </div>
  );
}
