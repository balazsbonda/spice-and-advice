import createIntlMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { updateSession } from "./lib/supabase/middleware";
import { type NextRequest } from "next/server";

const intlMiddleware = createIntlMiddleware(routing);

export default async function proxy(request: NextRequest) {
  await updateSession(request);

  // Skip i18n for the auth callback route (no locale prefix needed)
  if (request.nextUrl.pathname.startsWith("/auth/callback")) {
    return;
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
