import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { decideAccess } from "@/modules/auth/roles";

/**
 * Layer 1 of the RBAC (PLAN.md §5): an optimistic check per space, based on
 * the session cookie. Pages and services check again (layers 2 and 3).
 */
export const proxy = auth((req) => {
  const { pathname, search } = req.nextUrl;
  const decision = decideAccess(pathname, search, req.auth?.user?.role);

  switch (decision.type) {
    case "redirect":
      return NextResponse.redirect(new URL(decision.to, req.url));
    case "forbidden":
      return NextResponse.rewrite(new URL("/acces-refuse", req.url), { status: 403 });
    default:
      return NextResponse.next();
  }
});

export const config = {
  matcher: [
    "/login",
    "/patient/:path*",
    "/soignant/:path*",
    "/coordination/:path*",
    "/secretariat/:path*",
  ],
};
