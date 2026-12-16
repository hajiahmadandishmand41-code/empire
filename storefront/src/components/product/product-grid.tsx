import { ProductCard } from "@/components/product-card";
import type { Product } from "@/lib/api";
import { cx } from "@/lib/cx";

/** Responsive product grid. Two columns from the smallest phone up: a single
 * column wastes half the screen on a 360px device, and four columns is the
 * desktop maximum that still leaves a card wide enough to read. */
export function ProductGrid({ products, className, heading = "h2", eagerCount = 4 }: { products: Product[]; eagerCount?: number; className?: string; heading?: "h2" | "h3" }) {
  return (
    <div className={cx("grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4", className)}>
      {products.map((product, i) => <ProductCard key={product.id} eager={i < eagerCount} heading={heading} product={product} />)}
    </div>
  );
}
