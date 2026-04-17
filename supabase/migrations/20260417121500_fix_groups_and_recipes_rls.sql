-- Fix RLS so authenticated users can create groups and read their own recipes.
-- Apply in Supabase SQL editor or: supabase db push / migration run.
-- Safe to re-run: drops named policies before recreating.

-- ---------------------------------------------------------------------------
-- groups
-- ---------------------------------------------------------------------------
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "groups_insert_own" ON public.groups;
CREATE POLICY "groups_insert_own" ON public.groups
  FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

-- ---------------------------------------------------------------------------
-- group_members (creator adds self as owner)
-- ---------------------------------------------------------------------------
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "group_members_insert_self" ON public.group_members;
CREATE POLICY "group_members_insert_self" ON public.group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- recipes: owner read (fixes 404 on /recipes/:id when SELECT lacked owner rule).
-- Other SELECT policies (e.g. shared via groups) stay as you already defined them.
-- ---------------------------------------------------------------------------
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recipes_select_own" ON public.recipes;
CREATE POLICY "recipes_select_own" ON public.recipes
  FOR SELECT
  TO authenticated
  USING (created_by = auth.uid());
