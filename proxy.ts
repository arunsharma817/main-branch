// Next.js 16: this file is proxy.ts and exports `proxy`.
// Next.js 15: rename the file to middleware.ts and the function to `middleware`.
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const key = new TextEncoder().encode(process.env.SESSION_SECRET);

export async function proxy(req: NextRequest) {
  const token = req.cookies.get("erp_session")?.value;
  let valid = false;
  if (token) {
    try {
      await jwtVerify(token, key, { algorithms: ["HS256"] });
      valid = true;
    } catch {}
  }

  const { pathname } = req.nextUrl;
  if (!valid && pathname.startsWith("/dashboard")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (valid && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/login"] };
