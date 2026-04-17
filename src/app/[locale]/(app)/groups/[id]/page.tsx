import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { GroupDetailView } from "@/components/group-detail-view";

function dedup<T>(items: T[], keyFn: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: group } = await supabase
    .from("groups")
    .select("id, name, invite_code, created_by, created_at")
    .eq("id", id)
    .single();

  if (!group) notFound();

  const { data: rawMembers } = await supabase
    .from("group_members")
    .select("user_id, role, joined_at, profiles(display_name)")
    .eq("group_id", id);

  const { data: rawShares } = await supabase
    .from("recipe_shares")
    .select("recipe_id, shared_at, recipes(id, title, description, servings)")
    .eq("group_id", id)
    .order("shared_at", { ascending: false });

  const members = dedup(rawMembers ?? [], (m) => m.user_id);
  const shares = dedup(rawShares ?? [], (s) => s.recipe_id);

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <GroupDetailView
        group={group}
        members={members}
        shares={shares}
      />
    </div>
  );
}
