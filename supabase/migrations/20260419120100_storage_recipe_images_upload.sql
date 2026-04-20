-- Storage policies for authenticated uploads to bucket `recipe-images`.
-- Paths must start with the user id (see src/lib/actions/recipe-photo.ts).
-- Run only if uploads fail with "new row violates row-level security policy" on storage.objects.
-- Replace bucket name if yours differs.

INSERT INTO storage.buckets (id, name, public)
VALUES ('recipe-images', 'recipe-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "recipe_images_upload_own_folder" ON storage.objects;
CREATE POLICY "recipe_images_upload_own_folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'recipe-images'
  AND split_part(name, '/', 1) = auth.uid()::text
);

DROP POLICY IF EXISTS "recipe_images_update_own_folder" ON storage.objects;
CREATE POLICY "recipe_images_update_own_folder"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND split_part(name, '/', 1) = auth.uid()::text
);

DROP POLICY IF EXISTS "recipe_images_delete_own_folder" ON storage.objects;
CREATE POLICY "recipe_images_delete_own_folder"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND split_part(name, '/', 1) = auth.uid()::text
);
