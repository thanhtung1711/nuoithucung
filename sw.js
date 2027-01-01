// Lets the game open without a network. Online, the newest files always win;
// the copies kept here are only for when the network is gone or too slow.
const CACHE = 'nuoithucung-1'; // other projects share this address, so the name says whose it is
const PATIENCE = 4000; // ms to wait for the network when there is a copy
let slowUntil = 0; // after one long wait the rest of the page comes from the copies at once
const EXTRA = ['manifest.webmanifest', 'assets/audio/bark.wav', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png'];

const fresh = url => fetch(url, { cache: 'no-cache' }); // asks whether it changed, so old and new files never mix

// The files are read from the page itself, so there is no list to keep up to date
async function keepAll() {
  const page = await fresh('./');
  if (!page.ok) throw new Error(page.status);
  const html = await page.clone().text();
  const linked = Array.from(html.matchAll(/(?:src|href)="((?:js|css|assets)\/[^"]+)"/g), found => found[1]);
  const cache = await caches.open(CACHE);
  await cache.put('./', page);
  await cache.addAll([...new Set([...linked, ...EXTRA])].map(url => new Request(url, { cache: 'no-cache' })));
}

async function answer(event, url) {
  const cache = await caches.open(CACHE);
  const key = event.request.mode === 'navigate' ? './' : url.origin + url.pathname;
  const copy = await cache.match(key);
  let waiting = true;
  const online = fresh(event.request.url).then(async found => {
    waiting = false;
    if (found.status === 200) await cache.put(key, found.clone());
    return found;
  });
  if (!copy) return online;
  event.waitUntil(online.catch(() => {})); // a slow answer still renews the copy
  if (Date.now() < slowUntil) return copy;
  const late = new Promise(done => setTimeout(done, PATIENCE)).then(() => {
    if (waiting) slowUntil = Date.now() + 15000;
    return copy;
  });
  return Promise.race([online.catch(() => copy), late]);
}

// Safari asks for sound in pieces and plays nothing when it gets the whole file instead
async function piece(range, whole) {
  const asked = /^bytes=(\d+)-(\d*)$/.exec(range || '');
  if (!asked || whole.status !== 200) return whole;
  const all = await whole.blob();
  const from = Number(asked[1]), to = Math.min(asked[2] ? Number(asked[2]) : Infinity, all.size - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.size}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: {
    'Content-Type': all.type, 'Content-Length': to + 1 - from,
    'Content-Range': `bytes ${from}-${to}/${all.size}`, 'Accept-Ranges': 'bytes'
  } });
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(keepAll());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(
    names.filter(name => name.startsWith('nuoithucung-') && name !== CACHE).map(name => caches.delete(name))
  )));
});

// Signing in and the online save go to other addresses and are left alone
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(answer(event, url).then(whole => piece(event.request.headers.get('range'), whole)));
});
