'use strict';
const BASE = new URL('./', self.location.href).pathname;
const PREFIX = 'pskov-2027-guide:' + BASE + ':';
const CACHE = PREFIX + 'f8935f347c0d';
const SHELL = BASE + 'index.html';
const PAGES = new Set([BASE, SHELL]);
const CODE = ["app.js", "calendar.js", "enhancements.css", "figures.js", "identity.css", "identity.js", "journey.css", "journey.js", "motion.js", "pair.css", "pair.js", "polish.css"].map(name => BASE + name);
const ART = ["assets/ST-Bilibin.otf", "assets/christmas.webp", "assets/crafts.webp", "assets/crystal-angel.webp", "assets/crystal-garland.webp", "assets/crystal-snegurochka.webp", "assets/crystal-tree.webp", "assets/frost-desktop.webp", "assets/frost-mobile.webp", "assets/frost.svg", "assets/hero.jpg", "assets/ice-lower-left.webp", "assets/ice-sprig.webp", "assets/ice-trim.webp", "assets/ice-upper-right.webp", "assets/izborsk.webp", "assets/journey-06.webp", "assets/journey-07.webp", "assets/journey-08.webp", "assets/pskov.webp", "assets/view-bridge.jpg", "assets/view-dovmont.jpg", "assets/view-evening.jpg", "assets/view-izborsk.jpg", "assets/view-krom.jpg", "assets/view-night.jpg", "assets/view-river.jpg", "assets/view-walls.jpg", "favicon.svg", "hello-girl-mini.png", "hello-girl.svg", "hello.svg", "man-mini.png"].map(name => BASE + name);
const FILES = new Set([...CODE, ...ART, BASE + 'CREDITS.md']);
const ORIGIN = self.location.origin;
const PUBLIC = {
  credentials: 'omit', mode: 'same-origin', redirect: 'manual',
  cache: 'no-cache', referrerPolicy: 'no-referrer'
};
const versionOnly = url => !url.search || /^\?v=[a-z0-9._-]{1,40}$/i.test(url.search);

// Cache keys never contain headers, user input, a fragment or a query string.
function allowed(request, url) {
  if (request.method !== 'GET' || url.origin !== ORIGIN || !versionOnly(url) ||
      request.cache === 'no-store' || url.username || url.password) return false;
  if (['authorization','range','x-api-key','x-pair-key','x-trip-key','rsc','next-router-state-tree']
      .some(name => request.headers.has(name))) return false;
  return PAGES.has(url.pathname) ? request.mode === 'navigate' : FILES.has(url.pathname);
}

function publicResponse(response, path) {
  if (!response || response.status !== 200 || response.type !== 'basic' || response.redirected) return false;
  const url = new URL(response.url);
  if (url.origin !== ORIGIN || url.pathname !== path || !versionOnly(url)) return false;
  const h = response.headers;
  if (/no-store|private/i.test(h.get('cache-control')) ||
      /\*|cookie|authorization|x-pair-key|x-trip-key|x-api-key/i.test(h.get('vary')) ||
      h.has('set-cookie') || h.has('content-range')) return false;
  const type = (h.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (PAGES.has(path)) return type === 'text/html';
  if (path.endsWith('.js')) return /^(text|application)\/(javascript|ecmascript)$/.test(type);
  if (path.endsWith('.css')) return type === 'text/css';
  if (path.endsWith('.otf')) return /^(font\/|application\/(octet-stream|.*font))/.test(type);
  if (path.endsWith('.md')) return ['text/plain','text/markdown','application/octet-stream'].includes(type);
  return type === 'image/svg+xml' || type === 'image/png' || type === 'image/jpeg' || type === 'image/webp';
}

async function remember(cache, response, path) {
  if (!cache || !publicResponse(response, path)) return;
  if (PAGES.has(path)) {
    // A login page or the framework's root document must never replace the guide.
    const text = await response.clone().text();
    if (!text.includes('id="trip-data"') || !text.includes('id="planner"')) return;
    await cache.put(SHELL, response);
    return text;
  }
  await cache.put(path, response);
}

async function installGuide() {
  const cache = await caches.open(CACHE);
  let html;
  for (const path of [BASE, SHELL]) {
    try {
      html = await remember(cache, await fetch(path, PUBLIC), path);
      if (html) break;
    } catch { /* Try the host's alternative static URL. */ }
  }
  if (!html) throw new Error('Public trip page unavailable');
  // Prime the exact public versions referenced by the page, including on a first visit.
  const files = new Map([...FILES].map(path => [path, path]));
  for (const [, src] of html.matchAll(/(?:src|href)=["']([^"']+\?v=[a-zA-Z0-9._-]+)["']/g)) {
    const url = new URL(src, ORIGIN + BASE);
    if (url.origin === ORIGIN && files.has(url.pathname) && versionOnly(url)) {
      files.set(url.pathname, url.pathname + url.search);
    }
  }
  const pending = files.entries();
  async function warm() {
    for (const [path, src] of pending) {
      try {
        const response = await fetch(src, PUBLIC);
        if (!publicResponse(response, path)) throw new Error('Static file unavailable');
        await remember(cache, response, path);
      } catch (error) {
        // Keep the previous worker if a required script/stylesheet could not be replaced.
        if (CODE.includes(path) && html.includes(path.slice(BASE.length))) throw error;
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, warm));
  await self.skipWaiting();
}

self.addEventListener('install', event => event.waitUntil(installGuide()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  try {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
  } catch { /* Storage may be disabled or evicted. */ }
  await self.clients.claim();
})()));

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function cached(path) {
  try {
    const cache = await caches.open(CACHE);
    return await cache.match(PAGES.has(path) ? SHELL : path, { ignoreVary: true });
  } catch { return undefined; }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (!allowed(request, url)) return;
  const path = url.pathname;
  const page = PAGES.has(path);
  const local = cached(path);
  const sameVersion = copy => copy && (!url.search || new URL(copy.url).search === url.search);
  // Cached photos do not need another transfer. Never block on Safari storage when online.
  const network = (async () => {
    if (ART.includes(path)) {
      const photo = await Promise.race([local, delay(100)]);
      if (sameVersion(photo)) return { response: photo };
    }
    const response = await fetch(url.href, PUBLIC);
    if (publicResponse(response, path)) return { response, save: response.clone() };
    // Let the browser handle a redirect or an unusual MIME type.
    if (response.status >= 500) return { response };
    return { response: await fetch(request) };
  })();

  // A slow request may update the cache in the background after the offline fallback.
  event.waitUntil(network.then(async ({ save }) => {
    if (save) await remember(await caches.open(CACHE), save, path);
  }).catch(() => {}));

  const fresh = network.then(({ response }) => response).catch(() => undefined);
  event.respondWith((async () => {
    const fallback = Promise.race([local, delay(1400)]);
    const first = await Promise.race([fresh, delay(1250)]);
    if (first && first.status < 500) return first;
    const copy = await fallback;
    // A changed ?v= must fetch the new script while online, even on a slow connection.
    if (copy && (page || sameVersion(copy))) return copy;
    const final = await fresh;
    if (final && final.status < 500) return final;
    return copy || final || Response.error();
  })());
});

