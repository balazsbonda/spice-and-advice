import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ListRowProps {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  className?: string;
  /** Dense rows for long lists */
  dense?: boolean;
}

/**
 * Generic list row matching M3-style list anatomy (leading / headline / trailing).
 */
export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  className,
  dense,
}: ListRowProps) {
  return (
    <div
      className={cn(
        "flex min-h-[56px] items-center gap-3 border-b border-outline-variant/60 py-2 last:border-b-0",
        dense && "min-h-[48px] py-1.5",
        className
      )}
    >
      {leading ? (
        <div className="flex shrink-0 items-center justify-center">{leading}</div>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="text-body-large text-on-surface">{title}</div>
        {subtitle ? (
          <div className="mt-0.5 text-body-medium text-on-surface-variant">
            {subtitle}
          </div>
        ) : null}
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </div>
  );
}
