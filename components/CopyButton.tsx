"use client";

import { useState } from "react";

/** Copies text to the clipboard, e.g. all tester emails for the Play Console. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" className="btn small secondary" onClick={copy} disabled={!text}>
      {copied ? "Copied ✓" : label}
    </button>
  );
}
