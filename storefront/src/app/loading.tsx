import { ProductGridSkeleton, HeroSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="shop-shell pt-4 sm:pt-5">
      <HeroSkeleton />
      <Skeleton className="mb-5 h-7 w-44" />
      <ProductGridSkeleton count={4} />
    </div>
  );
}
