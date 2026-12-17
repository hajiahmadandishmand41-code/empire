import { test as base, expect, type Page } from "@playwright/test";
import { goto, settle } from "../../e2e/navigation";
import fa from "../../src/locales/fa-AF.json";
import en from "../../src/locales/en.json";

// Never mistake a preview for a test of the Store API (or write to a live one).
const test = base.extend({
  page: async ({ page }, runTest) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.route("**/api/**", (route) => {
      errors.push(`Preview requested ${new URL(route.request().url()).pathname}`);
      return route.abort();
    });
    await runTest(page);
    expect(errors).toEqual([]);
  },
});

async function visit(page: Page, path: string) {
  await goto(page, path);
  await expect(page.locator('#store-top a[href="/policies/preview"]')).toBeVisible();
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.getByTestId("api-error")).toHaveCount(0);
}

async function fitsViewport(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
}

const urlParams = (page: Page) => new URL(page.url()).searchParams;

test("campaigns, product rails and province preference follow the selected language", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 850 });
  await visit(page, "/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: fa.campaign_next }).click();
  await expect(page.locator("main h1")).toHaveText(fa.campaign_digital);
  await page.getByRole("button", { name: fa.campaign_prev }).click();
  await expect(page.locator("main h1")).toHaveText(fa.campaign_crafts);
  const offers = page.getByRole("region", { name: fa.offers_title });
  await offers.getByRole("button", { name: fa.next_items }).click();
  await expect(offers.getByRole("button", { name: fa.previous_items })).toBeEnabled();
  await page.getByRole("button", { name: fa.nav_location }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.locator("li")).toHaveCount(34);
  await picker.getByRole("searchbox").fill("بدخشان");
  await picker.getByRole("button", { name: "بدخشان" }).click();
  await expect(picker).toHaveCount(0);
  await page.getByLabel(fa.language, { exact: true }).selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("main h1")).toHaveText(en.campaign_crafts);
  await page.reload();
  await settle(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: /Badakhshan/ })).toBeVisible();
  await fitsViewport(page);
  await page.getByRole("link", { name: en.campaign_link, exact: true }).click();
  await expect(page).toHaveURL(/\/collections\/crafts$/);
  await expect(page.getByTestId("product-link").first()).toHaveAttribute("href", "/products/rugs");
  await page.locator('footer a[href="#store-top"]').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("curated listings keep the merchant order, pagination and variant rules", async ({ page }) => {
  await visit(page, "/collections/crafts");
  const links = page.getByTestId("product-link");
  await expect(links).toHaveCount(4);
  expect(await links.evaluateAll((items) => items.map((item) => item.getAttribute("href"))))
    .toEqual(["/products/rugs", "/products/vase", "/products/ewer", "/products/bowl"]);
  await visit(page, "/collections/crafts?page=۲");
  await expect(page.getByText(fa.collections_empty, { exact: true })).toBeVisible();
  await visit(page, "/offers?page=1.5");
  await expect(links).toHaveCount(6);
  await visit(page, "/wholesale");
  await expect(links).toHaveCount(4);
  const bowl = page.getByRole("article").filter({ has: page.locator('a[href="/products/bowl"]') });
  await bowl.getByTestId("product-card-add").click();
  await expect(page.getByRole("status").filter({ hasText: fa.cart })).toBeVisible();
  await visit(page, "/cart");
  await expect(page.getByTestId("item-quantity")).toHaveText("6");
});

test("keyboard search opens a product; gallery and tabs are navigable in RTL", async ({ page }) => {
  await visit(page, "/");
  const search = page.getByRole("combobox", { name: fa.search });
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("هدفون");
  await expect(page.getByRole("listbox")).toContainText("هدفون");
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/products\/headphones$/);
  await expect(page.getByTestId("product-price")).toContainText("۳٬۶۰۰");
  const zoom = page.getByRole("button", { name: fa.gallery_zoom });
  await zoom.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toContainText("تصویر ۲ از ۲");
  await page.keyboard.press("Escape");
  await expect(zoom).toBeFocused();
  const tabs = page.getByRole("tab");
  await tabs.first().press("ArrowLeft");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toContainText("EM-101-1");
});

