// Admin route protection, enforced on the server on every request.
//
// - No session  -> /login
// - Signed in but not in admin_users (am_i_admin() RPC) -> /login?error=not-admin
// - Signed-in admin visiting /login -> / (dashboard)
// The session lives in cookies (see src/lib/supabase.ts), so the
// middleware can read it. The admin_* data RPCs re-check is_admin()
// server-side on every call, so this middleware is the UX gate and the
// RPCs are the real enforcement.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "./lib/env";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === "/login";

  let supabase;
  try {
    const { url, anonKey } = getSupabasePublicConfig();
    supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    });
  } catch {
    // Env not configured: let the login page show the configuration error.
    if (!isLoginPage) {
      return NextResponse.redirect(new URL("/login?error=config", request.url));
    }
    return response;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (!isLoginPage) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return response;
  }

  const { data: isAdmin, error: adminError } = await supabase.rpc(
    "am_i_admin",
  );
  if (adminError || !isAdmin) {
    if (!isLoginPage) {
      return NextResponse.redirect(
        new URL("/login?error=not-admin", request.url),
      );
    }
    // Already on /login: let the page show the not-admin error.
    return response;
  }

  if (isLoginPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
