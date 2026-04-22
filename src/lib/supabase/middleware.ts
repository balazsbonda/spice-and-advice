import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Paths where we don't need Supabase to refresh the session. Static assets,
 * public marketing pages, locale redirects, and the auth callback route don't
 * need a per-request `auth.getUser()` round trip.
 */
const SKIP_AUTH_REFRESH_PREFIXES = [
  "/_next",
  "/_vercel",
  "/api/public",
  "/favicon",
  "/manifest",
  "/icon-",
  "/apple-touch-icon",
];

/**
 * Minimum interval (ms) between Supabase session refreshes per client. Limits
 * `auth.getUser()` calls which previously ran on every navigation (very slow
 * on mobile). The token itself is still validated client-side + on the server
 * action when it matters.
 */
const REFRESH_COOLDOWN_MS = 60_000;
const REFRESH_COOKIE = "sa-auth-refresh";

function shouldSkipAuthRefresh(pathname: string): boolean {
  return SKIP_AUTH_REFRESH_PREFIXES.some((p) => pathname.startsWith(p));
}

function recentlyRefreshed(request: NextRequest): boolean {
  const raw = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!raw) return false;
  const ts = Number(raw);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts < REFRESH_COOLDOWN_MS;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (
    shouldSkipAuthRefresh(request.nextUrl.pathname) ||
    recentlyRefreshed(request)
  ) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  await supabase.auth.getUser();

  supabaseResponse.cookies.set(REFRESH_COOKIE, String(Date.now()), {
    path: "/",
    httpOnly: false,
    sameSite: "lax",
    maxAge: Math.ceil(REFRESH_COOLDOWN_MS / 1000),
  });

  return supabaseResponse;
}
