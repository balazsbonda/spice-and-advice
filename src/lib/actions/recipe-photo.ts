"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { isSafePublicHttpUrl } from "@/lib/security/url-guard";
import {
  detectImageMimeFromBytes,
  type SupportedImageMime,
} from "@/lib/security/image-signature";
import { buildRecipePath } from "@/lib/recipes/paths";

const BUCKET = "recipe-images";
const MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "gif", "heic", "avif"]);

function extensionFromMime(mime: SupportedImageMime): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "image/heic") return "heic";
  if (mime === "image/avif") return "avif";
  return "jpg";
}

function extensionFromFile(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && ALLOWED_EXT.has(fromName)) return fromName === "jpeg" ? "jpg" : fromName;
  const mime = file.type.toLowerCase();
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "image/heic" || mime === "image/heif") return "heic";
  return "jpg";
}

const IMAGE_FETCH_UA = "SpiceAndAdvice/1.0 ImageImport";
const FETCH_TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 5;
type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/** Strip query when inferring extension from pathname. */
function extensionFromUrlPath(imageUrl: string): string | null {
  try {
    const pathname = new URL(imageUrl).pathname;
    const ext = pathname.split(".").pop()?.toLowerCase();
    if (ext && ALLOWED_EXT.has(ext === "jpeg" ? "jpg" : ext)) {
      return ext === "jpeg" ? "jpg" : ext;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function mimeToExtension(mimeRaw: string): string | null {
  const mime = mimeRaw.split(";")[0].trim().toLowerCase();
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "image/avif") return "avif";
  if (mime === "image/heic" || mime === "image/heif") return "heic";
  return null;
}

/** Download a remote image and attach as primary recipe photo (same storage path pattern as uploads). */
export async function downloadAndStoreRecipePrimaryFromUrl(
  supabase: SupabaseServerClient,
  userId: string,
  recipeId: string,
  imageUrl: string
): Promise<{ success: true } | { success: false; error: string }> {
  const trimmed = imageUrl.trim();
  if (!trimmed || !(await isSafePublicHttpUrl(trimmed, { requireHttps: true }))) {
    return { success: false, error: "Invalid image URL" };
  }

  const { data: recipe, error: recipeErr } = await supabase
    .from("recipes")
    .select("id, title, created_by")
    .eq("id", recipeId)
    .single();

  if (recipeErr || !recipe || recipe.created_by !== userId) {
    return { success: false, error: "Not allowed" };
  }

  let currentUrl = trimmed;
  let response: Response | undefined;
  let redirects = 0;

  while (true) {
    if (!(await isSafePublicHttpUrl(currentUrl, { requireHttps: true }))) {
      return { success: false, error: "Invalid image URL" };
    }

    response = await fetch(currentUrl, {
      headers: {
        Accept: "image/*",
        "User-Agent": IMAGE_FETCH_UA,
      },
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (response.status >= 300 && response.status < 400) {
      if (redirects >= MAX_REDIRECTS) {
        return { success: false, error: "Too many redirects" };
      }
      redirects += 1;
      const loc = response.headers.get("location");
      if (!loc) return { success: false, error: "Redirect without location" };
      try {
        currentUrl = new URL(loc, currentUrl).href;
      } catch {
        return { success: false, error: "Invalid redirect URL" };
      }
      continue;
    }

    if (!response.ok) {
      return { success: false, error: `Failed to fetch image (${response.status})` };
    }
    break;
  }

  const lenHeader = response.headers.get("content-length");
  if (lenHeader) {
    const n = parseInt(lenHeader, 10);
    if (!Number.isFinite(n) || n > MAX_BYTES) {
      return { success: false, error: "Image too large" };
    }
  }

  const mimeHeader = response.headers.get("content-type") ?? "";
  const mimeLc = mimeHeader.split(";")[0].trim().toLowerCase();
  let ext = mimeToExtension(mimeHeader);
  if (
    !ext &&
    (mimeLc === "" || mimeLc === "application/octet-stream" || mimeLc === "binary/octet-stream")
  ) {
    ext = extensionFromUrlPath(currentUrl);
  }
  if (!ext) {
    return { success: false, error: "Unsupported image type" };
  }

  const buf = Buffer.from(await response.arrayBuffer());
  if (buf.length > MAX_BYTES) {
    return { success: false, error: "Image too large" };
  }
  if (buf.length === 0) {
    return { success: false, error: "Empty image" };
  }
  const detectedMime = detectImageMimeFromBytes(buf);
  if (!detectedMime) {
    return { success: false, error: "Unsupported image type" };
  }
  const detectedExt = extensionFromMime(detectedMime);
  if (!ext) {
    ext = detectedExt;
  } else if (ext !== detectedExt && !(ext === "jpg" && detectedExt === "jpg")) {
    ext = detectedExt;
  }

  const objectPath = `${userId}/${recipeId}/${crypto.randomUUID()}.${ext}`;

  const { error: upErr } = await supabase.storage.from(BUCKET).upload(objectPath, buf, {
    contentType:
      detectedMime ||
      mimeHeader.split(";")[0].trim() ||
      (ext === "jpg" ? "image/jpeg" : `image/${ext}`),
    upsert: false,
  });

  if (upErr) {
    return { success: false, error: upErr.message };
  }

  const { data: oldRows } = await supabase
    .from("recipe_images")
    .select("storage_path")
    .eq("recipe_id", recipeId);

  if (oldRows?.length) {
    const paths = oldRows.map((r: { storage_path: string }) => r.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from(BUCKET).remove(paths);
    }
    await supabase.from("recipe_images").delete().eq("recipe_id", recipeId);
  }

  const { error: insErr } = await supabase.from("recipe_images").insert({
    recipe_id: recipeId,
    storage_path: objectPath,
    is_primary: true,
  });

  if (insErr) {
    await supabase.storage.from(BUCKET).remove([objectPath]);
    return { success: false, error: insErr.message };
  }

  revalidatePath(buildRecipePath(recipeId, recipe.title));
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/recipes");
  return { success: true };
}

export type RecipePhotoResult =
  | { success: true }
  | { success: false; error: string };

export async function uploadRecipePrimaryPhoto(
  recipeId: string,
  formData: FormData
): Promise<RecipePhotoResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: recipe, error: recipeErr } = await supabase
    .from("recipes")
    .select("id, title, created_by")
    .eq("id", recipeId)
    .single();

  if (recipeErr || !recipe) {
    return { success: false, error: "Recipe not found" };
  }
  if (recipe.created_by !== user.id) {
    return { success: false, error: "Not allowed" };
  }

  const file = formData.get("photo");
  if (!file || !(file instanceof File)) {
    return { success: false, error: "No file uploaded" };
  }
  if (!file.type.startsWith("image/")) {
    return { success: false, error: "File must be an image" };
  }
  if (file.size > MAX_BYTES) {
    return { success: false, error: "Image must be 5 MB or smaller" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromBytes(buffer);
  if (!detectedMime) {
    return { success: false, error: "Unsupported image type" };
  }
  const ext = extensionFromMime(detectedMime) || extensionFromFile(file);
  const objectPath = `${user.id}/${recipeId}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(objectPath, buffer, {
    contentType: detectedMime || file.type || `image/${ext}`,
    upsert: false,
  });

  if (upErr) {
    return { success: false, error: upErr.message };
  }

  const { data: oldRows } = await supabase
    .from("recipe_images")
    .select("storage_path")
    .eq("recipe_id", recipeId);

  if (oldRows?.length) {
    const paths = oldRows.map((r) => r.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from(BUCKET).remove(paths);
    }
    await supabase.from("recipe_images").delete().eq("recipe_id", recipeId);
  }

  const { error: insErr } = await supabase.from("recipe_images").insert({
    recipe_id: recipeId,
    storage_path: objectPath,
    is_primary: true,
  });

  if (insErr) {
    await supabase.storage.from(BUCKET).remove([objectPath]);
    return { success: false, error: insErr.message };
  }

  revalidatePath(buildRecipePath(recipeId, recipe.title));
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/recipes");
  return { success: true };
}

export async function removeRecipePrimaryPhoto(
  recipeId: string
): Promise<RecipePhotoResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: recipe, error: recipeErr } = await supabase
    .from("recipes")
    .select("id, title, created_by")
    .eq("id", recipeId)
    .single();

  if (recipeErr || !recipe || recipe.created_by !== user.id) {
    return { success: false, error: "Not allowed" };
  }

  const { data: rows } = await supabase
    .from("recipe_images")
    .select("storage_path")
    .eq("recipe_id", recipeId);

  if (rows?.length) {
    const paths = rows.map((r) => r.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from(BUCKET).remove(paths);
    }
    await supabase.from("recipe_images").delete().eq("recipe_id", recipeId);
  }

  revalidatePath(buildRecipePath(recipeId, recipe.title));
  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/recipes");
  return { success: true };
}
