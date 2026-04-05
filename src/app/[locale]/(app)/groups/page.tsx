import { useTranslations } from "next-intl";
import { Users } from "lucide-react";

export default function GroupsPage() {
  return <GroupsView />;
}

function GroupsView() {
  const t = useTranslations("groups");

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <h1 className="text-2xl font-bold mb-6">{t("title")}</h1>
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <Users className="h-12 w-12 text-muted-foreground" />
        <p className="text-muted-foreground">{t("noGroups")}</p>
      </div>
    </div>
  );
}
