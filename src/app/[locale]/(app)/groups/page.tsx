"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { createGroup, joinGroup } from "@/lib/actions/group";
import { Link } from "@/i18n/navigation";
import { Plus, Users, LogIn, Loader2 } from "lucide-react";

interface Group {
  group_id: string;
  role: string;
  groups: {
    id: string;
    name: string;
    invite_code: string;
    created_at: string;
  };
}

export default function GroupsPage() {
  const t = useTranslations();
  const [groups, setGroups] = useState<Group[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadGroups = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("group_members")
      .select("group_id, role, groups(id, name, invite_code, created_at)")
      .order("joined_at", { ascending: false });

    if (data) {
      const seen = new Set<string>();
      const unique = (data as unknown as Group[]).filter((gm) => {
        if (seen.has(gm.group_id)) return false;
        seen.add(gm.group_id);
        return true;
      });
      setGroups(unique);
    }
  }, []);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- initial list load from Supabase */
    void loadGroups();
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [loadGroups]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createGroup(newGroupName);
      if (result?.error) setError(result.error);
    });
  }

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await joinGroup(inviteCode);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("groups.title")}</h1>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => { setShowJoin(!showJoin); setShowCreate(false); }}>
            <LogIn className="h-4 w-4 mr-1" />
            {t("groups.joinGroup")}
          </Button>
          <Button
            size="sm"
            data-testid="groups-toggle-create"
            onClick={() => {
              setShowCreate(!showCreate);
              setShowJoin(false);
            }}
          >
            <Plus className="h-4 w-4 mr-1" />
            {t("groups.newGroup")}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {showCreate && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={handleCreate} className="flex gap-2">
              <Input
                placeholder={t("groups.newGroup")}
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                required
                autoFocus
                data-testid="groups-new-name-input"
              />
              <Button
                type="submit"
                disabled={isPending}
                data-testid="groups-create-submit"
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {showJoin && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={handleJoin} className="space-y-3">
              <div className="space-y-2">
                <Label>{t("groups.inviteLink")}</Label>
                <Input
                  placeholder="abc123def456"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("groups.joinGroup")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <Users className="h-12 w-12 text-muted-foreground" />
          <p className="text-muted-foreground">{t("groups.noGroups")}</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {groups.map((gm) => (
            <Link key={gm.group_id} href={`/groups/${gm.group_id}`}>
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <p className="font-medium">{gm.groups.name}</p>
                    <p className="text-xs text-muted-foreground">{gm.role}</p>
                  </div>
                  <Users className="h-5 w-5 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
