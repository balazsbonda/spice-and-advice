"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "@/i18n/navigation";
import { Loader2, LogOut, User, Lock, Check } from "lucide-react";

export default function ProfilePage() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [displayName, setDisplayName] = useState("");
  const [language, setLanguage] = useState("en");
  /** Only navigate locales after save when the user changed language in this session. */
  const [languageTouched, setLanguageTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setEmail(user.email ?? "");
        setHasPassword(user.app_metadata?.provider === "email");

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
        setTimeout(() => setSaved(false), 3000);

        if (languageTouched && language !== locale) {
          router.push("/profile", { locale: language as "en" | "hu" });
        }
      }
    });
  }

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword !== confirmNewPassword) {
      setPasswordError(t("auth.passwordMismatch"));
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError(t("auth.passwordTooShort"));
      return;
    }

    setPasswordLoading(true);
    const supabase = createClient();

    if (hasPassword) {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });

      if (verifyError) {
        setPasswordError(t("auth.currentPasswordWrong"));
        setPasswordLoading(false);
        return;
      }
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setPasswordLoading(false);

    if (error) {
      setPasswordError(error.message);
    } else {
      setPasswordSaved(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setHasPassword(true);
      setTimeout(() => setPasswordSaved(false), 3000);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const passwordTitle = hasPassword
    ? t("profile.changePassword")
    : t("profile.setPassword");
  const passwordHint = hasPassword
    ? t("profile.changePasswordHint")
    : t("profile.setPasswordHint");

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <h1 className="text-2xl font-bold">{t("profile.title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4" />
            {t("profile.accountInfo")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label>{t("auth.email")}</Label>
              <Input value={email} disabled className="bg-muted" />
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
                    onClick={() => {
                      setLanguage(lang);
                      setLanguageTouched(true);
                    }}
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

            <Button
              type="submit"
              className="w-full"
              disabled={isPending}
              data-testid="profile-account-save"
            >
              {isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : saved ? (
                <Check className="mr-2 h-4 w-4" />
              ) : null}
              {saved ? t("profile.saved") : t("common.save")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4" />
            {passwordTitle}
          </CardTitle>
          <CardDescription>{passwordHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            {hasPassword && (
              <div className="space-y-2">
                <Label htmlFor="currentPassword">
                  {t("profile.currentPassword")}
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="newPassword">
                {t("profile.newPassword")}
              </Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder={t("auth.passwordHint")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmNewPassword">
                {t("auth.confirmPassword")}
              </Label>
              <Input
                id="confirmNewPassword"
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
              />
            </div>

            {passwordError && (
              <p className="text-sm text-destructive">{passwordError}</p>
            )}

            <Button
              type="submit"
              variant="outline"
              className="w-full"
              disabled={passwordLoading}
            >
              {passwordLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : passwordSaved ? (
                <Check className="mr-2 h-4 w-4" />
              ) : null}
              {passwordSaved ? t("profile.passwordChanged") : passwordTitle}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Separator />

      <Button
        variant="outline"
        className="w-full text-destructive"
        onClick={handleSignOut}
      >
        <LogOut className="h-4 w-4 mr-2" />
        {t("auth.signOut")}
      </Button>
    </div>
  );
}
