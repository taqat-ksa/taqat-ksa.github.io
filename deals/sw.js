/* Service worker: يخزّن ملفات التطبيق (HTML/CSS/JS/خطوط/vendor/صور) لفتح سريع وبدون إنترنت.
   index.html: الشبكة أولاً ثم النسخة المخزنة (حتى تصل التحديثات). طلبات دالة Netlify (/api/...) لا تُخزّن أبداً. */
const VERSION = "2026-12-12-signup-12";
const CACHE = "jt-deals-" + VERSION;
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest", "./css/styles.css",
  "./js/i18n-dict.js", "./js/i18n.js", "./js/config.js", "./js/data.js", "./js/domain.js", "./js/exports.js", "./js/stock-parse.js", "./js/stock.js", "./js/stock-views.js", "./js/truck-specs-data.js", "./js/quotes.js", "./js/qr.js", "./vendor/jsQR.js", "./js/qrmobile.js", "./js/multiuser.js", "./js/app.js",
  "./vendor/exceljs.min.js", "./vendor/msal-browser.min.js",
  "./fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2", "./fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2", "./fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2", "./fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2",
  "./fonts/ibm-plex-sans-arabic-latin-400-normal.woff2", "./fonts/ibm-plex-sans-arabic-latin-500-normal.woff2", "./fonts/ibm-plex-sans-arabic-latin-600-normal.woff2", "./fonts/ibm-plex-sans-arabic-latin-700-normal.woff2",
  "./img/quote-letterhead.jpg", "./img/juffali-trucks-logo-dark.png", "./img/juffali-trucks-logo.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("jt-deals-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // Microsoft Graph وغيرها: بدون تدخل
  if (url.pathname.indexOf("/api/") >= 0 || url.searchParams.has("stock") || url.pathname.indexOf("/.netlify/") >= 0) return; // لا نخزّن ردود السيرفر
  const scope = new URL(self.registration.scope);
  if (url.pathname.indexOf(scope.pathname) !== 0) return;
  const isHtml = req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") >= 0;
  if (isHtml) {
    event.respondWith(fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./index.html", copy)); }
      return res;
    }).catch(() => caches.match("./index.html").then((r) => r || caches.match("./"))));
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => {
      if (res && res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
