import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return <HomePageContent params={params} />;
}

async function HomePageContent({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect({ href: "/recipes", locale });
  }

  return <HomeView />;
}

function HomeView() {
  const t = useTranslations();

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="flex flex-col items-center gap-6 text-center max-w-sm">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <UtensilsCrossed className="h-10 w-10" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("home.welcome")}
        </h1>
        <p className="text-muted-foreground text-lg">{t("home.subtitle")}</p>
        <div className="flex flex-col gap-3 w-full mt-4">
          <Link href="/auth/login">
            <Button className="w-full" size="lg">
              {t("auth.signIn")}
            </Button>
          </Link>
          <Link href="/auth/signup">
            <Button variant="outline" className="w-full" size="lg">
              {t("auth.signUp")}
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
