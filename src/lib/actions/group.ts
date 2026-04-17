"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

export async function createGroup(name: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  const { data: group, error } = await supabase
    .from("groups")
    .insert({ name, created_by: user.id })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await supabase
    .from("group_members")
    .insert({ group_id: group.id, user_id: user.id, role: "owner" });

  const locale = await getLocale();
  redirect({ href: `/groups/${group.id}`, locale });
}

export async function joinGroup(inviteCode: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  const { data: groupId, error } = await supabase.rpc(
    "join_group_by_invite",
    { p_invite_code: inviteCode }
  );

  if (error) {
    if (error.message.includes("Invalid invite code")) {
      return { error: "Invalid invite code" };
    }
    if (error.code === "23505") return { error: "Already a member" };
    return { error: error.message };
  }

  const locale = await getLocale();
  redirect({ href: `/groups/${groupId}`, locale });
}

export async function leaveGroup(groupId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  await supabase
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", user.id);

  const locale = await getLocale();
  redirect({ href: "/groups", locale });
}
