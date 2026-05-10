import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getClientIp } from "@/lib/security/request";

export async function requireApiUser(request: NextRequest): Promise<{
  userId: string | null;
  ip: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return {
    userId: user?.id ?? null,
    ip: getClientIp(request),
  };
}
