import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export const COOKIE_NAME = "erp_session";
const SESSION_HOURS = 8;
const key = new TextEncoder().encode(process.env.SESSION_SECRET);

/** data = { userId, name, role } where role is ADMIN | TEACHER | STUDENT | PARENT */
export async function createSession(data) {
  const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  const token = await new SignJWT({ ...data })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key);

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function readSession() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE_NAME);
}

/** Use in any protected server component or action. Optionally restrict by role, e.g. ["ADMIN"]. */
export const requireSession = cache(async (roles) => {
  const session = await readSession();
  if (!session) redirect("/login");
  if (roles && !roles.includes(session.role)) redirect("/dashboard");
  return session;
});
