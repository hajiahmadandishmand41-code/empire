import type { Locale } from "./i18n";
import type { PreviewChange } from "./preview/cart";

/** Keep the imports behind a build-time check: production never loads sample
 * records. Even in development a configured Store always uses the real API,
 * including when it returns an empty page, an error or a missing product. */
export const preview = process.env.NODE_ENV === "development" && !process.env.NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY
  ? {
    catalog: async (locale: Locale) => (await import("./preview/catalog")).previewCatalog(locale),
    cart: async (locale: Locale, change?: PreviewChange) => (await import("./preview/cart")).previewCart(locale, change),
    provinces: async (locale: Locale) => (await import("./preview/provinces")).previewProvinces(locale),
  }
  : null;

export const storePreview = preview !== null;
