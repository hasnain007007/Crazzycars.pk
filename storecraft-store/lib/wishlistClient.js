/**
 * Wishlist: localStorage always; when customer is logged in, also sync to /api/customer/wishlist.
 */
import {
  LEGACY_WISHLIST_CHANGE_EVENT,
  LEGACY_WISHLIST_KEY,
  WISHLIST_CHANGE_EVENT,
  WISHLIST_KEY,
  dispatchDualEvent,
  readJsonStorage,
  writeJsonStorage,
} from "@/lib/clientStorageKeys";

function normalizeLocal(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      id: String(item?.id || item?.productId || ""),
      productId: String(item?.productId || item?.id || ""),
      name: item?.name || "",
      slug: item?.slug || "",
      price: Number(item?.price) || 0,
      image: item?.image || item?.img || "",
    }))
    .filter((i) => i.id);
}

export function getWishlistLocal() {
  return normalizeLocal(readJsonStorage(WISHLIST_KEY, LEGACY_WISHLIST_KEY));
}

export function setWishlistLocal(items) {
  const next = normalizeLocal(items);
  writeJsonStorage(WISHLIST_KEY, LEGACY_WISHLIST_KEY, next);
  dispatchDualEvent(WISHLIST_CHANGE_EVENT, LEGACY_WISHLIST_CHANGE_EVENT);
  return next;
}

async function isLoggedIn() {
  try {
    const res = await fetch("/api/customer/me", { credentials: "include" });
    const json = await res.json().catch(() => ({}));
    return Boolean(res.ok && json?.success && (json.customer || json.user));
  } catch {
    return false;
  }
}

/** Merge local + server (by product id), push union to server, return merged list. */
export async function syncWishlistWithAccount() {
  const local = getWishlistLocal();
  const loggedIn = await isLoggedIn();
  if (!loggedIn) return local;

  try {
    const res = await fetch("/api/customer/wishlist", { credentials: "include" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) return local;

    const server = normalizeLocal(json.wishlist);
    const byId = new Map();
    for (const item of [...server, ...local]) {
      if (!item.id) continue;
      byId.set(item.id, { ...item, productId: item.productId || item.id });
    }
    const merged = [...byId.values()].slice(0, 200);
    setWishlistLocal(merged);
    await fetch("/api/customer/wishlist", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wishlist: merged }),
    });
    return merged;
  } catch {
    return local;
  }
}

export async function toggleWishlistItem(product) {
  const id = String(product?.id || product?.productId || "");
  if (!id) return getWishlistLocal();
  let list = getWishlistLocal();
  const exists = list.some((i) => String(i.id) === id);
  if (exists) {
    list = list.filter((i) => String(i.id) !== id);
  } else {
    list = [
      {
        id,
        productId: id,
        name: product.name || "",
        slug: product.slug || "",
        price: Number(product.price) || 0,
        image: product.image || "",
      },
      ...list,
    ];
  }
  setWishlistLocal(list);

  if (await isLoggedIn()) {
    try {
      if (exists) {
        await fetch(`/api/customer/wishlist?productId=${encodeURIComponent(id)}`, {
          method: "DELETE",
          credentials: "include",
        });
      } else {
        await fetch("/api/customer/wishlist", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: id,
            name: product.name || "",
            slug: product.slug || "",
            price: Number(product.price) || 0,
            image: product.image || "",
          }),
        });
      }
    } catch {
      /* local already updated */
    }
  }
  return list;
}

export async function removeWishlistItem(productId) {
  const id = String(productId || "");
  const list = setWishlistLocal(getWishlistLocal().filter((i) => String(i.id) !== id));
  if (id && (await isLoggedIn())) {
    try {
      await fetch(`/api/customer/wishlist?productId=${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
    } catch {
      /* ignore */
    }
  }
  return list;
}
