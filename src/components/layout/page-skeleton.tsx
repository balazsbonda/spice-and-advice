import { cn } from "@/lib/utils";

function Block({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-lg bg-surface-container-high/70",
        className
      )}
      aria-hidden
    />
  );
}

/**
 * Generic list-shaped skeleton used as `loading.tsx` for the core app tabs.
 * Keeps perceived navigation snappy while the server renders the real page.
 */
export function ListPageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4"
      data-testid="page-skeleton"
    >
      <Block className="h-10 w-48" />
      <Block className="h-10 w-full" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: rows }).map((_, i) => (
          <Block key={i} className="h-28 w-full" />
        ))}
      </div>
    </div>
  );
}
