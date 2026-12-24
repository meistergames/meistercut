// Her yayında AD ile index.html/uygulama.js içindeki ?v= numarası birlikte artırılır; eski ve yeni dosya karışmaz
// İnternetsiz de açılsın: önce ağ, olmazsa kayıtlı kopya
const AD = 'meistercut-mobil-5'
const DOSYA = ['./', 'uygulama.js?v=5', 'motor.js?v=5', 'muzikler.js?v=5', 'baslik.woff2', 'tarih.woff2', 'simge-192.png', ...'klaket nota kalp makas yildiz film palet kamera pasta yuzuk bebek kep agac seker balon kar ates roket cicek denge kalpok kutla hayir ayicik lolipop'.split(' ').map(x => `ikon/${x}.webp`), 'kutuphane/mediabunny.min.mjs', 'kutuphane/mediabunny-aac-encoder.min.mjs']
self.addEventListener('install', e => e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYA.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('meistercut-mobil-') && x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(AD).then(c => c.put(e.request, k)) } return r }).catch(() => caches.match(e.request))) })