test("a search with no matches keeps the query and offers a way back", async ({ page }) => {
  await visit(page, "/");
  const search = page.getByRole("combobox", { name: fa.search });
  await search.fill("missing-123");
  await expect(page.getByText(fa.search_no_results)).toBeVisible();
  await search.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await search.press("Enter");
  await expect(page.getByText(fa.no_results_title)).toBeVisible();
  expect(urlParams(page).get("q")).toBe("missing-123");
  await expect(search).toHaveValue("missing-123");
  await page.getByRole("link", { name: fa.no_results_action }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(search).toHaveValue("");
  await expect(page.getByTestId("product-card").first()).toBeVisible();
});

test("desktop refinements preserve search, seller and repeated options; page resets", async ({ page }) => {
  await visit(page, "/products?q=هرات&seller=sel_herat&ov=one&ov=two&page=2");
  await page.locator("#catalog-sort").selectOption("-price");
  await expect(page).toHaveURL(/sort=-price/);
  expect(urlParams(page).has("page")).toBe(false);
  await page.locator('aside input[name="stock"]').check();
  await expect(page).toHaveURL(/stock=1/);
  const query = urlParams(page);
  expect(query.getAll("ov")).toEqual(["one", "two"]);
  expect(query.get("seller")).toBe("sel_herat");
  expect(query.get("q")).toBe("هرات");
  expect(query.get("sort")).toBe("-price");
  await page.locator("aside").getByRole("link", { name: fa.filters_clear }).click();
  await expect(page).not.toHaveURL(/stock=1/);
  expect(urlParams(page).getAll("ov")).toEqual([]);
  expect(urlParams(page).get("seller")).toBe("sel_herat");
});

test("a saved item survives hydration and moves to the basket only once", async ({ page }) => {
  await visit(page, "/");
  const bag = page.getByRole("article").filter({ hasText: "کیف دستی" });
  const heart = bag.getByTestId("product-card-wishlist");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await settle(page);
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.locator('header a[href="/wishlist"]').click();
  await expect(page.getByTestId("wishlist-item")).toContainText(fa.saved_price);
  await page.getByRole("button", { name: fa.wishlist_move_to_cart }).click();
  await expect(page.getByTestId("wishlist-item")).toHaveCount(0);
  await page.getByRole("status").getByRole("link", { name: fa.cart }).click();
  await expect(page.getByTestId("cart-item")).toHaveCount(1);
  await expect(page.getByTestId("item-quantity")).toHaveText("1");
  await expect(page.getByTestId("cart-total")).toContainText("۱٬۹۲۰");
  await page.getByRole("button", { name: fa.increase_quantity }).click();
  await expect(page.getByTestId("item-quantity")).toHaveText("2");
  await expect(page.getByTestId("cart-total")).toContainText("۳٬۸۴۰");
  await page.getByRole("button", { name: fa.decrease_quantity }).click();
  await expect(page.getByTestId("item-quantity")).toHaveText("1");
  await page.getByTestId("remove-item").click();
  await expect(page.getByText(fa.cart_empty, { exact: true })).toBeVisible();
  await page.reload();
  await settle(page);
  await expect(page.getByText(fa.cart_empty, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("empire.cart.v1"))).toBeNull();
});

test("pack sizes apply to the purchase panel, quotes and cart changes", async ({ page }) => {
  await visit(page, "/products/bowl");
  const quantity = page.locator("#quantity");
  await expect(quantity).toHaveValue("6");
  await expect(page.locator("main")).not.toContainText("{count}");
  await quantity.fill("۱۱");
  await quantity.press("Tab");
  await expect(quantity).toHaveValue("12");
  await expect(page.locator('main a[href^="/rfq?"]')).toHaveAttribute("href", "/rfq?variant=var_bowl_0&quantity=12");
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByTestId("add-to-cart")).toHaveText(fa.added_to_cart);
  await visit(page, "/cart");
  await expect(page.getByTestId("item-quantity")).toHaveText("12");
  const minus = page.getByRole("button", { name: fa.decrease_quantity });
  await minus.click();
  await expect(page.getByTestId("item-quantity")).toHaveText("6");
  await expect(minus).toBeDisabled();
  await page.getByRole("button", { name: fa.increase_quantity }).click();
  await expect(page.getByTestId("cart-total")).toContainText("۳٬۳۶۰");
  await expect(page.getByTestId("api-error")).toHaveCount(0);
});

test("quick add is reserved for single options and counts both requested items", async ({ page }) => {
  await visit(page, "/offers");
  const items = page.getByTestId("product-card");
  const shoes = items.filter({ hasText: "کفش ورزشی" });
  await expect(shoes.getByTestId("product-card-add")).toHaveCount(0);
  await expect(shoes.getByRole("link", { name: fa.shop_options })).toHaveAttribute("href", "/products/shoe");
  await shoes.getByTestId("product-card-wishlist").click();
  await items.filter({ hasText: "کیف دستی" }).getByTestId("product-card-add").click();
  await items.filter({ hasText: "هدفون" }).getByTestId("product-card-add").click();
  await expect(page.locator('header a[href="/cart"]')).toContainText("۲");
  await visit(page, "/wishlist");
  await expect(page.getByTestId("wishlist-item").getByRole("link", { name: fa.shop_options })).toBeVisible();
  await visit(page, "/cart");
  await expect(page.getByTestId("cart-item")).toHaveCount(2);
  await expect(page.getByTestId("cart-total")).toContainText("۵٬۵۲۰");
});

