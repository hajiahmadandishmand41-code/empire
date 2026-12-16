import { ProductGridSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="shop-shell pt-5 sm:pt-7">
      <Skeleton className="mb-5 h-5 w-32" />
      <Skeleton className="mb-6 h-10 w-56" />
      <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]">
        <Skeleton className="h-11 rounded-xl lg:h-[36rem]" />
        <ProductGridSkeleton />
      </div>
    </div>
  );
}
