/*
 * CrazzyCars service worker — only for cart reminder notifications.
 * It has no "fetch" handler on purpose: pages, images and caching work exactly as before.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "CrazzyCars", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "CrazzyCars";
  const options = {
    body: data.body || "",
    icon: data.icon || "/apple-touch-icon.png",
    image: data.image || undefined,
    tag: data.tag || "cc-cart",
    renotify: false,
    data: { url: data.url || "/cart" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/cart", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "navigate" in w) {
          await w.focus();
          return w.navigate(target);
        }
      }
      return self.clients.openWindow(target);
    })()
  );
});
