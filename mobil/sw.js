// Yeni yayında s10 klasörünün adı ve AD birlikte değişir; eski ve yeni dosyalar karışmaz.
// İnternetsiz de açılsın: önce ağ, olmazsa kayıtlı kopya
const AD = 'meistercut-mobil-10'
const DOSYA = ['./', 'simge-192.png', 'kutuphane/mediabunny.min.mjs', 'kutuphane/mediabunny-aac-encoder.min.mjs',
  's10/analiz.js', 's10/cizim.js', 's10/film.js', 's10/ikon.js', 's10/muzikler.js', 's10/oynatici.js', 's10/plan.js', 's10/renk.js', 's10/ses.js', 's10/stiller.js', 's10/taslak.js', 's10/uygulama.js', 's10/vitrin.js', 's10/yazi.js', 'yazi/anton.woff2', 'yazi/bodoni.woff2', 'yazi/cormorant-italik.woff2', 'yazi/cormorant.woff2', 'yazi/hanken.woff2', 'yazi/jost.woff2', 'yazi/playfair-italik.woff2']
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('meistercut-mobil-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(AD).then(c => c.put(e.request, k)) } return r }).catch(() => caches.match(e.request))) })
