// Yeni yayında s9 klasörünün adı ve AD birlikte değişir; eski ve yeni dosyalar karışmaz.
// İnternetsiz de açılsın: önce ağ, olmazsa kayıtlı kopya
const AD = 'meistercut-mobil-9'
const DOSYA = ['./', 'simge-192.png', 'kutuphane/mediabunny.min.mjs', 'kutuphane/mediabunny-aac-encoder.min.mjs',
  's9/analiz.js', 's9/cizim.js', 's9/film.js', 's9/ikon.js', 's9/muzikler.js', 's9/oynatici.js', 's9/plan.js', 's9/renk.js', 's9/ses.js', 's9/stiller.js', 's9/uygulama.js', 's9/vitrin.js', 's9/yazi.js', 'yazi/anton.woff2', 'yazi/bodoni.woff2', 'yazi/cormorant-italik.woff2', 'yazi/cormorant.woff2', 'yazi/hanken.woff2', 'yazi/jost.woff2', 'yazi/playfair-italik.woff2']
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('meistercut-mobil-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(AD).then(c => c.put(e.request, k)) } return r }).catch(() => caches.match(e.request))) })
