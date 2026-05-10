import { memo } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BookOpen, Clock, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { buildRecipePath } from "@/lib/recipes/paths";

export type RecipeCardVariant = "comfortable" | "compact" | "grid";

interface RecipeCardProps {
  id: string;
  title: string;
  description?: string | null;
  servings: number;
  prepTimeMinutes?: number | null;
  cookTimeMinutes?: number | null;
  imagePath?: string | null;
  /** Optional short label (e.g. "Shared") shown on the card */
  badge?: string | null;
  /** comfortable = large card; compact = dense row; grid = small tile for multi-column */
  variant?: RecipeCardVariant;
}

function RecipeCardImpl({
  id,
  title,
  description,
  servings,
  prepTimeMinutes,
  cookTimeMinutes,
  imagePath,
  badge,
  variant = "comfortable",
}: RecipeCardProps) {
  const t = useTranslations("recipes");
  const totalTime =
    (prepTimeMinutes ?? 0) + (cookTimeMinutes ?? 0) || null;
  const recipeHref = buildRecipePath(id, title);

  if (variant === "compact") {
    return (
      <Link
        href={recipeHref}
        prefetch={false}
        className="ui-transition block rounded-xl border border-outline-variant/80 bg-card text-card-foreground shadow-sm hover:border-outline/90 hover:bg-primary-container/25 active:bg-primary-container/35"
      >
        <div className="flex gap-3 p-2.5 sm:p-3">
          <div
            className={cn(
              "relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-muted sm:h-16 sm:w-16",
              !imagePath && "flex items-center justify-center"
            )}
          >
            {imagePath ? (
              <Image
                src={imagePath}
                alt=""
                fill
                sizes="64px"
                className="object-cover"
              />
            ) : (
              <BookOpen className="h-6 w-6 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1 py-0.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium text-sm leading-snug line-clamp-2 sm:text-base sm:line-clamp-1">
                {title}
              </h3>
              {badge ? (
                <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-secondary-foreground">
                  {badge}
                </span>
              ) : null}
            </div>
            {description ? (
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground sm:line-clamp-2">
                {description}
              </p>
            ) : null}
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground sm:text-xs">
              <span className="flex items-center gap-1">
                <Users className="h-3 w-3 shrink-0" />
                {servings} {t("servings").toLowerCase()}
              </span>
              {totalTime ? (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3 shrink-0" />
                  {totalTime} {t("minutes")}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </Link>
    );
  }

  if (variant === "grid") {
    return (
      <Link
        href={recipeHref}
        prefetch={false}
        className="block h-full"
      >
        <Card className="h-full overflow-hidden transition-shadow hover:shadow-md active:shadow-sm">
          <div
            className={cn(
              "relative aspect-[4/3] w-full overflow-hidden bg-muted",
              !imagePath && "flex items-center justify-center"
            )}
          >
            {imagePath ? (
              <Image
                src={imagePath}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
                className="object-cover"
              />
            ) : (
              <BookOpen className="h-10 w-10 text-muted-foreground" />
            )}
            {badge ? (
              <span className="absolute right-1.5 top-1.5 rounded-full bg-background/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-foreground shadow-sm backdrop-blur-sm">
                {badge}
              </span>
            ) : null}
          </div>
          <CardContent className="p-2.5">
            <h3 className="text-sm font-semibold leading-tight line-clamp-2">
              {title}
            </h3>
            <div className="mt-1.5 flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-0.5">
                <Users className="h-3 w-3" />
                {servings}
              </span>
              {totalTime ? (
                <span className="flex items-center gap-0.5">
                  <Clock className="h-3 w-3" />
                  {totalTime}
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </Link>
    );
  }

  return (
    <Link href={recipeHref} prefetch={false}>
      <Card className="overflow-hidden transition-shadow hover:shadow-md active:shadow-sm">
        {imagePath && (
          <div className="relative aspect-video w-full overflow-hidden bg-muted">
            <Image
              src={imagePath}
              alt={title}
              fill
              sizes="(max-width: 768px) 100vw, 640px"
              className="object-cover"
            />
          </div>
        )}
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-base line-clamp-1">{title}</h3>
            {badge ? (
              <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-secondary-foreground">
                {badge}
              </span>
            ) : null}
          </div>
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

export const RecipeCard = memo(RecipeCardImpl);
