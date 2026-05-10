"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Link, getPathname } from "@/i18n/navigation";
import { leaveGroup } from "@/lib/actions/group";
import { buildRecipePath } from "@/lib/recipes/paths";
import { Copy, Check, Users, LogOut, BookOpen } from "lucide-react";

interface GroupDetailViewProps {
  group: {
    id: string;
    name: string;
    invite_code: string;
    created_by: string;
    created_at: string;
  };
  members: Array<{
    user_id: string;
    role: string;
    joined_at: string;
    profiles: { display_name: string | null } | { display_name: string | null }[] | null;
  }>;
  shares: Array<{
    recipe_id: string;
    shared_at: string;
    recipes: { id: string; title: string; description: string | null; servings: number } | { id: string; title: string; description: string | null; servings: number }[] | null;
  }>;
}

export function GroupDetailView({ group, members, shares }: GroupDetailViewProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  function copyInviteCode() {
    navigator.clipboard.writeText(group.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function copyJoinLink() {
    const code = encodeURIComponent(group.invite_code);
    const path = getPathname({
      locale,
      href: `/groups/join/${code}`,
    });
    const url = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(url);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-headline-small text-on-surface">{group.name}</h1>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t("groups.inviteLink")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded bg-muted px-3 py-2 text-sm font-mono break-all">
              {group.invite_code}
            </code>
            <Button variant="outline" size="icon" onClick={copyInviteCode} title={t("groups.copyLink")}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <Button variant="secondary" className="w-full" size="sm" onClick={copyJoinLink}>
            {linkCopied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
            {linkCopied ? t("groups.joinLinkCopied") : t("groups.copyJoinLink")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            {t("groups.members")} ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {members.map((m) => {
            const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
            return (
              <div key={m.user_id} className="flex items-center justify-between text-sm">
                <span>{profile?.display_name ?? "User"}</span>
                <span className="text-xs text-muted-foreground">{m.role}</span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            {t("groups.sharedRecipes")} ({shares.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {shares.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">
              {t("groups.noSharedRecipesYet")}
            </p>
          ) : (
            <div className="space-y-2">
              {shares.map((s) => {
                const recipe = Array.isArray(s.recipes) ? s.recipes[0] : s.recipes;
                return recipe ? (
                  <Link key={s.recipe_id} href={buildRecipePath(recipe.id, recipe.title)}>
                    <div className="rounded-md border p-3 hover:bg-accent transition-colors">
                      <p className="font-medium text-sm">{recipe.title}</p>
                      {recipe.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1">{recipe.description}</p>
                      )}
                    </div>
                  </Link>
                ) : null;
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Separator />

      <Button
        variant="outline"
        className="w-full text-destructive"
        onClick={() => leaveGroup(group.id)}
      >
        <LogOut className="h-4 w-4 mr-2" />
        {t("groups.leaveGroup")}
      </Button>
    </div>
  );
}
