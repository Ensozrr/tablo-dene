// Önce internet, olmazsa kayıtlı kopya: güncelleme hemen gelir, internetsiz de açılır.
const DEPO = 'tablo-dene';
const KABUK = ['./', 'index.html', 'stil.css', 'app.js', 'usdz.js', 'coklu.js', 'isik.js', 'keskin.js', ...['siyah', 'beyaz', 'mese', 'ceviz', 'altin', 'gumus'].flatMap(a => [`doku/${a}.jpg`, `doku/${a}-kabartma.jpg`]), 'manifest.webmanifest', 'ikon-180.png', 'tablolar/liste.json'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(DEPO).then(c => c.addAll(KABUK))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(y => { if (y.ok) { const k = y.clone(); e.waitUntil(caches.open(DEPO).then(c => c.put(e.request, k))); } return y; }).catch(() => caches.match(e.request)));
});
