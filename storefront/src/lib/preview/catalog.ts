/** A small bilingual set of merchant records for working on the storefront
 * without Rails. Not a seed, a network fallback or part of the live catalog. */
import type { Category, Collection, Paginated, Policy, Product, ProductFilters, ProductQuery, Seller, Variant } from "../api";
import { SpreeApiError } from "../api";
import { translator, type Locale } from "../i18n";

const departments = [
  ["mobile", "phone", "موبایل و تبلت", "Phones"],
  ["clothing", "coat", "پوشاک", "Clothing"],
  ["technology", "laptop", "کالای دیجیتال", "Electronics"],
  ["home", "chair", "خانه و آشپزخانه", "Home & kitchen"],
  ["beauty", "perfume", "زیبایی و سلامت", "Beauty"],
  ["crafts", "vase", "صنایع دستی", "Handicrafts"],
  ["footwear", "shoe", "کفش ورزشی", "Sports shoes"],
  ["food", "almonds", "مواد غذایی", "Groceries"],
  ["accessories", "bag", "کیف و اکسسوری", "Accessories"],
] as const;

const shops = [
  ["silk-road", "راه ابریشم", "Silk Road", "weave"],
  ["kabul-digital", "کابل دیجیتال", "Kabul Digital", "sound"],
  ["herat", "باغ هرات", "Herat Harvest", "harvest"],
  ["mehr", "خانهٔ مهر", "Mehr Living", "chair"],
] as const;

type RecordPair = [string, string];
type Listing = {
  slug: string;
  department: typeof departments[number][0];
  shop: typeof shops[number][0];
  title: RecordPair;
  detail: RecordPair;
  amount: string;
  before?: string;
  options?: RecordPair[];
  minimum?: number;
  multiple?: number;
  gallery?: string;
};

