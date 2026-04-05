import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Clock, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface RecipeCardProps {
  id: string;
  title: string;
  description?: string | null;
  servings: number;
  prepTimeMinutes?: number | null;
  cookTimeMinutes?: number | null;
  imagePath?: string | null;
}

export function RecipeCard({
  id,
  title,
  description,
  servings,
  prepTimeMinutes,
  cookTimeMinutes,
  imagePath,
}: RecipeCardProps) {
  const t = useTranslations("recipes");
  const totalTime =
    (prepTimeMinutes ?? 0) + (cookTimeMinutes ?? 0) || null;

  return (
    <Link href={`/recipes/${id}`}>
      <Card className="overflow-hidden transition-shadow hover:shadow-md active:shadow-sm">
        {imagePath && (
          <div className="aspect-video w-full overflow-hidden bg-muted">
            <img
              src={imagePath}
              alt={title}
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <CardContent className="p-4">
          <h3 className="font-semibold text-base line-clamp-1">{title}</h3>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
              {description}
            </p>
          )}
          <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {servings} {t("servings").toLowerCase()}
            </span>
            {totalTime && (
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {totalTime} {t("minutes")}
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
