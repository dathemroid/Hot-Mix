// HOT MIX on the web: keeps the whole game on the phone, so it starts without internet. A new version takes over only when every file of it has arrived whole
'use strict';
const BUILD = 'f5ae651ca8', FILES = { 'audio.js': '29411a9022364f882243', 'fx.js': '8e0df9ca044d5038fdf4', 'gfx.js': '506ab50c3281c796cb77', 'icon-180.png': '3307b823e3bb70ae5dbc', 'icon-192.png': '9d9181120d7aca2c34c7', 'icon-512.png': '652b44298bd6e44cf131', 'icon-mask-512.png': '07900a98920b5ca1b8e3', 'index.html': '', 'log.js': 'bdfedb493fdc55f03152', 'main.js': '4e66956f06f6a34e6acf', 'manifest.webmanifest': '650eecc951c7cd5442f7', 'models.json': '7522ad48df83fce63e2c', 'sim.js': 'f61be5844478f454db61', 'three.min.js': '9274bbcec8d96168626c', 'web.js': 'a250ce3c9fde68abe461', 'world.js': 'f4ef32d074758197ba48' };      // tools/web.cjs fills these in: every file with the fingerprint of what is in it
const HERE = self.registration.scope, BOX = 'hot-mix-' + BUILD, at = (name) => new URL(name === 'index.html' ? './' : name, HERE).href;
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png' };
const print = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 20);

// one file, and only if it is the right one: from an older version that has the same, from what the page just loaded, or fresh from the server
async function get(name) {
  const right = async (r) => { if (!r || !r.ok) return null; const b = await r.arrayBuffer(); return (name === 'index.html' ? new TextDecoder().decode(b).includes(`name="build" content="${BUILD}"`) : await print(b) === FILES[name]) ? b : null; };      // some servers add a line to a page, so the page only has to carry the right number
  const b = await right(await caches.match(at(name))) || await right(await fetch(at(name)).catch(() => null)) || await right(await fetch(at(name), { cache: 'reload' }).catch(() => null));
  if (!b) throw new Error('Hot Mix ' + BUILD + ': ' + name + ' did not arrive whole'); return new Response(b, { headers: { 'Content-Type': TYPE[name.split('.').pop()] } });
}
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const all = await Promise.all(Object.keys(FILES).map(async (n) => [n, await get(n)])), box = await caches.open(BOX); for (const [n, r] of all) await box.put(at(n), r);
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('hot-mix-') && k !== BOX) await caches.delete(k); await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });      // the player tapped "new version"
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(HERE)) return; const name = new URL(q.url).pathname.slice(new URL(HERE).pathname.length) || 'index.html';      // what it does not know, like the Android app, comes from the server
  if (Object.prototype.hasOwnProperty.call(FILES, name)) e.respondWith(caches.open(BOX).then((b) => b.match(at(name))).then((r) => r || fetch(q)));
});
