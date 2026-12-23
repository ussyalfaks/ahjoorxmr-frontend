import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function isMaintenanceModeEnabled() {
  return process.env.NEXT_PUBLIC_MAINTENANCE_MODE === "true";
}

function isAllowedDuringMaintenance(pathname: string) {
  if (pathname === "/" || pathname === "/maintenance") return true;
  if (pathname === "/status" || pathname.startsWith("/status/")) return true;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/health") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/manifest.webmanifest"
  ) {
    return true;
  }
  // Allow static files (images, fonts, etc.) so the maintenance/landing pages render correctly.
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return true;
  return false;
}

export function middleware(request: NextRequest) {
  if (!isMaintenanceModeEnabled()) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (isAllowedDuringMaintenance(pathname)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/maintenance";
  url.search = "";
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
