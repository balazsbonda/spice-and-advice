"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "@/i18n/navigation";
import { Loader2, LogOut } from "lucide-react";

export default function ProfilePage() {
  const t = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [displayName, setDisplayName] = useState("");
  const [language, setLanguage] = useState("en");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setEmail(user.email ?? "");
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name, language")
          .eq("id", user.id)
          .single();

        if (profile) {
          setDisplayName(profile.display_name ?? "");
          setLanguage(profile.language ?? "en");
        }
      }
    }

    loadProfile();
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);

    startTransition(async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        await supabase
          .from("profiles")
          .update({
            display_name: displayName,
            language,
          })
          .eq("id", user.id);

        setSaved(true);

        if (language !== window.location.pathname.split("/")[1]) {
          router.push("/profile", { locale: language as "en" | "hu" });
        }
      }
    });
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <h1 className="text-2xl font-bold">{t("profile.title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("profile.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label>{t("auth.email")}</Label>
              <Input value={email} disabled />
            </div>

            <div className="space-y-2">
              <Label htmlFor="displayName">
                {t("profile.displayName")}
              </Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>{t("profile.language")}</Label>
              <div className="flex gap-2">
                {(["en", "hu"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-full px-4 py-1.5 text-sm border transition-colors ${
                      language === lang
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-input hover:bg-accent"
                    }`}
                  >
                    {t(`profile.languages.${lang}`)}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("common.save")}
            </Button>

            {saved && (
              <p className="text-sm text-green-600 text-center">
                {t("common.save")} ✓
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      <Button
        variant="outline"
        className="w-full"
        onClick={handleSignOut}
      >
        <LogOut className="h-4 w-4 mr-2" />
        {t("auth.signOut")}
      </Button>
    </div>
  );
}
