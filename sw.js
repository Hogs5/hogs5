/* Hogs Five - offline service worker (HD-43).
   Precache list generated from the actual js/ and assets/ directories.
   Strategy: network-first for navigations / HTML / JS / CSS / manifest (online players
   always get the newest GitHub Pages push; offline players fall back to cache),
   cache-first for images, icons, fonts and other static assets. */
const CACHE_VERSION = "hogs5-v12";
const PRECACHE = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./js/audio.js",
  "./js/data.js",
  "./js/draw.js",
  "./js/main.js",
  "./js/sim.js",
  "./js/sprites.js",
  "./js/startscreen.js",
  "./js/storage.js",
  "./assets/apple-touch-icon.png",
  "./assets/goalie-sheet.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/lane-arena-heater-sprites.png",
  "./assets/nchl-championship-screen.png",
  "./assets/pixel-bench-player.png",
  "./assets/pixel-goalie-sheet.png",
  "./assets/pixel-skater-actions.png",
  "./assets/pixel-skater-skating.png",
  "./assets/skater-actions.png",
  "./assets/skater-skating.png",
  "./assets/skater-slapshot.png",
  "./assets/fonts/PermanentMarker-Regular.ttf",
  "./assets/logos/comets.png",
  "./assets/logos/goldenbears.png",
  "./assets/logos/hogs.png",
  "./assets/logos/jrcanes.png",
  "./assets/logos/ladythunderbirds.png",
  "./assets/logos/manifest.json",
  "./assets/logos/pirates.png",
  "./assets/logos/rabbits.png",
  "./assets/logos/raptors.png",
  "./assets/logos/royals.png",
  "./assets/logos/storm.png",
  "./assets/logos/thunder.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" }))).then(() => precacheWebFonts(cache)))
      .then(() => self.skipWaiting())
  );
});

// Google Fonts stylesheets used by index.html (+ the .woff2 files they reference), so the
// installed app keeps its exact typography when launched offline. Best-effort: never blocks install.
const FONT_STYLESHEETS = [
  "https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Silkscreen:wght@400;700&display=swap",
  "https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@600;700;800;900&family=Bungee&family=JetBrains+Mono:wght@700&display=swap"
];

async function precacheWebFonts(cache) {
  for (const href of FONT_STYLESHEETS) {
    try {
      const res = await fetch(href, { mode: "cors" });
      if (!res || !res.ok) continue;
      const css = await res.clone().text();
      await cache.put(href, res);
      const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))];
      await Promise.all(urls.map(async (u) => {
        try {
          const fr = await fetch(u, { mode: "cors" });
          if (fr && fr.ok) await cache.put(u, fr);
        } catch (_) {}
      }));
    } catch (_) {}
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("hogs5-") && k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

function isNetworkFirst(request, url) {
  if (request.mode === "navigate") return true;
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  return p.endsWith("/") || /\.(html|js|mjs|css|webmanifest|json)$/i.test(p);
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = (await cache.match("./index.html")) || (await cache.match("./"));
      if (shell) return shell;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh && (fresh.ok || fresh.type === "opaque")) cache.put(request, fresh.clone()).catch(() => {});
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.includes(url.hostname)) return;
  if (sameOrigin && url.pathname.endsWith("/sw.js")) return;
  event.respondWith(isNetworkFirst(request, url) ? networkFirst(request) : cacheFirst(request));
});
