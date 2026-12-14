import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · Group Hub" };

/*
 * Shown for any unknown URL. Static on purpose (no cookies, no database),
 * so it's prerendered and always instant.
 * The button goes to /login: logged-in users are forwarded from there to Today.
 */
export default function NotFound() {
  return (
    <div className="notfound">
      <svg className="lost-bot" viewBox="0 0 120 120" aria-hidden="true">
        {/* question mark floating above */}
        <text x="84" y="24" className="qmark">?</text>
        {/* antenna, a bit bent */}
        <path d="M60 30 Q60 22 66 18" fill="none" stroke="var(--bot)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="67" cy="16" r="5" fill="var(--bot)" />
        {/* ears */}
        <rect x="20" y="52" width="8" height="20" rx="4" fill="var(--bot)" />
        <rect x="92" y="52" width="8" height="20" rx="4" fill="var(--bot)" />
        {/* head, tilted */}
        <g transform="rotate(-6 60 62)">
          <rect x="28" y="30" width="64" height="64" rx="20" fill="var(--bot)" />
          <rect x="37" y="46" width="46" height="22" rx="11" fill="var(--bot-ink)" />
          {/* confused eyes: one round, one squint */}
          <circle cx="50" cy="57" r="5" fill="var(--bot)" />
          <path d="M65 57h10" stroke="var(--bot)" strokeWidth="4" strokeLinecap="round" />
          {/* wobbly mouth */}
          <path d="M47 80q6-5 13 0t13 0" fill="none" stroke="var(--bot-ink)" strokeWidth="4" strokeLinecap="round" />
        </g>
        {/* shadow */}
        <ellipse cx="60" cy="112" rx="30" ry="4" className="bot-shadow" />
      </svg>

      <p className="code">404</p>
      <h1>This page went untested</h1>
      <p className="muted">
        We couldn’t find what you were looking for. The link may be old, or the page has moved.
      </p>

      <Link href="/login" className="btn notfound-btn">
        ← Back to login
      </Link>
    </div>
  );
}
