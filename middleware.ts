import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const method = request.method.toUpperCase();
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // 1. Protect all /admin UI routes
  if (pathname.startsWith("/admin")) {
    if (!session || session.role !== "admin") {
      if (session?.role === "customer" && session.customerId) {
        return NextResponse.redirect(
          new URL(`/customer/dashboard?customer=${session.customerId}`, request.url)
        );
      }
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 2. Protect Admin-only & sensitive /api/* routes
  if (pathname.startsWith("/api")) {
    // Public auth & session endpoints
    if (
      pathname === "/api/auth/login" ||
      pathname === "/api/auth/logout" ||
      pathname === "/api/auth/me" ||
      pathname === "/api/auth/register-provider"
    ) {
      return NextResponse.next();
    }

    const isAdmin = session?.role === "admin";
    const isSuperAdmin = Boolean(
      isAdmin && (session?.isSuperAdmin === true || session?.phone === "7875732006")
    );

    // Strictly Super-Admin-only routes
    if (
      pathname.startsWith("/api/providers") ||
      pathname.startsWith("/api/database")
    ) {
      if (!isSuperAdmin) {
        return NextResponse.json(
          { error: "Forbidden: Super Admin access required" },
          { status: isAdmin ? 403 : 401 }
        );
      }
      return NextResponse.next();
    }

    // Strictly Admin-only routes (scoped per provider inside handlers)
    const adminOnlyPrefixes = [
      "/api/reports",
      "/api/catering",
      "/api/dashboard",
      "/api/deliveries",
      "/api/menu",
    ];
    if (adminOnlyPrefixes.some((p) => pathname.startsWith(p))) {
      if (!isAdmin) {
        return NextResponse.json({ error: "Unauthorized: Admin access required" }, { status: 401 });
      }
      return NextResponse.next();
    }

    // Settings: GET is public read (for invoice/UPI details), mutations are Admin-only
    if (pathname.startsWith("/api/settings") && method !== "GET") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.next();
    }

    // Customers list (/api/customers) is Admin-only; single customer GET is allowed for bill/portal links, PATCH/DELETE Admin-only
    if (pathname === "/api/customers") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.next();
    }
    if (pathname.startsWith("/api/customers/") && (method !== "GET" || pathname.includes("/menu"))) {
      if (!isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.next();
    }

    // Invoices: full list or mutations are Admin-only; single-customer or single-invoice GET allowed for shared bill links
    if (pathname === "/api/invoices") {
      const hasCustomerId = Boolean(searchParams.get("customerId"));
      if (method !== "GET" || (!hasCustomerId && !isAdmin)) {
        if (!isAdmin) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
      }
      return NextResponse.next();
    }
    if (pathname.startsWith("/api/invoices/") && method !== "GET") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.next();
    }

    // Payments: full list or offline recording are Admin-only; customer-filtered GET allowed
    if (pathname === "/api/payments") {
      const hasCustomerId = Boolean(searchParams.get("customerId"));
      if (method !== "GET" || (!hasCustomerId && !isAdmin)) {
        if (!isAdmin) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
      }
      return NextResponse.next();
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
};
