"use client";

import { useOptimistic, useTransition } from "react";
import { setTested } from "@/app/actions";
import { toast } from "./toast";

/**
 * "Open ↗" + "Tested today" for one app.
 * Opening the app marks it as tested automatically (with Undo in the toast),
 * so most people never need the second button.
 */
export function TestControls({
  projectId,
  url,
  tested,
  count,
}: {
  projectId: string;
  url: string;
  tested: boolean;
  count: number;
}) {
  const [, startTransition] = useTransition();
  // Reducer form: always applied to the LATEST state, so a later Undo works correctly.
  const [state, apply] = useOptimistic({ tested, count }, (cur, value: boolean) =>
    cur.tested === value ? cur : { tested: value, count: cur.count + (value ? 1 : -1) },
  );

  function set(value: boolean) {
    startTransition(async () => {
      apply(value);
      await setTested(projectId, value); // idempotent on the server
    });
  }

  function open() {
    window.open(url, "_blank", "noopener");
    if (!state.tested) {
      set(true);
      toast("Marked as tested today", { undo: () => set(false) });
    }
  }

  return (
    <div className="app-actions">
      <button type="button" className="btn small" onClick={open}>
        Open app ↗
      </button>
      <button
        type="button"
        onClick={() => set(!state.tested)}
        aria-pressed={state.tested}
        className={`toggle test ${state.tested ? "on" : ""}`}
      >
        <span>{state.tested ? "✓ Tested" : "Tested today"}</span>
        <span className="count" title="Testers today">
          {state.count}
        </span>
      </button>
    </div>
  );
}
