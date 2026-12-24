// Yeni yayında s8 klasörünün adı ve AD birlikte değişir; eski ve yeni dosyalar karışmaz.
// İnternetsiz de açılsın: önce ağ, olmazsa kayıtlı kopya
const AD = 'meistercut-mobil-8'
const DOSYA = ['./', 'simge-192.png', 'kutuphane/mediabunny.min.mjs', 'kutuphane/mediabunny-aac-encoder.min.mjs',
  's8/analiz.js', 's8/cizim.js', 's8/film.js', 's8/ikon.js', 's8/muzikler.js', 's8/oynatici.js', 's8/plan.js', 's8/renk.js', 's8/ses.js', 's8/stiller.js', 's8/uygulama.js', 's8/vitrin.js', 's8/yazi.js', 'yazi/anton.woff2', 'yazi/bodoni.woff2', 'yazi/cormorant-italik.woff2', 'yazi/cormorant.woff2', 'yazi/hanken.woff2', 'yazi/jost.woff2', 'yazi/playfair-italik.woff2']
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('meistercut-mobil-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(AD).then(c => c.put(e.request, k)) } return r }).catch(() => caches.match(e.request))) })
