"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { joinGroup } from "@/lib/actions/group";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Loader2, Users } from "lucide-react";

export function JoinGroupClient({ inviteCode }: { inviteCode: string }) {
  const t = useTranslations();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleJoin() {
    setError(null);
    startTransition(async () => {
      const result = await joinGroup(inviteCode);
      if (result?.error) {
        if (result.error === "Invalid invite code") {
          setError(t("groups.joinInvalidCode"));
        } else if (result.error === "Already a member") {
          setError(t("groups.joinAlreadyMember"));
        } else {
          setError(result.error);
        }
      }
    });
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/groups">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">{t("groups.joinFromLink")}</h1>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            {t("groups.inviteLink")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <code className="block rounded bg-muted px-3 py-2 text-sm font-mono break-all">
            {inviteCode}
          </code>
          <p className="text-sm text-muted-foreground">
            {t("groups.joinFromLinkHint")}
          </p>
          {error && (
            <p
              className="text-sm text-destructive"
              role="alert"
              data-testid="join-group-error"
            >
              {error}
            </p>
          )}
          <Button
            className="w-full"
            onClick={handleJoin}
            disabled={isPending}
            data-testid="join-group-submit"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : null}
            {t("groups.joinGroup")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
