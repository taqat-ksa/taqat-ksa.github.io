/* Retired: the portal moved to https://juffali-trucks-portal.vercel.app/
   This worker replaces the old one, clears its caches, unregisters itself and sends open tabs to the new URL. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    try { var keys = await caches.keys(); await Promise.all(keys.filter(function (k) { return k.indexOf("jt-deals-") === 0; }).map(function (k) { return caches.delete(k); })); } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    try {
      var clients = await self.clients.matchAll({ type: "window" });
      clients.forEach(function (c) { try { var u = new URL(c.url); c.navigate("https://juffali-trucks-portal.vercel.app/" + u.search + u.hash); } catch (e) {} });
    } catch (e) {}
  })());
});
