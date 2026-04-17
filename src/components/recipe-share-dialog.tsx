"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { shareRecipe, unshareRecipe } from "@/lib/actions/recipe";
import { Share2, Check, Loader2, Users, X } from "lucide-react";

interface Group {
  group_id: string;
  groups: { id: string; name: string };
}

interface RecipeShareDialogProps {
  recipeId: string;
  initialShares: Array<{ group_id: string }>;
  onClose: () => void;
}

export function RecipeShareDialog({
  recipeId,
  initialShares,
  onClose,
}: RecipeShareDialogProps) {
  const t = useTranslations();
  const [groups, setGroups] = useState<Group[]>([]);
  const [sharedGroupIds, setSharedGroupIds] = useState<Set<string>>(
    new Set(initialShares.map((s) => s.group_id))
  );
  const [isPending, startTransition] = useTransition();
  const [pendingGroupId, setPendingGroupId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("group_members")
      .select("group_id, groups(id, name)")
      .then(({ data }) => {
        if (data) {
          const seen = new Set<string>();
          const unique = (data as unknown as Group[]).filter((gm) => {
            if (seen.has(gm.group_id)) return false;
            seen.add(gm.group_id);
            return true;
          });
          setGroups(unique);
        }
      });
  }, []);

  function handleToggle(groupId: string) {
    setPendingGroupId(groupId);
    const isShared = sharedGroupIds.has(groupId);

    startTransition(async () => {
      if (isShared) {
        const result = await unshareRecipe(recipeId, groupId);
        if (!result?.error) {
          setSharedGroupIds((prev) => {
            const next = new Set(prev);
            next.delete(groupId);
            return next;
          });
        }
      } else {
        const result = await shareRecipe(recipeId, groupId);
        if (!result?.error) {
          setSharedGroupIds((prev) => new Set(prev).add(groupId));
        }
      }
      setPendingGroupId(null);
    });
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Share2 className="h-4 w-4" />
            {t("recipes.shareToGroup")}
          </CardTitle>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">
            {t("recipes.noGroupsToShare")}
          </p>
        ) : (
          <div className="space-y-2">
            {groups.map((gm) => {
              const isShared = sharedGroupIds.has(gm.group_id);
              const isLoading = isPending && pendingGroupId === gm.group_id;
              return (
                <button
                  key={gm.group_id}
                  onClick={() => handleToggle(gm.group_id)}
                  disabled={isPending}
                  className={`flex w-full items-center justify-between rounded-md border p-3 text-left transition-colors ${
                    isShared
                      ? "border-primary bg-primary/5"
                      : "hover:bg-accent"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    {gm.groups.name}
                  </span>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isShared ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
