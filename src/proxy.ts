import { NextRequest, NextResponse } from "next/server";
import {
  isAdminPortalRole,
  isAdminRole,
  isPlantReviewerRole,
} from "@/constants/roles";

const AUTH_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

const ADMIN_PREFIX = "/admin";

const PLANT_REVIEWER_ALLOWED_PREFIXES = [
  "/admin/plant-matches",
  "/admin/netps",
  "/admin/chatbot",
  "/admin/edit-profile",
];

function isPlantReviewerAllowedPath(pathname: string): boolean {
  return PLANT_REVIEWER_ALLOWED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const role = request.cookies.get("role")?.value;

  const isAuthRoute = AUTH_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  const isAdminRoute = pathname.startsWith(ADMIN_PREFIX);

  /**
   * Protect Admin Routes
   */
  if (isAdminRoute) {
    if (!role) {
      return NextResponse.redirect(
        new URL("/login", request.url)
      );
    }

    if (!isAdminPortalRole(role)) {
      return NextResponse.redirect(
        new URL("/", request.url)
      );
    }

    if (isPlantReviewerRole(role) && !isPlantReviewerAllowedPath(pathname)) {
      return NextResponse.redirect(
        new URL("/admin/plant-matches", request.url)
      );
    }

    return NextResponse.next();
  }

  /**
   * Admin / Plant Reviewer should NEVER access ecommerce pages
   */
  if (
    isAdminPortalRole(role) &&
    !isAdminRoute &&
    !isAuthRoute
  ) {
    return NextResponse.redirect(
      new URL(
        isAdminRole(role) ? "/admin" : "/admin/plant-matches",
        request.url
      )
    );
  }

  /**
   * Logged-in users shouldn't access login/register pages
   */
  if (role && isAuthRoute) {
    if (isAdminRole(role)) {
      return NextResponse.redirect(
        new URL("/admin", request.url)
      );
    }

    if (isPlantReviewerRole(role)) {
      return NextResponse.redirect(
        new URL("/admin/plant-matches", request.url)
      );
    }

    return NextResponse.redirect(
      new URL("/", request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next|favicon.ico|assets|.*\\..*).*)",
  ],
};