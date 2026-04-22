import { redirect } from "@/i18n/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getLocale } from "next-intl/server";
import { getCurrentUserId } from "@/lib/auth/get-user-id";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const userId = await getCurrentUserId();

  if (!userId) {
    const locale = await getLocale();
    redirect({ href: "/auth/login", locale });
  }

  return <AppShell>{children}</AppShell>;
}
