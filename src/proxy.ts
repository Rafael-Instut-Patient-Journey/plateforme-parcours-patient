import { NextResponse, type NextRequest } from "next/server"

// Vérification « optimiste » : sans cookie de session, inutile d'aller plus
// loin, on renvoie vers la connexion. La vraie vérification (signature,
// expiration, rôle lu en base) est faite par chaque layout protégé.
const SESSION_COOKIE = "engagement_session"
const PROTECTED = ["/portail", "/coordination", "/admin"]

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    if (!request.cookies.get(SESSION_COOKIE)?.value) {
      return NextResponse.redirect(new URL("/connexion", request.url))
    }
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/portail/:path*", "/coordination/:path*", "/admin/:path*"],
}