// Ordered for the best-selling shelf. Prices use the same string format as the Store API.
const listings: Listing[] = [
  { slug: "headphones", department: "technology", shop: "kabul-digital", amount: "3600", before: "4800", gallery: "sound",
    title: ["هدفون بی‌سیم مدل مکس", "Max wireless headphones"],
    detail: ["هدفون نقره‌ای با بالشتک‌های نرم و دستهٔ قابل تنظیم برای شنیدن موسیقی و تماس‌های روزانه.", "Silver over-ear headphones with soft cushions and an adjustable band for everyday listening and calls."] },
  { slug: "bag", department: "accessories", shop: "mehr", amount: "1920", before: "2400",
    title: ["کیف دستی چرمی زنانه", "Tan leather handbag"],
    detail: ["کیف دستی به رنگ عسلی با دستهٔ کوتاه، قفل طلایی و جای کافی برای لوازم روزانه.", "A structured tan handbag with a short handle, a gold clasp and room for the daily essentials."] },
  { slug: "phone", department: "mobile", shop: "kabul-digital", amount: "42500", before: "50000",
    title: ["گوشی موبایل پرو، آبی تیتانیومی", "Pro smartphone in titanium blue"],
    detail: ["گوشی هوشمند با دوربین سه‌گانه، قاب فلزی و حافظهٔ داخلی ۲۵۶ گیگابایت.", "A blue smartphone with a triple camera, metal frame and 256 GB of storage."] },
  { slug: "saffron", department: "food", shop: "herat", amount: "630", before: "900", gallery: "harvest",
    title: ["زعفران سرگل هرات، ۲ گرم", "Herat saffron threads, 2 g"],
    detail: ["رشته‌های سرخ زعفران هرات در ظرف شیشه‌ای دربسته. برای رنگ و عطر بهتر، قبل از مصرف دم کنید.", "Deep red threads of saffron from Herat in a sealed glass jar. Steep before use to release the colour and aroma."] },
  { slug: "shoe", department: "footwear", shop: "mehr", amount: "2240", before: "2800",
    title: ["کفش ورزشی رانر مدل فلکس", "Flex running shoes"],
    detail: ["کفش سبک برای دویدن و پیاده‌روی با رویهٔ تنفسی و زیرهٔ انعطاف‌پذیر.", "Lightweight running and walking shoes with a breathable mesh upper and a flexible cushioned sole."],
    options: [["سایز ۳۹", "Size 39"], ["سایز ۴۰", "Size 40"], ["سایز ۴۱", "Size 41"], ["سایز ۴۲", "Size 42"]] },
  { slug: "ewer", department: "crafts", shop: "silk-road", amount: "1530", before: "1800", gallery: "weave",
    title: ["آفتابهٔ برنجی قلم‌زنی شده", "Engraved brass ewer"],
    detail: ["ظرف تزیینی برنجی به سبک سنتی هرات با نقش‌های ریز قلم‌زنی. با دستمال نرم پاک شود.", "A decorative brass ewer with fine engraving in a traditional Herati style. Clean with a soft cloth."] },
  { slug: "rugs", department: "crafts", shop: "silk-road", amount: "8900", gallery: "weave",
    title: ["قالین دست‌باف پشمی بلخ", "Handwoven wool rug from Balkh"],
    detail: ["قالین دست‌باف با نقش‌های هندسی سرخ و لاجوردی و ریشه‌های طبیعی. اندازهٔ هر قالین ۱ در ۱٫۵ متر است.", "A handwoven rug in red and indigo with a natural fringe. Each rug measures 1 × 1.5 metres."] },
  { slug: "laptop", department: "technology", shop: "kabul-digital", amount: "38500",
    title: ["لپ‌تاپ ایر ۱۴ اینچ نقره‌ای", "Air 14-inch laptop in silver"],
    detail: ["لپ‌تاپ سبک با حافظهٔ ۵۱۲ گیگابایت و نمایشگر ۱۴ اینچی برای دفتر، دانشگاه و خانه.", "Lightweight laptop with 512 GB storage and a 14-inch screen for work, study and home."] },
  { slug: "perfume", department: "beauty", shop: "mehr", amount: "1650",
    title: ["عطر زنانه رز، ۱۰۰ میلی‌لیتر", "Rose eau de parfum, 100 ml"],
    detail: ["رایحه‌ای ملایم از گل سرخ و مرکبات در شیشهٔ صورتی تراش‌خورده.", "A delicate rose and citrus fragrance in a fluted blush glass bottle."] },
  { slug: "almonds", department: "food", shop: "herat", amount: "590", minimum: 5, gallery: "harvest",
    title: ["بادام شیرین سمنگان، ۵۰۰ گرم", "Samangan sweet almonds, 500 g"],
    detail: ["مغز بادام شیرین خام، بدون نمک، در بسته‌های نیم کیلویی. در جای خشک و خنک نگهداری شود.", "Raw, unsalted sweet almonds in 500 g bags. Store in a cool, dry place."] },
  { slug: "chair", department: "home", shop: "mehr", amount: "7200",
    title: ["چوکی راحتی یک‌نفره مدل مهر", "Mehr mustard armchair"],
    detail: ["چوکی با پارچهٔ خردلی، پایه‌های چوبی و بالشتک نرم برای اتاق نشیمن.", "A lounge chair with mustard upholstery, wooden feet and a deep seat cushion."] },
  { slug: "vase", department: "crafts", shop: "silk-road", amount: "1350", gallery: "weave",
    title: ["گلدان سفالی فیروزه‌ای استالف", "Istalif turquoise vase"],
    detail: ["گلدان لعاب‌دار با نقش برجستهٔ برگ. رنگ و نقش هر قطعه به دلیل ساخت دستی کمی متفاوت است.", "Turquoise glazed pottery with a carved leaf pattern. The finish varies slightly on each handmade piece."] },
  { slug: "coat", department: "clothing", shop: "mehr", amount: "2750",
    title: ["کت پشمی مردانه، رنگ شتری", "Camel wool overshirt"],
    detail: ["کت گرم پشمی با دو جیب و دکمه‌های تیره، مناسب روزهای سرد.", "A warm wool overshirt with two front pockets and dark buttons for cooler days."],
    options: [["متوسط", "Medium"], ["بزرگ", "Large"], ["خیلی بزرگ", "Extra large"]] },
  { slug: "pistachios", department: "food", shop: "herat", amount: "850", minimum: 3, gallery: "harvest",
    title: ["پستهٔ خندان بادغیس، ۵۰۰ گرم", "Badghis pistachios, 500 g"],
    detail: ["پستهٔ با پوست بادغیس، دست‌چین و مناسب پذیرایی. وزن هر بسته نیم کیلو است.", "Hand-sorted, in-shell pistachios from Badghis. Each bag weighs half a kilo."] },
  { slug: "bowl", department: "home", shop: "silk-road", amount: "280", minimum: 6, multiple: 6, gallery: "weave",
    title: ["کاسهٔ لعاب‌دار سفالی استالف", "Istalif glazed bowl"],
    detail: ["کاسهٔ سفالی نقاشی‌شده با لعاب فیروزه‌ای برای پذیرایی از مهمانان.", "A small hand-painted serving bowl with a turquoise glaze."] },
  { slug: "raisins", department: "food", shop: "herat", amount: "390", minimum: 5, gallery: "harvest",
    title: ["کشمش طلایی قندهار، یک کیلو", "Kandahar golden raisins, 1 kg"],
    detail: ["کشمش طلایی از انگور قندهار برای پلو و شیرینی. بسته‌بندی یک کیلویی.", "Golden raisins from Kandahar grapes for pulao and sweets. Packed in 1 kg bags."] },
];

