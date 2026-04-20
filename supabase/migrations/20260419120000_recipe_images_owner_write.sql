-- Allow recipe owners to manage recipe_images rows (upload/remove thumbnail).
-- Apply in Supabase SQL Editor if migrations are not auto-run.
-- Prerequisite: public.recipe_images exists with recipe_id, storage_path, is_primary.

ALTER TABLE public.recipe_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recipe_images_insert_owner" ON public.recipe_images;
CREATE POLICY "recipe_images_insert_owner" ON public.recipe_images
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id AND r.created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "recipe_images_update_owner" ON public.recipe_images;
CREATE POLICY "recipe_images_update_owner" ON public.recipe_images
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id AND r.created_by = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id AND r.created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "recipe_images_delete_owner" ON public.recipe_images;
CREATE POLICY "recipe_images_delete_owner" ON public.recipe_images
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes r
      WHERE r.id = recipe_id AND r.created_by = auth.uid()
    )
  );
