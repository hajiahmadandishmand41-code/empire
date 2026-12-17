import { cx } from "@/lib/cx";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} aria-hidden="true" />;
}

/** Loading states are designed, not a word: the shape of what is coming. */
export function ProductCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-white p-3" aria-hidden="true">
      <Skeleton className="mb-3 aspect-square w-full rounded-xl" />
      <Skeleton className="mb-2 h-4 w-4/5" />
      <Skeleton className="mb-3 h-4 w-2/5" />
      <Skeleton className="mb-3 h-5 w-1/3" />
      <Skeleton className="h-10 w-full rounded-xl" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, className }: { count?: number; className?: string }) {
  return (
    <div className={cx("grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4", className)} role="status" aria-live="polite">
      <span className="sr-only">…</span>
      {Array.from({ length: count }, (_, index) => <ProductCardSkeleton key={index} />)}
    </div>
  );
}

export function RowSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <span className="sr-only">…</span>
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="rounded-2xl border border-line/90 bg-white p-4" aria-hidden="true">
          <Skeleton className="mb-2 h-4 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div aria-hidden="true">
      <Skeleton className="h-[21rem] rounded-2xl sm:h-[clamp(17rem,25.5vw,24.5rem)]" />
      <div className="my-7 flex justify-between gap-5 overflow-hidden">
        {Array.from({ length: 9 }, (_, index) => (
          <div key={index} className="flex shrink-0 flex-col items-center gap-3">
            <Skeleton className="size-[clamp(4.5rem,7.35vw,6.75rem)] rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
