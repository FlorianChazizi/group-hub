import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { SESSION_COOKIE, cookieOptions, signSession, verifySession } from "./session";

export async function startSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, await signSession(userId), cookieOptions);
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/*
 * React's cache() = "run once per request". The layout and the page both ask
 * "who is logged in?" and now share one answer instead of querying twice.
 */
const readSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? verifySession(token) : null;
});

/** Full user from the database (name, email). Shared per request. */
export const getUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  return db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true },
  });
});

/** For server actions (writes): confirms the user still exists in the database. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Admin-only pages and actions. Checks the role in the DATABASE every time
 * (never trusts the cookie), so removing someone's admin role takes effect at once.
 * Non-admins get a plain 404: they can't tell the page exists.
 */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") notFound();
  return user;
}

/**
 * For pages (reads): only checks the signed cookie, no database trip,
 * so the page can start its own queries right away.
 */
export async function requireUserId() {
  const session = await readSession();
  if (!session) redirect("/login");
  return session.userId;
}

// "YYYY-MM-DD" in the group's time zone
export function toDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.APP_TIMEZONE || "UTC",
  }).format(date);
}

export function today() {
  return toDay(new Date());
}

// The last n days as "YYYY-MM-DD", oldest first, ending with `lastDay`.
export function lastDays(lastDay: string, n: number) {
  const end = new Date(lastDay + "T00:00:00Z");
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - (n - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}