function page<T>(records: T[], { page = 1, limit = 24 } = {}): Paginated<T> {
  const count = records.length;
  return { data: records.slice((page - 1) * limit, page * limit), meta: { page, limit, count, pages: Math.ceil(count / limit) } };
}

function match<T>(records: T[], predicate: (record: T) => boolean) {
  const record = records.find(predicate);
  if (!record) throw new SpreeApiError(404, "not_found");
  return record;
}

const image = (slug: string) => `/shop/${slug}.webp`;
const normalize = (text: string) => text.toLowerCase().replaceAll("ي", "ی").replaceAll("ك", "ک").replace(/[\s\u200c\u064b-\u065f]/gu, "");

export function previewCatalog(locale: Locale) {
  const fa = locale === "fa-AF";
  const t = translator(locale);
  const categories: Category[] = departments.map(([slug, artwork, dari, en]) => ({
    id: `ctg_${slug}`, permalink: slug, name: fa ? dari : en, square_image_url: image(artwork),
    products_count: listings.filter((item) => item.department === slug).length,
  }));
  const sellers: Seller[] = shops.map(([slug, dari, en, cover]) => ({
    id: `sel_${slug}`, slug, name: fa ? dari : en, cover_photo_url: image(cover),
  }));
  const products: Product[] = listings.map((item, index) => {
    const price = { amount: item.amount, compare_at_amount: item.before, currency: "AFN" };
    const name = item.title[fa ? 0 : 1];
    const variants: Variant[] = (item.options ?? [null]).map((option, i) => ({
      id: `var_${item.slug}_${i}`, sku: `EM-${index + 101}-${i + 1}`, price, purchasable: true, in_stock: true,
      options_text: option?.[fa ? 0 : 1],
      option_values: option ? [{ id: `optval_${item.slug}_${i}`, name: option[1], label: option[fa ? 0 : 1] }] : [],
      minimum_order_quantity: item.minimum ?? 1, order_multiple: item.multiple ?? 1,
    }));
    const seller = sellers.find((shop) => shop.slug === item.shop);
    return {
      id: `prod_${item.slug}`, slug: item.slug, name, description: item.detail[fa ? 0 : 1],
      thumbnail_url: image(item.slug), media: [item.slug, ...(item.gallery ? [item.gallery] : [])].map((key, position) => ({
        id: `med_${key}`, position, large_url: image(key), alt: name,
      })),
      price, available: true, purchasable: true, in_stock: true, variants,
      default_variant_id: variants[0].id, buy_box_variant_id: variants[0].id, variant_count: variants.length,
      seller, seller_id: seller?.id, categories: categories.filter((entry) => entry.permalink === item.department),
    };
  });
  // The merchant puts the rug from the campaign first, not the bestseller.
  const crafts = ["rugs", "vase", "ewer", "bowl"].map((slug) => match(products, (product) => product.slug === slug));
  const shelves = [
    { permalink: "crafts", name: t("campaign_crafts"), art: "weave", items: crafts },
    { permalink: "digital", name: t("campaign_digital"), art: "sound", items: products.filter((p) => p.seller?.slug === "kabul-digital") },
    { permalink: "harvest", name: t("campaign_harvest"), art: "harvest", items: products.filter((p) => p.seller?.slug === "herat") },
    { permalink: "offers", name: t("offers_title"), art: "shoe", items: products.filter((p) => p.price?.compare_at_amount) },
    { permalink: "wholesale", name: t("wholesale_title"), art: "almonds", items: products.filter((p) => (p.variants?.[0].minimum_order_quantity ?? 1) > 1) },
  ];
  const collections: Collection[] = shelves.map(({ permalink, name, art, items }) => ({
    id: `col_${permalink}`, name, permalink, image_url: image(art), products_count: items.length,
  }));
  const policies: Policy[] = [
    { id: "pol_preview", name: t("preview_title"), slug: "preview", body: t("preview_body") },
  ];

  function list(query: ProductQuery) {
    const search = normalize(query.search ?? "");
    const source = query.collection || query.collectionPermalink
      ? shelves.find((shelf) => `col_${shelf.permalink}` === query.collection || shelf.permalink === query.collectionPermalink)?.items ?? []
      : products;
    const filtered = source.filter((product) => {
      const category = product.categories?.[0];
      if (query.category && category?.id !== query.category) return false;
      if (query.seller && product.seller_id !== query.seller) return false;
      if (query.inStock && !product.in_stock) return false;
      if (query.optionValues?.length && !product.variants?.some((variant) =>
        variant.option_values?.some((option) => query.optionValues?.includes(option.id))
      )) return false;
      if (search && !normalize([product.name, product.slug, category?.name, product.seller?.name].join(" ")).includes(search)) return false;
      // All sample prices are whole AFN. Only compare integers here, never calculate a live price.
      const amount = BigInt(product.price?.amount ?? "0");
      if (query.priceGte && /^\d+$/.test(String(query.priceGte)) && amount < BigInt(query.priceGte)) return false;
      if (query.priceLte && /^\d+$/.test(String(query.priceLte)) && amount > BigInt(query.priceLte)) return false;
      return true;
    });
    const sign = query.sort?.startsWith("-") ? -1 : 1;
    if (query.sort?.endsWith("name")) filtered.sort((a, b) => sign * a.name.localeCompare(b.name, locale));
    if (query.sort?.endsWith("price")) filtered.sort((a, b) => sign * (a.price?.amount ?? "").localeCompare(b.price?.amount ?? "", "en", { numeric: true }));
    if (query.sort === "best_selling" && source !== products) filtered.sort((a, b) => products.indexOf(a) - products.indexOf(b));
    if (query.sort === "-available_on") filtered.reverse();
    return page(filtered, query);
  }

  function filters(query: ProductQuery): ProductFilters {
    const matches = list({ search: query.search, seller: query.seller }).data;
    const scoped = list(query);
    const options = scoped.data.flatMap((product) => product.variants?.flatMap((variant) => variant.option_values ?? []) ?? []);
    return { filters: [
      { id: "categories", type: "category", options: categories.map(({ id, name }) => ({
        id, name, count: matches.filter((p) => p.categories?.[0].id === id).length,
      })).filter((entry) => entry.count || entry.id === query.category) },
      { id: "price", type: "price_range", currency: "AFN" },
      { id: "stock", type: "availability", options: [{ id: "in_stock", count: scoped.meta.count }] },
      { id: "size", type: "option", label: t("filter_size"), options: options.map((value) => ({ ...value, count: 1 })) },
    ] };
  }

  return {
    list, filters, products,
    sellers: (query: { search?: string; page?: number; limit?: number }) => page(sellers.filter((s) => normalize(s.name).includes(normalize(query.search ?? ""))), query),
    seller: (key: string) => match(sellers, (s) => s.id === key || s.slug === key),
    product: (key: string) => match(products, (p) => p.id === key || p.slug === key),
    categories: (limit: number) => page(categories, { limit }),
    category: (key: string) => match(categories, (c) => c.id === key || c.permalink === key),
    collections: (limit: number, current: number) => page(collections, { limit, page: current }),
    collection: (key: string) => match(collections, (item) => item.id === key || item.permalink === key),
    policies: page(policies),
    policy: (key: string) => match(policies, (p) => p.id === key || p.slug === key),
  };
}
