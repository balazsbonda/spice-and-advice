import type { LucideIcon } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  icon?: LucideIcon;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-outline-variant/80 bg-surface-container/40 px-6 py-16 text-center",
        className
      )}
      {...props}
    >
      {Icon ? (
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container/60 text-on-primary-container">
          <Icon className="h-7 w-7" aria-hidden />
        </div>
      ) : null}
      {title ? (
        <p className="text-body-large font-medium text-on-surface">{title}</p>
      ) : null}
      {description ? (
        <p className="max-w-sm text-body-medium text-on-surface-variant">
          {description}
        </p>
      ) : null}
      {children}
    </div>
  );
}
