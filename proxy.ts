import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, cookieOptions, signSession, verifySession } from "@/lib/session";

/*
 * Rolling login: on any visit, if the session is older than a day, issue a fresh
 * 30-day one. Members who open the app at least once a month are never logged out.
 */
export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return response;

  const session = await verifySession(token);
  if (!session) return response;

  const ageSeconds = Date.now() / 1000 - session.issuedAt;
  if (ageSeconds > 60 * 60 * 24) {
    response.cookies.set(SESSION_COOKIE, await signSession(session.userId), cookieOptions);
  }
  return response;
}

export const config = {
  // pages only: skip static files, images and Next internals
  matcher: [
    "/((?!_next/static|_next/image|api/|sw\\.js|manifest\\.webmanifest|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)",
  ],
};
