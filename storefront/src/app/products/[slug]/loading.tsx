import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="shop-shell pt-5 sm:pt-7" role="status" aria-busy="true">
      <Skeleton className="mb-5 h-5 w-60" />
      <div className="grid items-start gap-6 md:grid-cols-2 lg:gap-14">
        <Skeleton className="aspect-[1.14] max-h-[34rem] rounded-2xl md:aspect-square" />
        <div className="space-y-6">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-12 w-1/2" />
          <Skeleton className="mt-12 h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}
