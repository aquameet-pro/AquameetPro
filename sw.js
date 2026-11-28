// Cache version — update this string on every deploy to trigger auto-refresh
const CACHE = 'aquameet-20261129-0113';

// Only pre-cache static assets (icons, manifest). HTML is network-first.
const STATIC = [
  '/AquameetPro/manifest.json',
  '/AquameetPro/icon-192.png',
  '/AquameetPro/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(STATIC)));
  self.skipWaiting(); // activate immediately, don't wait for old tabs to close
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim(); // take control of all open pages immediately
});

// Allow page to trigger skipWaiting (used by update prompt)
self.addEventListener('message', e => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Only this site's own files. Database / API answers (Supabase) and other hosts always go to the
  // network: caching them by URL served stale data until the next deploy.
  if (url.origin !== self.location.origin && !/(^|\.)(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)) return; // libraries from CDNs stay cached for offline use

  // Network-first for HTML pages — always get the freshest version
  if (url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // Cache-first for static assets (icons, fonts, etc.)
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res.ok || res.type === 'opaque') { const clone = res.clone(); caches.open(CACHE).then(c => c.put(e.request, clone)); }
        return res;
      });
    })
  );
});
