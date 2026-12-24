// Yeni yayında s6 klasörünün adı ve AD birlikte değişir; eski ve yeni dosyalar karışmaz.
// İnternetsiz de açılsın: önce ağ, olmazsa kayıtlı kopya
const AD = 'meistercut-mobil-6'
const DOSYA = ['./', 'simge-192.png', 'kutuphane/mediabunny.min.mjs', 'kutuphane/mediabunny-aac-encoder.min.mjs',
  's6/analiz.js', 's6/cizim.js', 's6/film.js', 's6/ikon.js', 's6/muzikler.js', 's6/oynatici.js', 's6/plan.js', 's6/renk.js', 's6/ses.js', 's6/stiller.js', 's6/uygulama.js', 's6/vitrin.js', 's6/yazi.js', 'yazi/anton.woff2', 'yazi/bodoni.woff2', 'yazi/cormorant-italik.woff2', 'yazi/cormorant.woff2', 'yazi/hanken.woff2', 'yazi/jost.woff2', 'yazi/playfair-italik.woff2']
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('meistercut-mobil-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(AD).then(c => c.put(e.request, k)) } return r }).catch(() => caches.match(e.request))) })
