import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * React-cached server-side user id lookup. Avoids calling `auth.getUser()`
 * multiple times per request (layout + page both need the current user).
 */
export const getCurrentUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
});
