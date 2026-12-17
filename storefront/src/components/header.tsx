import { listRootCategories } from "@/lib/api";
import { currentLocale } from "@/lib/locale-server";
import { HeaderClient } from "@/components/layout/header-client";

/** Render the same published taxonomy as the front page. Navigation and the
 * all-products link still work when reference data is unavailable. */
export async function Header() {
  const locale = await currentLocale();
  const categories = await listRootCategories(32, locale).catch(() => []);
  return <HeaderClient categories={categories} />;
}
