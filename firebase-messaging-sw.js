/* MOTORAUTO — service worker : notifications push (FCM) + site installable.
 * Les messages sont envoyés « data-only » par la Cloud Function pushOnNotification : on affiche la notification ici. */
importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyA_0Y40KgUm20M4lowGCx9QG8C6CDwYhbE",
  authDomain: "motorautoireyv.firebaseapp.com",
  projectId: "motorautoireyv",
  storageBucket: "motorautoireyv.firebasestorage.app",
  messagingSenderId: "163440700630",
  appId: "1:163440700630:web:83bc46e3cf474bd490ad77"
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const d = payload.data || {};
  return self.registration.showNotification(d.title || "MOTORAUTO", {
    body: d.body || "", icon: "/assets/icon-petrole-192.png", badge: "/assets/icon-petrole-192.png", tag: d.tag || undefined, renotify: !!d.tag,
    data: { link: d.link || "/" }
  });
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) { c.navigate ? c.navigate(link).catch(() => {}) : null; return c.focus(); } }
    return self.clients.openWindow ? self.clients.openWindow(link) : null;
  }));
});
// ---- Mode hors-ligne (ADD-103) : coquille de l'app + pages déjà vues, mises en cache à la volée.
const CACHE = "ma-offline-ea9d136837";
const FILES = "ma-fichiers-1";                                     // photos et polices : gardées d'une mise à jour à l'autre
const SHELL = ["/", "/index.html", "/css/bundle.min.css", "/manifest.webmanifest"];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))));
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});   // la page part tout de suite, sans attendre le réveil de ce fichier
  await Promise.all((await caches.keys()).filter((k) => k.startsWith("ma-") && k !== CACHE && k !== FILES).map((k) => caches.delete(k)));
  const c = await caches.open(FILES), ks = await c.keys(); await Promise.all(ks.slice(0, Math.max(0, ks.length - 400)).map((k) => c.delete(k)));
  await self.clients.claim();
})()));
const keep = (name, req, r) => { if (r && r.ok && r.type === "basic") { const cp = r.clone(); caches.open(name).then((c) => c.put(req, cp)).catch(() => {}); } return r; };
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.get("range")) return;
  const url = new URL(req.url), path = url.pathname;
  if (url.origin !== self.location.origin) return;                 // Firebase, polices, API : jamais interceptés
  if (/^\/(__|api\/)/.test(path) || path === "/firebase-messaging-sw.js") return;
  const nav = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");
  if (nav) {
    // réseau d'abord ; hors-ligne : la page déjà vue, sinon la coquille de l'app (le routeur lit l'adresse)
    e.respondWith(Promise.resolve(e.preloadResponse).then((p) => p || fetch(req)).then((r) => keep(CACHE, req, r))
      .catch(() => caches.match(req).then((m) => m || caches.match("/index.html") || caches.match("/"))));
    return;
  }
  // fiche d'installation et icônes : TOUJOURS le réseau (une ancienne icône ne peut plus revenir du cache)
  if (/manifest[\w-]*\.webmanifest$|^\/assets\/icon/.test(path)) { e.respondWith(fetch(req, { cache: "no-cache" }).then((r) => keep(CACHE, req, r)).catch(() => caches.match(req))); return; }
  const fixed = url.searchParams.has("v") || path.startsWith("/fonts/");   // nom unique par version : jamais périmé, donc jamais redemandé
  const photo = /\.(jpe?g|png|webp|avif|gif|svg|woff2?)$/i.test(path), name = photo ? FILES : CACHE;
  e.respondWith(caches.open(name).then((c) => c.match(req).then((hit) => {
    if (hit && fixed) return hit;
    if (hit && photo && Date.now() - Date.parse(hit.headers.get("date") || 0) < 7 * 864e5) return hit;   // photo vue cette semaine : pas de réseau
    const net = fetch(req).then((r) => keep(name, req, r)).catch(() => hit);
    return hit || net;
  })));
});
