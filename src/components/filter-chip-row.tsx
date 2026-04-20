import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FilterChipRowProps extends ComponentPropsWithoutRef<"div"> {
  /** Optional label shown above the scroll row (e.g. “Sort”). */
  label?: ReactNode;
  children: ReactNode;
  /** Passed to the horizontal scroll strip. */
  scrollProps?: ComponentPropsWithoutRef<"div">;
}

export function FilterChipRow({
  label,
  children,
  className,
  scrollProps,
  ...props
}: FilterChipRowProps) {
  return (
    <div className={cn("space-y-2", className)} {...props}>
      {label ? (
        <div className="text-label-medium text-on-surface-variant">{label}</div>
      ) : null}
      <div
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        {...scrollProps}
      >
        {children}
      </div>
    </div>
  );
}
