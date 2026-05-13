-- Phase 2 introduced a fourth source_type (`handwriting_import`) in the TypeScript
-- type but the DB CHECK was never updated. Every handwriting save was rejected
-- with `recipes_source_type_check` and the action silently returned an error.
-- This migration extends the allowed values; existing rows are unaffected.

alter table public.recipes
  drop constraint if exists recipes_source_type_check;

alter table public.recipes
  add constraint recipes_source_type_check
  check (source_type = any (array['manual'::text, 'url_import'::text, 'photo_import'::text, 'handwriting_import'::text]));
