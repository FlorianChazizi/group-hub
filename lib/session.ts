// Shared by lib/auth.ts and proxy.ts. No database or next/headers imports here,
// so the proxy stays small.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "session";
export const SESSION_DAYS = 30;

const MAX_AGE = 60 * 60 * 24 * SESSION_DAYS;

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is missing in .env");
  return new TextEncoder().encode(secret);
}

export function signSession(userId: string) {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key());
}

export async function verifySession(token: string) {
  try {
    const { payload } = await jwtVerify(token, key());
    return { userId: payload.userId as string, issuedAt: payload.iat ?? 0 };
  } catch {
    return null; // expired or tampered
  }
}

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
};
