import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, cookieOptions, signSession, verifySession } from "./session";

export async function startSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, await signSession(userId), cookieOptions);
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifySession(token);
  if (!session) return null;
  return db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true },
  });
}

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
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
