import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../storecraft-store/${p}`, import.meta.url), "utf8");
const css = read("app/globals.css");
const js = read("components/store/microMotion.js");
const cart = read("context/CartContext.jsx");

test("all ten animation principles are in the shop", () => {
  assert.match(js, /scale: "1 1" \}, \{ scale: `\$\{1 \+ 0\.04/); // 1 squash & stretch
  assert.match(js, /Wind-up first/); // 2 anticipation
  assert.match(css, /\.mega-menu \{ box-shadow:[^}]*100vmax/); // 3 staging
  assert.match(js, /showAdded\(btn\)/); // 4 pose to pose
  assert.match(css, /@keyframes cc-panel \{[^\n]*-10px/); // 5 follow through
  assert.match(css, /6 slow in, slow out/); // 6
  assert.match(js, /\(1 - t\) \*\* 2 \* a\.x/); // 7 arcs
  assert.match(css, /\.cc-cart-pop > span:last-child \{ animation: cc-badge/); // 8 secondary action
  assert.ok(Number(/FLIGHT_MS = (\d+)/.exec(js)[1]) <= 650); // 9 snappy timing
  assert.match(js, /function heartBurst/); // 10 exaggerated feedback
  assert.match(css, /cc-shake/);
});

test("animation never holds up a sale", () => {
  // Buy now adds without opening the drawer and without a message: no flight, no wait.
  assert.match(cart, /const notify = row\.notify === true && typeof window !== "undefined";\s*if \(\(openCart \|\| notify\) && typeof window !== "undefined"\) \{\s*window\.dispatchEvent\(new CustomEvent\("cart-item-fly"/);
  assert.match(cart, /if \(flight\.wait > 0\) window\.setTimeout\(\(\) => setOpen\(true\), flight\.wait\);\s*else setOpen\(true\);/);
  assert.match(read("components/store/MotionEffects.jsx"), /prefers-reduced-motion: reduce\)"\)\.matches\) return undefined/);
});

test("a product card shows a message instead of the cart; Buy now shows neither", () => {
  for (const f of ["components/store/ProductCard.jsx", "components/store/ProductListingRow.jsx", "components/home/HomeProductCard.jsx"]) {
    assert.match(read(f), /openCart: false,\s*notify: true,/, f);
  }
  assert.doesNotMatch(read("components/store/ProductDetailMedico.jsx"), /notify: true/);
});

test("panels slide out after they close, and a swiped panel does not come back", () => {
  const moves = read("components/store/microMotion.js");
  for (const part of [".cart-panel", ".store-mobile-nav", ".filter-sheet", ".store-mobile-search-sheet"]) assert.ok(moves.includes(`"${part}": [[`), part);
  assert.match(read("components/store/swipeClose.js"), /dataset\.swiped = "1"/);
  assert.match(read("components/store/ShopFiltersClient.jsx"), /className="filter-sheet fixed/);
});

test("the + on listing cards never skips a colour or size choice", () => {
  const add = read("components/store/CardQuickAdd.jsx");
  assert.match(add, /if \(needsOptions\) \{\s*return \(\s*<Link/);
  assert.match(add, /openCart: false, notify: true/);
  for (const f of ["lib/serverProductFetch.js", "lib/storeCategoryData.js", "lib/vehiclePageData.js", "lib/serverHotDeals.js", "lib/serverSaleProducts.js", "app/[slug]/page.jsx", "app/api/products/deals/route.js"]) {
    assert.match(read(f), /\$\{PRODUCT_CHOICE_SELECT\}/, f);
  }
  assert.match(read("lib/vehiclePageData.js"), /requiresOptions: productRequiresOptions\(p\)/);
});

test("desktop: Escape closes the cart, the menu opens on a full category, search loads small photos", () => {
  assert.match(read("components/store/CartDrawer.jsx"), /e\.key === "Escape" && setOpen\(false\)/);
  assert.match(read("components/store/MegaMenu.jsx"), /list\.find\(\(c\) => c\?\.children\?\.length\)/);
  assert.match(read("components/store/SearchSuggest.jsx"), /<img \{\.\.\.thumbImgProps\(img\)\}/);
});

test("a category without a picture shows our own product photo; an admin picture always wins", async () => {
  const { categoryPicture } = await import("../storecraft-store/lib/categoryPicture.js");
  assert.match(categoryPicture("door-handle-covers", { url: "" }).url, /^\/media\/products\//);
  assert.equal(categoryPicture("door-handle-covers", "/media/categories/new.webp"), "/media/categories/new.webp");
  assert.ok(readFileSync(new URL(`../storecraft-store/public${categoryPicture("key-covers-key-chains", null).url}`, import.meta.url)).length < 80_000);
  assert.equal(categoryPicture("exterior", null), null);
});