test("English size filter and saved variant resolve to the selected option", async ({ page }) => {
  await visit(page, "/");
  await page.getByLabel(fa.language, { exact: true }).selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await visit(page, "/products?q=shoes");
  await expect(page.getByRole("combobox", { name: en.search })).toHaveValue("shoes");
  const sizes = page.getByRole("group", { name: en.filter_size });
  await sizes.getByRole("checkbox", { name: /Size 41/ }).check();
  await expect(page).toHaveURL(/ov=optval_shoe_2/);
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await page.getByTestId("product-link").click();
  await expect(page.getByTestId("product-title")).toHaveText("Flex running shoes");
  await page.getByRole("group", { name: en.select_variant }).getByText("Size 41", { exact: true }).click();
  await page.getByRole("region", { name: en.gallery_label }).getByTestId("product-card-wishlist").click();
  await page.locator('header a[href="/wishlist"]').click();
  await expect(page.getByTestId("wishlist-item")).toContainText("Size 41");
  await page.getByRole("button", { name: en.wishlist_move_to_cart }).click();
  await page.getByRole("link", { name: en.added_view_cart, exact: true }).click();
  await expect(page.getByTestId("cart-item")).toContainText("Size 41");
  await expect(page.getByTestId("cart-total")).toContainText("2,240.00");
});

test("preview ignores live basket and account state and suppresses staff sign-in", async ({ page }) => {
  await visit(page, "/");
  await page.evaluate(() => {
    localStorage.setItem("empire.cart.v1", "reserved");
    localStorage.setItem("empire.wishlist.v1", "reserved");
    sessionStorage.setItem("empire.session.v1", "reserved");
  });
  await visit(page, "/products/almonds");
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByTestId("add-to-cart")).toHaveText(fa.added_to_cart);
  await page.getByRole("region", { name: fa.gallery_label }).getByTestId("product-card-wishlist").click();
  for (const path of ["/admin/rfqs", "/seller/rfqs"]) {
    await visit(page, path);
    await expect(page.locator("main").getByText(fa.preview_account)).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  }
  expect(await page.evaluate(() => [
    localStorage.getItem("empire.cart.v1"), localStorage.getItem("empire.wishlist.v1"), sessionStorage.getItem("empire.session.v1"),
  ])).toEqual(["reserved", "reserved", "reserved"]);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("menu and filters trap then restore focus; range accepts both keyboards", async ({ page }) => {
    await visit(page, "/");
    const menu = page.getByRole("button", { name: fa.menu });
    await menu.tap();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("button", { name: fa.close })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.tap();
    await sheet.locator('a[href="/products"]').tap();
    await expect(page).toHaveURL(/\/products$/);
    const filters = page.getByRole("button", { name: fa.filters_title });
    await filters.tap();
    await sheet.locator('[value="ctg_food"]').check();
    await sheet.locator('[name="min"]').fill("۶۰۰");
    const max = sheet.locator('[name="max"]');
    await max.fill("٥٠٠");
    const apply = sheet.getByRole("button", { name: fa.filters_apply });
    await apply.tap();
    await expect(sheet.getByRole("alert")).toHaveText(fa.invalid_price_range);
    await expect(page).toHaveURL(/\/products$/);
    await max.fill("٧٠٠");
    await apply.tap();
    await expect(page.getByTestId("product-card")).toHaveCount(1);
    await expect(page.getByTestId("product-link")).toContainText("زعفران");
    expect(urlParams(page).get("min")).toBe("600");
    expect(urlParams(page).get("max")).toBe("700");
    await fitsViewport(page);
  });

  test("chosen size, localized quantity and province reach a read-only review", async ({ page }) => {
    await visit(page, "/products/shoe");
    await expect(page.getByTestId("add-to-cart")).toBeInViewport();
    await page.getByRole("button", { name: fa.nav_location }).tap();
    await page.getByRole("dialog").getByRole("button", { name: "کابل", exact: true }).tap();
    await page.getByText("سایز ۴۱", { exact: true }).tap();
    await page.locator("#quantity").fill("۲");
    await expect(page.locator('main a[href^="/rfq?"]')).toHaveAttribute("href", "/rfq?variant=var_shoe_2&quantity=2");
    await page.getByTestId("add-to-cart").tap();
    await expect(page.getByTestId("add-to-cart")).toHaveText(fa.added_to_cart);
    await page.getByRole("link", { name: fa.added_view_cart, exact: true }).tap();
    await expect(page.getByTestId("cart-item")).toContainText("سایز ۴۱");
    await expect(page.getByTestId("item-quantity")).toHaveText("2");
    await page.getByRole("link", { name: fa.preview_review }).tap();
    await expect(page.getByTestId("checkout-total")).toContainText("۴٬۴۸۰");
    await expect(page.getByLabel(fa.province, { exact: true })).toHaveValue("کابل");
    await expect(page.getByLabel(fa.email, { exact: true })).toBeDisabled();
    await expect(page.getByTestId("place-order")).toBeDisabled();
    await expect(page.getByText(fa.preview_finish)).toBeVisible();
    await fitsViewport(page);
  });

  test("preview is identified and cannot collect sign-ins or seller applications", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await visit(page, "/");
    await fitsViewport(page);
    await page.locator('#store-top a[href="/policies/preview"]').tap();
    await expect(page.locator("main")).toContainText(fa.preview_body);
    for (const path of ["/login", "/register", "/become-seller"]) {
      await visit(page, path);
      await expect(page.locator('main input[type="email"]')).toBeDisabled();
      await expect(page.locator('main button[type="submit"]')).toBeDisabled();
      await fitsViewport(page);
    }
    await visit(page, "/rfq");
    await expect(page.getByText(fa.preview_rfq)).toBeVisible();
  });
});
