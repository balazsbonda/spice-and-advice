/**
 * End-to-end smoke test for /api/recipe-improve via the running dev server.
 *
 * Steps:
 *   1. Log in to Supabase with the E2E credentials in .env.local (password grant).
 *   2. Find a recipe owned by that user.
 *   3. POST /api/recipe-improve with a Cookie that mirrors @supabase/ssr's
 *      session storage so the server can rehydrate the session.
 *
 * Usage (from repo root):
 *   AI_PROVIDER=bedrock AWS_PROFILE=claude AWS_REGION=us-west-2 \
 *     npx tsx scripts/smoke-route.mts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvLocal() {
  const env: Record<string, string> = {};
  const path = resolve(process.cwd(), ".env.local");
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, "");
    env[key] = value;
  }
  return env;
}

const env = loadEnvLocal();
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const E2E_EMAIL = env.E2E_EMAIL;
const E2E_PASSWORD = env.E2E_PASSWORD;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

if (!SUPABASE_URL || !SUPABASE_ANON || !E2E_EMAIL || !E2E_PASSWORD) {
  console.error(
    "[smoke-route] missing one of NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY / E2E_EMAIL / E2E_PASSWORD",
  );
  process.exit(2);
}

interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  expires_in: number;
  token_type: string;
  user: { id: string };
}

async function login(): Promise<SupabaseSession> {
  const res = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: E2E_EMAIL, password: E2E_PASSWORD }),
    },
  );
  if (!res.ok) {
    throw new Error(`login failed: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as SupabaseSession;
}

interface RecipeRow {
  id: string;
  title: string;
}

async function findRecipe(token: string): Promise<RecipeRow | null> {
  const url = `${SUPABASE_URL}/rest/v1/recipes?select=id,title&limit=1`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error(`list recipes failed: ${res.status} ${await res.text()}`);
  }
  const rows = (await res.json()) as RecipeRow[];
  return rows[0] ?? null;
}

/**
 * Build the Cookie header @supabase/ssr expects.
 * Modern @supabase/ssr stores the entire session JSON under
 * `sb-<project-ref>-auth-token`, base64-prefixed.
 */
function buildCookie(session: SupabaseSession): string {
  const ref = new URL(SUPABASE_URL).host.split(".")[0];
  const cookieName = `sb-${ref}-auth-token`;
  const payload = {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    expires_in: session.expires_in,
    token_type: session.token_type,
    user: session.user,
  };
  const value = `base64-${Buffer.from(JSON.stringify(payload)).toString("base64")}`;
  return `${cookieName}=${value}`;
}

async function main() {
  console.log(`[smoke-route] logging in as ${E2E_EMAIL}`);
  const session = await login();
  console.log(`[smoke-route] userId=${session.user.id}`);

  const recipe = await findRecipe(session.access_token);
  if (!recipe) {
    console.error(
      "[smoke-route] no recipes visible to this user; cannot test /api/recipe-improve",
    );
    process.exit(3);
  }
  console.log(
    `[smoke-route] using recipe id=${recipe.id} title=${JSON.stringify(recipe.title)}`,
  );

  const cookie = buildCookie(session);
  const start = Date.now();
  const res = await fetch(`${APP_URL}/api/recipe-improve`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ recipeId: recipe.id }),
  });
  const elapsed = Date.now() - start;
  const text = await res.text();
  console.log(`[smoke-route] status=${res.status} elapsedMs=${elapsed}`);
  console.log(text.length > 1200 ? `${text.slice(0, 1200)}...[truncated]` : text);

  if (!res.ok) process.exit(4);
}

main().catch((err) => {
  console.error("[smoke-route] FAILED:", err?.message ?? err);
  process.exit(1);
});
