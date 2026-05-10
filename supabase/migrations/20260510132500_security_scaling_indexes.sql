-- Security + 100-user readiness: index hot access paths used by browse/detail/share queries.

create index if not exists recipes_created_by_idx
  on public.recipes (created_by);

create index if not exists recipes_updated_at_desc_idx
  on public.recipes (updated_at desc);

create index if not exists recipe_sections_recipe_id_sort_idx
  on public.recipe_sections (recipe_id, sort_order);

create index if not exists recipe_ingredients_section_sort_idx
  on public.recipe_ingredients (section_id, sort_order);

create index if not exists recipe_steps_section_step_idx
  on public.recipe_steps (section_id, step_number);

create index if not exists recipe_images_recipe_id_primary_idx
  on public.recipe_images (recipe_id, is_primary);

create index if not exists recipe_shares_recipe_group_idx
  on public.recipe_shares (recipe_id, group_id);

create index if not exists recipe_shares_group_shared_at_idx
  on public.recipe_shares (group_id, shared_at desc);

create index if not exists group_members_group_user_idx
  on public.group_members (group_id, user_id);

create index if not exists recipe_categories_recipe_id_idx
  on public.recipe_categories (recipe_id);
