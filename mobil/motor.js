// MeisterCut Mobil motoru: seçer, dizer, renklendirir, kodlar. Her şey telefonda olur.
import { Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink, Output, Mp4OutputFormat, StreamTarget, CanvasSource, AudioBufferSource, canEncodeAudio, canEncodeVideo } from 'mediabunny'

export class Hata extends Error {}
export const kontrol = { iptal: false }
const bak = () => { if (kontrol.iptal) throw new Hata('Durduruldu.') }
const kis = (x, a, b) => Math.min(b, Math.max(a, x))
const FPS = 30

/* ---------- Renk (masaüstü sürümüyle aynı görünümler) ---------- */
export const GORUNUM = {
  dogal: { sic: .10, kon: .18, doy: .04, sol: 0, par: .02 },
  sicak: { sic: .75, kon: .22, doy: .05, sol: .15, par: .05, isik: [.022, .010, -.018] },
  film: { sic: .30, kon: .30, doy: -.10, sol: .75, par: .02, golge: [-.012, .004, .012], isik: [.018, .008, -.014] },
  sinematik: { sic: .15, kon: .42, doy: -.04, sol: .25, par: -.04, golge: [-.028, .004, .026], isik: [.026, .008, -.022] },
  havadar: { sic: .22, kon: -.06, doy: -.12, sol: .45, par: .22, isik: [.010, .004, .002] },
  koyu: { sic: .20, kon: .52, doy: -.16, sol: .30, par: -.14, golge: [-.010, .002, .010] },
  sb: { sic: 0, kon: .42, doy: -1, sol: .25, par: .03 }
}
const luma = (r, g, b) => .2126 * r + .7152 * g + .0722 * b
const yuzde = (d, p) => d[Math.min(d.length - 1, Math.floor(p * d.length))]

/** Küçük karelerden ışık ve beyaz dengesi düzeltmesi çıkarır; ortam ışığını öldürmesin diye sınırlı. */
function dengele(kareler) {
  const L = []; let n = 0, s = [0, 0, 0], top = 0
  for (const k of kareler) for (let i = 0; i < k.length; i += 28) {
    const r = k[i] / 255, g = k[i + 1] / 255, b = k[i + 2] / 255, l = luma(r, g, b); L.push(l); top++
    if (Math.max(r, g, b) - Math.min(r, g, b) < .22 && l > .15 && l < .92) { n++; s[0] += r; s[1] += g; s[2] += b }
  }
  L.sort((a, b) => a - b)
  let wb = [1, 1, 1]
  if (n > top * .03) { const o = (s[0] + s[1] + s[2]) / 3; wb = s.map(x => kis((o / x) ** .4, .93, 1.07)) }
  const alt = Math.min(yuzde(L, .005) * .6, .05), ust = 1 - Math.min((1 - yuzde(L, .995)) * .6, .14)
  const m = kis((yuzde(L, .5) - alt) / (ust - alt), .03, .95)
  return { wb, alt, ust, g: kis((Math.log(.45) / Math.log(m)) ** .5, .74, 1.22) }
}
function renkle(c, d, g) {
  let x = c.map((v, i) => { v = (v * d.wb[i] - d.alt) / (d.ust - d.alt); if (v > .9) v = .9 + .1 * Math.tanh((v - .9) / .1); return kis(v, 0, 1) ** d.g })
  const us = 2 ** (-g.par * 1.1); x = x.map(v => v ** us)
  const l0 = luma(...x); x = [x[0] * (1 + .075 * g.sic), x[1] * (1 + .012 * g.sic), x[2] * (1 - .085 * g.sic)]
  const o = l0 / Math.max(luma(...x), 1e-4); x = x.map(v => kis(v * o, 0, 1)).map(v => v + g.kon * 1.6 * v * (1 - v) * (v - .46))
  const l = luma(...x), dy = Math.max(...x) - Math.min(...x), a = 1 + g.doy * (g.doy > 0 ? 1 - .7 * dy : 1), s = g.sol * .075
  return x.map((v, i) => {
    v = l + (v - l) * a
    if (g.golge) v += g.golge[i] * (1 - l) ** 2 * Math.min(l * 5, 1)
    if (g.isik) v += g.isik[i] * l * Math.min((1 - l) * 4, 1)
    return kis(s + v * (1 - s - .012 * g.sol), 0, 1)
  })
}
function lut(d, ad, n = 33) {
  const o = new Float32Array(n ** 3 * 4); let p = 0
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const y = renkle([r / (n - 1), g / (n - 1), b / (n - 1)], d, GORUNUM[ad]); o[p++] = y[0]; o[p++] = y[1]; o[p++] = y[2]; o[p++] = 1
  }
  return o
}
/** Aynı kareyi bütün renklerle gösterir (seçim ekranı). */
export function renkOrnekleri(k) {
  const s = {}
  for (const ad in GORUNUM) {
    const c = document.createElement('canvas'); c.width = k.kw; c.height = k.kh
    const x = c.getContext('2d'), im = x.createImageData(k.kw, k.kh), v = k.orta
    for (let i = 0; i < v.length; i += 4) { const y = renkle([v[i] / 255, v[i + 1] / 255, v[i + 2] / 255], k.duz, GORUNUM[ad]); im.data[i] = y[0] * 255; im.data[i + 1] = y[1] * 255; im.data[i + 2] = y[2] * 255; im.data[i + 3] = 255 }
    x.putImageData(im, 0, 0); s[ad] = c.toDataURL('image/jpeg', .85)
  }
  return s
}

/* ---------- İnceleme ---------- */
const girdi = f => new Input({ source: new BlobSource(f), formats: ALL_FORMATS })

/** Bir dosyayı açar, küçük karelerine bakıp netlik/hareket/ışık puanı çıkarır. */
export async function incele(dosya) {
  const k = { dosya, ad: dosya.name, tur: 'video' }
  if (dosya.type.startsWith('image/')) {
    let b; try { b = await createImageBitmap(dosya) } catch { throw new Hata('Bu fotoğraf türü açılamadı.') }
    Object.assign(k, { tur: 'foto', w: b.width, h: b.height, sure: Infinity, ses: false })
    k.kw = 160; k.kh = Math.max(2, Math.round(160 * b.height / b.width)); const c = document.createElement('canvas'); c.width = k.kw; c.height = k.kh
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, k.kw, k.kh); b.close(); k.orta = x.getImageData(0, 0, k.kw, k.kh).data
    { const b2 = await createImageBitmap(dosya), c2 = document.createElement('canvas'); c2.width = 300; c2.height = Math.round(300 * k.h / k.w); c2.getContext('2d').drawImage(b2, 0, 0, 300, c2.height); b2.close(); k.kucuk = c2.toDataURL('image/jpeg', .8) } k.duz = dengele([k.orta]); k.puan = [.6]; k.adim = 1
    return k
  }
  const g = girdi(dosya)
  try {
    const v = await g.getPrimaryVideoTrack(); if (!v) throw new Hata('İçinde görüntü yok.')
    if (!await v.canDecode()) throw new Hata('Bu video türünü tarayıcın açamıyor.')
    k.w = await v.getDisplayWidth(); k.h = await v.getDisplayHeight(); k.bas0 = Math.max(0, await v.getFirstTimestamp())
    k.sure = await v.computeDuration() - k.bas0; if (!(k.sure > .7)) throw new Hata('Video çok kısa.')
    const a = await g.getPrimaryAudioTrack(); k.ses = !!a && await a.canDecode()
    k.adim = Math.max(.75, k.sure / 24); k.kw = 160; k.kh = Math.max(2, Math.round(160 * k.h / k.w))
    const an = []; for (let t = k.adim / 2; t < k.sure - .05; t += k.adim) an.push(k.bas0 + t); if (!an.length) an.push(k.bas0 + k.sure / 2)
    const kare = [], ham = []; let onceki = null
    for await (const s of new CanvasSink(v, { width: k.kw, height: k.kh, fit: 'fill', poolSize: 2 }).canvasesAtTimestamps(an)) {
      if (!s) { ham.push(-1); continue }
      const d = s.canvas.getContext('2d').getImageData(0, 0, k.kw, k.kh).data; kare.push(d)
      if (kare.length === Math.ceil(an.length / 2)) { k.orta = d; const c = document.createElement('canvas'); c.width = k.kw; c.height = k.kh; c.getContext('2d').drawImage(s.canvas, 0, 0); k.kucuk = c.toDataURL('image/jpeg', .8) }
      const G = new Float32Array(k.kw * k.kh); let ort = 0; for (let i = 0; i < G.length; i++) { G[i] = luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); ort += G[i] } ort /= G.length
      let net = 0, har = 0, n = 0; for (let y = 1; y < k.kh - 1; y += 1) for (let x = 1; x < k.kw - 1; x++) { const i = y * k.kw + x, z = 4 * G[i] - G[i - 1] - G[i + 1] - G[i - k.kw] - G[i + k.kw]; net += z * z; if (onceki) har += Math.abs(G[i] - onceki[i]); n++ }
      onceki = G; ham.push({ net: net / n, har: har / n, ort })
    }
    if (!kare.length) throw new Hata('Görüntü okunamadı.')
    k.orta ??= kare[0]
    { const b = await new CanvasSink(v, { width: 300 }).getCanvas(k.bas0 + k.sure / 2); if (b) k.kucuk = b.canvas.toDataURL ? b.canvas.toDataURL('image/jpeg', .8) : await new Promise(async r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(await b.canvas.convertToBlob({ type: 'image/jpeg', quality: .8 })) }) }
    const e = Math.max(1, ...ham.map(h => h.net || 0))
    k.puan = ham.map((h, i) => h === -1 ? -2 : .8 * h.net / e + .35 * Math.log1p(h.net) / 6 + .25 * Math.min(h.har, 12) / 12 - (h.har > 45 ? .4 : 0) - (h.ort < 14 || h.ort > 243 ? 1.5 : 0) - ((i === 0 || i === ham.length - 1) && ham.length > 4 ? .3 : 0))
    k.duz = dengele(kare)
    return k
  } finally { g.dispose() }
}

/* ---------- Müzik ---------- */
export async function muzikAc(dosya) {
  const o = new OfflineAudioContext(2, 1, 48000)
  try { return await o.decodeAudioData(await dosya.arrayBuffer()) } catch {}
  const g = girdi(dosya)
  try {
    const a = await g.getPrimaryAudioTrack(); if (!a || !await a.canDecode()) throw new Hata('Bu dosyadan müzik okunamadı.')
    const p = []; let n = 0; for await (const b of new AudioBufferSink(a).buffers()) { p.push(b.buffer); n += b.buffer.length }
    if (!n) throw new Hata('Bu dosyada ses yok.')
    const s = o.createBuffer(2, n, p[0].sampleRate); let y = 0
    for (const b of p) { for (let c = 0; c < 2; c++) s.copyToChannel(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), c, y); y += b.length }
    return s
  } finally { g.dispose() }
}
/** Enerji artışlarından vuruş zinciri çıkarır. */
export function vuruslar(buf) {
  const x = buf.getChannelData(0), H = Math.round(buf.sampleRate / 86), n = Math.floor(x.length / H) - 1; if (n < 300) return []
  const E = new Float32Array(n); let alc = 0
  for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let j = i * H; j < (i + 1) * H; j++) { alc += .02 * (x[j] - alc); a += alc * alc; const h = x[j] - alc; b += h * h } E[i] = Math.log1p(400 * a / H) + .6 * Math.log1p(400 * b / H) }
  let o = new Float32Array(n); for (let i = 1; i < n; i++) o[i] = Math.max(0, E[i] - E[i - 1])
  let k = 0; const P = new Float32Array(n + 1); for (let i = 0; i < n; i++) P[i + 1] = P[i] + o[i]
  o = o.map((v, i) => Math.max(0, v - (P[Math.min(n, i + 22)] - P[Math.max(0, i - 21)]) / 43)); const ort = Math.sqrt(o.reduce((s, v) => s + v * v, 0) / n); if (ort < 1e-5) return []; o = o.map(v => v / ort)
  const fr = buf.sampleRate / H; let T = 0, en = -1
  for (let g = Math.floor(fr * 60 / 180); g < fr * 60 / 55; g++) { let s = 0; for (let i = g; i < n; i++) s += o[i] * o[i - g]; s = s / (n - g) * Math.exp(-.5 * (Math.log2(60 * fr / g / 105) / .9) ** 2); if (s > en) { en = s; T = g } }
  const C = Float32Array.from(o), G = new Int32Array(n).fill(-1)
  for (let i = 2 * T; i < n; i++) { let m = 0, j = -1; for (let p = Math.floor(T / 2); p <= 2 * T; p++) { const v = C[i - p] - 100 * Math.log(p / T) ** 2; if (v > m) { m = v; j = i - p } } C[i] += m; G[i] = j }
  let i = n - T, son = i; for (; i < n; i++) if (C[i] > C[son]) son = i
  const v = []; for (i = son; i >= 0; i = G[i]) v.push((i + 1) * H / buf.sampleRate)
  return v.reverse()
}

/* ---------- Plan ---------- */
/** [p0,p1] aralığında L saniyelik en iyi anın başlangıcı */
function enIyi(k, p0, p1, L) {
  let en = -1e9, y = p0; const son = Math.max(p0, p1 - L)
  for (let s = p0; s <= son + 1e-6; s += Math.max(.1, (son - p0) / 16)) { let t = 0, n = 0; for (let i = Math.floor(s / k.adim); i <= Math.min(k.puan.length - 1, Math.floor((s + L) / k.adim)); i++) { t += k.puan[i]; n++ } if (n && t / n > en + 1e-6) { en = t / n; y = s } }
  return y
}
export function planla(klipler, t, vurus) {
  // Seçilen her çekim en az bir kez girer; süre yetmezse sahneler kısalır
  const sahne = Math.max(1.2, Math.min(t.sahne, t.sure / klipler.length)), n = Math.max(1, Math.round(t.sure / sahne)), aday = []
  // Uzun çekimler daha çok sahne verir; her çekim eşit parçalara bölünür, böylece aynı an iki kez görünmez
  const adet = klipler.map(() => 1), tavan = klipler.map((k, i) => k.tur === 'foto' ? 1 : Math.max(1, Math.floor((k.sure - .1) / (i || !t.yaziVar ? sahne + .4 : Math.max(sahne, 3.6) + .4))))
  for (let q = klipler.length; q < n; q++) { let y = -1; klipler.forEach((k, i) => { if (adet[i] < tavan[i] && (y < 0 || k.sure / (adet[i] + 1) > klipler[y].sure / (adet[y] + 1))) y = i }); if (y < 0) break; adet[y]++ }
  klipler.forEach((k, i) => { for (let j = 0; j < adet[i]; j++) aday.push({ k, p0: k.tur === 'foto' ? 0 : (k.sure - .05) * j / adet[i], p1: k.tur === 'foto' ? 1e9 : (k.sure - .05) * (j + 1) / adet[i] }) })
  const T = t.gecis === 'kesme' ? 0 : Math.round(Math.min(GECIS[t.gecis]?.[0] ?? .45, sahne / 4) * FPS), plan = []
  let kare = 0; const hedef = Math.round(t.sure * FPS)
  for (let i = 0; i < aday.length && (kare < hedef - sahne * FPS * .3 || !i); i++) {
    const { k, p0, p1 } = aday[i], zaman = kare / FPS, son = i === aday.length - 1
    // Kalan süre kalan sahnelere bölünür: hem hedef tutar hem kimse dışarıda kalmaz
    const pay = Math.max(1, Math.min(k.tur === 'foto' ? sahne * 1.5 : 1e9, (hedef - kare) / FPS / (aday.length - i)))
    const dolu = p1 - p0, ist = Math.max(pay, i === 0 && t.yaziVar ? 3.6 : 0, son && t.yaziVar ? 2.8 : 0)
    let bit = zaman + Math.min(ist, dolu - T / FPS)
    if (vurus.length && !son) { let y = null; for (const v of vurus) if (v > zaman + Math.max(.7, 2 * T / FPS) && v < zaman + dolu - T / FPS && Math.abs(v - bit) < .8 && (y === null || Math.abs(v - bit) < Math.abs(y - bit))) y = v; if (y !== null) bit = y }
    const N = Math.max(Math.round(bit * FPS) - kare, 2 * T + 2, 8) + (son ? 0 : T)
    const bas = k.tur === 'foto' ? 0 : kis(enIyi(k, p0, p1, N / FPS), 0, Math.max(0, k.sure - N / FPS - .05))
    plan.push({ k, bas, N, f0: kare }); kare += N - (son ? 0 : T)
  }
  const sn = plan[plan.length - 1]; if (T) sn.N = Math.max(sn.N, 2 * T + 2)
  plan.forEach((s, i) => { s.gecis = t.gecis === 'karisik' ? KARISIK[(i + KARISIK.length - 1) % KARISIK.length] : t.gecis; s.T = i ? T : 0; s.ses = 1 })
  return { plan, toplam: sn.f0 + sn.N }
}

/* ---------- Elle rötuş ---------- */
/** Plan -> düzenlenebilir sahneler */
export const sahnelere = r => r.plan.map((s, i) => ({ k: s.k, bas: s.bas, sn: ((r.plan[i + 1]?.f0 ?? s.f0 + s.N) - s.f0) / FPS, gecis: s.gecis, ses: s.ses }))
export const EN_AZ = .7
export const enUzun = s => s.k.tur === 'foto' ? 12 : Math.max(EN_AZ, s.k.sure - .1)
/** Düzenlenmiş sahneler -> plan */
function elleKur(l) {
  const D = l.map(s => Math.round(kis(s.sn, EN_AZ, enUzun(s)) * FPS)), T = l.map((s, i) => !i || s.gecis === 'kesme' ? 0 : Math.max(2, Math.floor(Math.min((GECIS[s.gecis]?.[0] ?? .45) * FPS, D[i] / 2.5, D[i - 1] / 2.5)))), plan = []; let f0 = 0
  l.forEach((s, i) => { let ek = T[i + 1] || 0; const kalan = s.k.tur === 'foto' ? 1e9 : Math.floor((s.k.sure - .05) * FPS)
    if (D[i] + ek > kalan) { ek = Math.max(0, kalan - D[i]); if (ek < 2) ek = 0; if (i + 1 < l.length) T[i + 1] = ek }
    const N = D[i] + ek; plan.push({ k: s.k, bas: s.k.tur === 'foto' ? 0 : kis(s.bas, 0, Math.max(0, s.k.sure - N / FPS - .05)), N, f0, T: T[i], gecis: s.gecis, ses: s.ses }); f0 += D[i] })
  return { plan, toplam: f0 }
}
/** Kesmeleri müziğin en yakın vuruşuna çeker */
export function ritmeOturt(l, vurus, muzikBas) {
  const v = vurus.map(x => x - muzikBas).filter(x => x > 0); let t = 0, z = 0
  return l.map((s, i) => { z += s.sn; if (i === l.length - 1) return { ...s, sn: Math.max(EN_AZ, z - t) }; const y = v.filter(x => x - t >= EN_AZ && x - t <= enUzun(s) - .5), e = y.length ? y.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a) : z, sn = Math.max(EN_AZ, (Math.abs(e - z) < .6 ? e : z) - t); t += sn; return { ...s, sn } })
}
/** Müziğin dalga çizgisi (saniyede 20 nokta) */
export function tepeler(b) { const x = b.getChannelData(0), h = Math.floor(b.sampleRate / 20), o = []; for (let i = 0; i + h <= x.length; i += h) { let m = 0; for (let j = i; j < i + h; j += 9) { const a = Math.abs(x[j]); if (a > m) m = a } o.push(m) } return o }
/** Bir çekimden tek küçük kare */
export async function kareAl(k, zaman) {
  if (k.tur === 'foto') return k.kucuk
  const g = girdi(k.dosya); try { const b = await new CanvasSink(await g.getPrimaryVideoTrack(), { width: 160 }).getCanvas(k.bas0 + kis(zaman, 0, k.sure - .1)); if (!b) return k.kucuk; const c = document.createElement('canvas'); c.width = b.canvas.width; c.height = b.canvas.height; c.getContext('2d').drawImage(b.canvas, 0, 0); return c.toDataURL('image/jpeg', .75) } finally { g.dispose() }
}

/* ---------- Ses ---------- */
const rms = a => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 7) { s += a[i] * a[i]; n++ } return Math.sqrt(s / Math.max(1, n)) }
async function sesYap({ plan, toplam }, t, muzik) {
  const e = t.elle, ortam = e ? e.ortam : muzik ? { yok: 0, kisik: .25, acik: 1 }[t.ses] : 1, m0 = e?.muzikBas || 0, msv = e?.muzikSes ?? 1
  const sure = toplam / FPS, o = new OfflineAudioContext(2, Math.ceil(sure * 48000), 48000), sik = o.createDynamicsCompressor()
  sik.threshold.value = -6; sik.ratio.value = 12; sik.attack.value = .003; sik.connect(o.destination)
  const mg = o.createGain(); mg.connect(sik); let var_ = false
  if (muzik) {
    const g = msv * .16 / Math.max(.01, rms(muzik.getChannelData(0))); mg.gain.setValueAtTime(g, 0)
    for (let p = 0, o0 = Math.min(m0, Math.max(0, muzik.duration - 1)); p < sure;) { const b = o.createBufferSource(), k = o.createGain(), L = muzik.duration - o0; b.buffer = muzik; b.connect(k).connect(mg); if (p) { k.gain.setValueAtTime(0, p); k.gain.linearRampToValueAtTime(1, p + 1.5) } if (p + L < sure && L > 4) { k.gain.setValueAtTime(1, p + L - 1.5); k.gain.linearRampToValueAtTime(0, p + L) } b.start(p, o0); p += Math.max(L - 1.5, 1); o0 = 0 }
    var_ = true
    t._mg = g
  }
  if (ortam > 0) for (const [i, s] of plan.entries()) {
    const duzey = ortam * (s.ses ?? 1); bak(); if (!s.k.ses || duzey <= 0) continue
    const g = girdi(s.k.dosya)
    try {
      const a = await g.getPrimaryAudioTrack(), b0 = s.k.bas0 + s.bas, L = s.N / FPS, z = s.f0 / FPS, p = []
      for await (const b of new AudioBufferSink(a).buffers(b0, b0 + L)) p.push(b)
      if (!p.length) continue
      const r = Math.sqrt(p.reduce((q, b) => q + rms(b.buffer.getChannelData(0)) ** 2, 0) / p.length), sv = duzey * Math.min(5, .13 / Math.max(.004, r))
      const k = o.createGain(), e1 = Math.min(L / 3, Math.max(s.T / FPS, .05)), e2 = Math.min(L / 3, Math.max((plan[i + 1]?.T || 0) / FPS, .05)); k.connect(sik)
      k.gain.setValueAtTime(0, z); k.gain.linearRampToValueAtTime(sv, z + e1); k.gain.setValueAtTime(sv, z + L - e2); k.gain.linearRampToValueAtTime(0, z + L)
      for (const b of p) { const c = o.createBufferSource(), d = b.timestamp - b0; c.buffer = b.buffer; c.connect(k); c.start(Math.max(0, z + d), Math.max(0, -d)) }
      if (muzik && duzey >= .6 && r > .012) { mg.gain.setTargetAtTime(t._mg * .25, Math.max(0, z - .15), .12); mg.gain.setTargetAtTime(t._mg, z + L - .2, .25) }
      var_ = true
    } catch (h) { if (h instanceof Hata) throw h } finally { g.dispose() }
  }
  if (!var_) return null
  const son = await o.startRendering(); let tepe = 0; for (let c = 0; c < 2; c++) for (const v of son.getChannelData(c)) if (Math.abs(v) > tepe) tepe = Math.abs(v)
  const kazanc = tepe > .84 ? .84 / tepe : 1, w = Math.min(son.length, 1.6 * 48000) | 0
  for (let c = 0; c < 2; c++) { const d = son.getChannelData(c); if (kazanc < 1) for (let i = 0; i < d.length; i++) d[i] *= kazanc; for (let i = 0; i < w; i++) d[d.length - 1 - i] *= i / w }
  return son
}

/* ---------- Görüntü (WebGL2) ---------- */
const VS = `#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;u.y=1.-u.y;gl_Position=vec4(p,0,1);}`
const FS = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 u;out vec4 o;uniform sampler2D t;uniform sampler3D l;uniform vec2 b,m,ky,bl;uniform float z,a,k,mod_,ek,zm,ay,mk,mq,or;
vec3 al(vec2 u){vec2 q=(u-.5)/(b*z)+m;
if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){vec2 r=(u-.5)/(b/min(b.x,b.y)*1.05)+.5;vec3 c=vec3(0);for(int i=0;i<12;i++){float f=float(i)*.5236;c+=textureLod(t,clamp(r+vec2(cos(f),sin(f))*(i%2==0?.05:.025),0.,1.),5.).rgb;}return c/12.*.55;}
return texture(t,q).rgb;}
vec2 ayna(vec2 v){return 1.-abs(mod(v,2.)-1.);}
void main(){if(mod_>.5){vec4 c=texture(t,u);o=vec4(c.rgb,c.a*a);return;}
vec2 v=(u-.5)/zm+.5-ky;if(ay<.5&&(v.x<0.||v.x>1.||v.y<0.||v.y>1.))discard;
vec3 c=vec3(0);if(dot(bl,bl)>1e-6){float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5);for(int i=0;i<20;i++)c+=al(ayna(v+bl*((float(i)+j)/20.-.5)));c/=20.;}else c=al(ay>.5?ayna(v):v);
float s=1.;if(mk>1.5)s=1.-smoothstep(mq-.05,mq,length((u-.5)*vec2(or,1.))/length(vec2(or,1.)*.5));else if(mk>.5)s=1.-smoothstep(mq*1.2-.2,mq*1.2,u.x*.8+u.y*.2);
c=texture(l,c*(32./33.)+.5/33.).rgb;o=vec4(mix(vec3(ek),c,k),a*s);}`

/* Geçişler: q 0->1 arası ilerleme; c.katman(sahne, saydamlık, ışık, ek renk, {kaydırma, yakınlık, bulanıklık, maske}) */
const yum = q => q * q * (3 - 2 * q)
const GECIS = {
  yumusak: [.4, (c, A, B, q, i) => { c.katman(A, 1, i); c.katman(B, q, i) }],
  siyah: [.7, (c, A, B, q, i) => q < .5 ? c.katman(A, 1, i * (1 - 2 * q)) : c.katman(B, 1, i * (2 * q - 1))],
  beyaz: [.5, (c, A, B, q, i) => q < .4 ? c.katman(A, 1, 1 - q / .4, 1) : c.katman(B, 1, (q - .4) / .6, 1)],
  kaydir: [.45, (c, A, B, q, i) => { q = yum(q); c.katman(A, 1, i, 0, { ky: [-q, 0] }); c.katman(B, 1, i, 0, { ky: [1 - q, 0] }) }],
  savur: [.4, (c, A, B, q, i) => { const e = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2, bl = [.55 * Math.sin(Math.PI * q), 0]; q < .5 ? c.katman(A, 1, i, 0, { ky: [-e * 1.6, 0], bl, ay: 1 }) : c.katman(B, 1, i, 0, { ky: [(1 - e) * 1.6, 0], bl, ay: 1 }) }],
  yakinlas: [.45, (c, A, B, q, i) => { const e = yum(q); c.katman(A, 1, i, 0, { zm: 1 + .7 * e, ay: 1 }); c.katman(B, yum(kis(q * 1.6 - .3, 0, 1)), i, 0, { zm: .72 + .28 * e, ay: 1 }) }],
  perde: [.6, (c, A, B, q, i) => { c.katman(A, 1, i); c.katman(B, 1, i, 0, { mk: 1, mq: yum(q) }) }],
  daire: [.6, (c, A, B, q, i) => { c.katman(A, 1, i); c.katman(B, 1, i, 0, { mk: 2, mq: yum(q) * 1.05 }) }]
}
const KARISIK = ['yakinlas', 'yumusak', 'savur', 'beyaz', 'kaydir', 'perde']

class Cizer {
  constructor(W, H, tuval) {
    const c = this.c = tuval || document.createElement('canvas'); c.width = W; c.height = H
    const g = this.g = c.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g) throw new Hata('Tarayıcın bu işlem için gereken grafik desteğini vermiyor.')
    c.addEventListener('webglcontextlost', () => { this.kayip = true })
    const p = this.p = this.program(VS, FS); g.useProgram(p)
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const i = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 2, g.FLOAT, false, 0, 0)
    this.u = Object.fromEntries(['t', 'l', 'b', 'm', 'z', 'a', 'k', 'mod_', 'ek', 'ky', 'bl', 'zm', 'ay', 'mk', 'mq', 'or'].map(n => [n, g.getUniformLocation(p, n)])); g.uniform1i(this.u.l, 1); g.viewport(0, 0, W, H); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA)
    this.d = [this.doku(), this.doku()]; this.W = W; this.H = H
  }
  program(v, f) { const g = this.g, y = (t, s) => { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(g.getShaderInfoLog(h)); return h }, p = g.createProgram(); g.attachShader(p, y(g.VERTEX_SHADER, v)); g.attachShader(p, y(g.FRAGMENT_SHADER, f)); g.linkProgram(p); return p }
  doku() { const g = this.g, t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); return t }
  yukle(t, kaynak, mip) { const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, kaynak); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); if (mip) g.generateMipmap(g.TEXTURE_2D) }
  lut(v) { const g = this.g, t = g.createTexture(); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA16F, 33, 33, 33, 0, g.RGBA, g.FLOAT, v); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) g.texParameteri(g.TEXTURE_3D, w, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR); return t }
  katman(s, a, k, ek, { ky = [0, 0], bl = [0, 0], zm = 1, ay = 0, mk = 0, mq = 1 } = {}) { const g = this.g, u = this.u; g.useProgram(this.p); g.uniform2f(u.ky, ...ky); g.uniform2f(u.bl, ...bl); g.uniform1f(u.zm, zm); g.uniform1f(u.ay, ay); g.uniform1f(u.mk, mk); g.uniform1f(u.mq, mq); g.uniform1f(u.or, this.W / this.H); if (a < 1 || mk) g.enable(g.BLEND); else g.disable(g.BLEND); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, s.lut); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, s.doku); g.uniform1f(u.mod_, 0); g.uniform2f(u.b, s.b[0], s.b[1]); g.uniform2f(u.m, .5, s.my ?? .5); g.uniform1f(u.z, s.z || 1); g.uniform1f(u.a, a); g.uniform1f(u.k, k); g.uniform1f(u.ek, ek || 0); g.drawArrays(g.TRIANGLES, 0, 3) }
  yazi(t, a) { const g = this.g; g.useProgram(this.p); g.enable(g.BLEND); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.uniform1f(this.u.mod_, 1); g.uniform1f(this.u.a, a); g.drawArrays(g.TRIANGLES, 0, 3) }
  kapat() { this.g.getExtension('WEBGL_lose_context')?.loseContext(); this.c.width = this.c.height = 1 }
}
function yaziTuvali(W, H, isim, tarih) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, 0, W, H)
  let b = Math.min(W * .15, H * .17); do { x.font = `${b}px Yazi`; b *= .95 } while (x.measureText(isim).width > W * .84 && b > 20)
  x.fillStyle = '#fffcf6'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = b * .3; x.fillText(isim, W / 2, H * .6)
  if (tarih) { const q = Math.min(W * .046, H * .055); x.font = `600 ${q}px Tarih`; try { x.letterSpacing = q * .16 + 'px' } catch {} x.shadowBlur = q * .5; x.fillText(tarih.toLocaleUpperCase('tr'), W / 2, H * .6 + (isim ? b * .85 : 0)) }
  return c
}

/* ---------- Özel gün efektleri: konfeti, balon, kar... Aynı kare her zaman aynı görünür. ---------- */
const EV = `#version 300 es
uniform vec2 c,s,e;uniform float r;out vec2 u;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);u=k;vec2 p=(k-.5)*s;p=vec2(p.x*cos(r)-p.y*sin(r),p.x*sin(r)+p.y*cos(r))+c;gl_Position=vec4(p.x/e.x*2.-1.,1.-p.y/e.y*2.,0,1);}`
const EF = `#version 300 es
precision mediump float;in vec2 u;out vec4 o;uniform sampler2D t;uniform vec4 k;uniform float a;void main(){o=k.a>.5?vec4(k.rgb,a):texture(t,u);if(k.a<=.5)o.a*=a;}`
class Efekt {
  static async ac(ciz, t) { const e = new Efekt(); Object.assign(e, { ciz, t }); const g = ciz.g; e.p = ciz.program(EV, EF); e.u = Object.fromEntries(['c', 's', 'e', 'r', 't', 'k', 'a'].map(n => [n, g.getUniformLocation(e.p, n)]))
    e.d = await Promise.all(t.parca.map(async p => { const b = await createImageBitmap(await (await fetch(p.img)).blob()), c = document.createElement('canvas'); c.width = c.height = 192; c.getContext('2d').drawImage(b, 0, 0, 192, 192); const d = ciz.doku(); ciz.yukle(d, c, true); return d })); return e }
  ciz_(sn, toplam) {
    const { ciz, u } = this, g = ciz.g, W = ciz.W, H = ciz.H, B = Math.min(W, H), ras = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x) }
    g.useProgram(this.p); g.enable(g.BLEND); g.activeTexture(g.TEXTURE0); g.uniform1i(u.t, 0); g.uniform2f(u.e, W, H)
    const koy = (x, y, sx, sy, r, a, renk, d) => { if (y < -.2 || y > 1.25 || a <= 0) return; if (d) g.bindTexture(g.TEXTURE_2D, d); g.uniform2f(u.c, x * W, y * H); g.uniform2f(u.s, sx * B, sy * B); g.uniform1f(u.r, r); g.uniform1f(u.a, a); g.uniform4f(u.k, ...(renk || [0, 0, 0]), renk ? 1 : 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
    const pencere = [[.2, 0], [Math.max(6, toplam - 5), 50]]
    this.t.parca.forEach((p, q) => { const d = this.d[q]
      if (p.hareket === 'kar') { for (let i = 0; i < p.n; i++) { const v = .07 + .09 * ras(i, 1), s = p.boy * (.45 + .75 * ras(i, 2)), y = (ras(i, 3) + sn * v) % 1.25 - .12; koy((ras(i, 4) + .03 * Math.sin(sn * .9 + i)) , y, s, s, sn * (.3 + ras(i, 5)) * (i % 2 ? 1 : -1), Math.min(1, sn) * .85, null, d) } return }
      for (const [w, e] of pencere) { const z = sn - w; if (z < 0 || z > 5) continue; const son = Math.min(1, (5 - z) / .7)
        for (let i = 0; i < p.n; i++) { const j = i + e + q * 17, zi = z - ras(j, 1) * (p.hareket === 'firla' ? 2 : 1.6); if (zi < 0) continue; const s = p.boy * (.7 + .6 * ras(j, 2)), x0 = (i + .5 + .6 * (ras(j, 3) - .5)) / p.n
          if (p.hareket === 'firla') koy(x0 + (ras(j, 4) - .5) * .25 * zi, 1.12 - (1.25 + .35 * ras(j, 5)) * zi + .62 * zi * zi, s, s, (ras(j, 6) - .5) * 5 * zi, son, null, d)
          else koy(x0 + .035 * Math.sin(zi * 2 + j), 1.15 - (.3 + .16 * ras(j, 5)) * zi, s, s, .16 * Math.sin(zi * 1.7 + j), son, null, d) } } })
    const kf = this.t.konfeti; if (kf) for (const [w, e] of pencere) { const z = sn - w; if (z < 0 || z > 5) continue
      for (let i = 0; i < 90; i++) { const j = i + 100 + e, zi = z - ras(j, 1) * 2.2; if (zi < 0) continue; const s = .012 + .012 * ras(j, 2); koy(ras(j, 3) + .04 * Math.sin(zi * 2.4 + j), -.06 + (.3 + .26 * ras(j, 4)) * zi, s, s * 1.7 * Math.cos(zi * (4 + 5 * ras(j, 5)) + j), zi * (ras(j, 6) - .5) * 6, Math.min(1, (5 - z) / .7), kf[i % kf.length]) } }
  }
}

/* ---------- Geçiş önizlemesi: gerçek efekt, kullanıcının kendi kareleriyle ---------- */
export function gecisOnizle(tuval, resimA, resimB, ad, bildir) {
  const W = 360, H = 360, ciz = new Cizer(W, H, tuval), n = new Float32Array(33 ** 3 * 4); let p = 0
  for (let b = 0; b < 33; b++) for (let g = 0; g < 33; g++) for (let r = 0; r < 33; r++) { n[p++] = r / 32; n[p++] = g / 32; n[p++] = b / 32; n[p++] = 1 }
  const l = ciz.lut(n), kat = im => { const c = document.createElement('canvas'), k = Math.min(im.width, im.height); c.width = W; c.height = H; c.getContext('2d').drawImage(im, (im.width - k) / 2, (im.height - k) * .3, k, k, 0, 0, W, H); const d = ciz.doku(); ciz.yukle(d, c); return { b: [1, 1], lut: l, doku: d } }
  let ikili = [kat(resimA), kat(resimB)], bas = null, dur = false, tur = -1, aktif = ad, son = 0
  const kare = z => { if (dur) return; requestAnimationFrame(kare); if (z - son < 30) return; son = z; bas ??= z
    const s = (z - bas) / 1000, SURE = 1.9, no = Math.floor(s / SURE), q = kis((s % SURE - .65) / .85, 0, 1), y = aktif === 'karisik' ? KARISIK[no % KARISIK.length] : aktif, [A, B] = no % 2 ? [ikili[1], ikili[0]] : ikili
    if (no !== tur) { tur = no; bildir?.(y) }
    if (q <= 0) ciz.katman(A, 1, 1); else if (q >= 1) ciz.katman(B, 1, 1); else if (y === 'kesme') ciz.katman(q < .5 ? A : B, 1, 1); else GECIS[y][1](ciz, A, B, q, 1) }
  requestAnimationFrame(kare)
  return { sec(a) { aktif = a; bas = null; tur = -1 }, kapat() { dur = true; ciz.g.getExtension('WEBGL_lose_context')?.loseContext() } }
}

/** Bir sahnenin karelerini sırayla veren okuyucu; aynı anda en fazla iki tanesi açık olur. */
async function sahneAc(s, ciz, W, H, no) {
  const { k } = s, r = k.w / k.h, R = W / H, dar = r < R * .72, y = { no, doku: null }
  y.b = dar ? [r / R, 1] : [1, 1]
  y.lut = ciz.lut(k._lut ??= lut(k.duz, s.renk)); y.doku = ciz.doku()
  const bosalt = () => { ciz.g.deleteTexture(y.doku); ciz.g.deleteTexture(y.lut) }
  if (k.tur === 'foto') {
    const o = Math.min(1, 1.25 * Math.max(W / k.w, H / k.h)), b = await createImageBitmap(k.dosya), c = document.createElement('canvas'), kes = dar ? r : R
    let sw = b.width, sh = b.height; if (!dar) { if (r > R) sw = sh * R; else sh = sw / R }
    c.width = Math.round(sw * o); c.height = Math.round(sh * o); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, (b.width - sw) / 2, (b.height - sh) * .35, sw, sh, 0, 0, c.width, c.height); b.close(); ciz.yukle(y.doku, c, true); c.width = 1
    y.kare = async i => { const q = i / Math.max(1, s.N - 1); y.z = 1 + .07 * (no % 2 ? 1 - q : q) }; y.kapat = async () => bosalt()
    return y
  }
  const g = girdi(k.dosya), v = await g.getPrimaryVideoTrack(), ph = H, pw = dar ? Math.round(H * r / 2) * 2 : W
  const an = function* () { for (let i = 0; i < s.N; i++) yield k.bas0 + s.bas + i / FPS }
  const it = new CanvasSink(v, { width: pw, height: ph, fit: 'cover', poolSize: 3 }).canvasesAtTimestamps(an()); let dolu = false
  y.kare = async () => { const { value, done } = await it.next(); if (!done && value) { ciz.yukle(y.doku, value.canvas, dar); dolu = true } else if (!dolu) throw new Hata(`${k.ad} okunurken sorun çıktı.`) }
  y.kapat = async () => { try { await it.return() } catch {} g.dispose(); bosalt() }
  return y
}

/** Çıktıyı 8 MB'lık parçalar halinde tutar; uzun video belleği doldurmaz. */
function parcaliHedef() {
  const p = [], yama = []; let son = 0
  const w = new WritableStream({ write({ data, position }) { if (position === son) { p.push(new Blob([data])); son += data.byteLength } else yama.push([position, data.slice()]) } })
  return { hedef: new StreamTarget(w, { chunked: true, chunkSize: 8 << 20 }), bitir() {
    let b = new Blob(p, { type: 'video/mp4' })
    for (const [y, d] of yama) b = new Blob([b.slice(0, y), d, b.slice(y + d.byteLength)], { type: 'video/mp4' })
    return b } }
}

export async function filmYap(klipler, t, muzik, bildir) {
  kontrol.iptal = false; t.yaziVar = !!(t.yazi && (t.isim || t.tarih))
  const kisa = t.kalite, uzun = Math.round(kisa * 16 / 9 / 2) * 2, [W, H] = t.yon === 'dikey' ? [kisa, uzun] : [uzun, kisa]
  bildir(0, 'Sahneler diziliyor')
  const vurus = muzik ? vuruslar(muzik) : [], P = t.elle ? elleKur(t.elle.sahne) : planla(klipler, t, vurus), { plan, toplam } = P, tepe = muzik ? tepeler(muzik) : null
  bildir(.01, 'Ses hazırlanıyor'); const ses = await sesYap(P, t, muzik); bak()
  const hiz = kisa >= 1080 ? 12e6 : 6e6, ayar = { width: W, height: H, bitrate: hiz }
  let kodek = null; for (const c of ['avc', 'hevc', 'vp9']) if (await canEncodeVideo(c, ayar)) { kodek = c; break }
  if (!kodek) throw new Hata('Tarayıcın bu boyutta video oluşturamıyor. Telefonunu ve tarayıcını güncelle ya da 720p seç.')
  if (ses && !await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 })) (await import('@mediabunny/aac-encoder')).registerAacEncoder()
  const ciz = new Cizer(W, H), { hedef, bitir } = parcaliHedef(), cikti = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: hedef })
  const vs = new CanvasSource(ciz.c, { codec: kodek, bitrate: hiz, keyFrameInterval: 2, latencyMode: 'quality' }), as = ses && new AudioBufferSource({ codec: 'aac', bitrate: 192000 })
  cikti.addVideoTrack(vs, { frameRate: FPS }); if (as) cikti.addAudioTrack(as)
  let acik = [], kilit = null
  try { kilit = await navigator.wakeLock?.request('screen') } catch {}
  try {
    await cikti.start()
    let yz = null; if (t.yaziVar) { await Promise.all([document.fonts.load('40px Yazi', 'Ağş'), document.fonts.load('600 40px Tarih', 'Ağş')]); yz = [[t.isim, t.tarih], [t.isim, '']].map(([a, b]) => { if (!a && !b) return null; const c = yaziTuvali(W, H, a || '', b), d = ciz.doku(); ciz.yukle(d, c); return d }) }
    const efekt = t.efekt ? await Efekt.ac(ciz, t.efekt).catch(() => null) : null
    plan.forEach(s => { s.renk = t.renk; s.k._lut = null })
    const bas = performance.now(); let sesK = 0
    for (let f = 0; f < toplam; f++) {
      bak(); if (ciz.kayip) throw new Hata('Telefonun belleği yetmedi. Diğer uygulamaları kapatıp 720p ile yeniden dene.')
      const canli = []; plan.forEach((s, i) => { if (f >= s.f0 && f < s.f0 + s.N) canli.push(i) })
      for (const a of acik) if (!canli.includes(a.no)) await a.kapat()
      acik = acik.filter(a => canli.includes(a.no)); for (const i of canli) if (!acik.some(a => a.no === i)) { acik.push(await sahneAc(plan[i], ciz, W, H, i)); acik.sort((a, b) => a.no - b.no) }
      await Promise.all(acik.map(a => a.kare(f - plan[a.no].f0)))
      const kar = Math.min(1, (f + 1) / 18, (toplam - f - 1) / 30)
      if (acik.length > 1) { const y = plan[acik[1].no]; (GECIS[y.gecis] || GECIS.yumusak)[1](ciz, acik[0], acik[1], (f - y.f0 + 1) / (y.T + 1), kar) }
      else ciz.katman(acik[0], 1, kar)
      efekt?.ciz_(f / FPS, toplam / FPS)
      if (yz) { const T1 = plan[1]?.T || 0, T2 = plan[plan.length - 1].T, s = f / FPS, b = plan[0].N / FPS, e = (toplam - f) / FPS, u = plan[plan.length - 1].N / FPS
        const a = Math.min(1, (s - .4) / .7, (b - T1 / FPS - .1 - s) / .6), k = Math.min(1, (u - T2 / FPS - .3 - e) / .6, e / .8)
        if (a > 0 && yz[0]) ciz.yazi(yz[0], a); else if (k > 0 && yz[1] && plan.length > 1) ciz.yazi(yz[1], k) }
      await vs.add(f / FPS, 1 / FPS)
      if (as && (f % FPS === FPS - 1 || f === toplam - 1)) { const h = Math.min(ses.length, Math.round((f + 1) / FPS * 48000)); if (h > sesK) { const b = new AudioBuffer({ length: h - sesK, numberOfChannels: 2, sampleRate: 48000 }); for (let c = 0; c < 2; c++) b.copyToChannel(ses.getChannelData(c).subarray(sesK, h), c); await as.add(b); sesK = h } }
      if (f % 10 === 0) { const g = (performance.now() - bas) / 1000, kal = f > 60 ? g / f * (toplam - f) : null; bildir(.03 + .96 * f / toplam, 'Video oluşturuluyor', kal, ciz.c); if (f % 30 === 0) await new Promise(r => setTimeout(r)) }
    }
    bildir(.99, 'Dosya tamamlanıyor'); await cikti.finalize()
    return { blob: bitir(), vurus, tepe, sure: toplam / FPS, sahne: plan.length, W, H, kodek, hiz: toplam / ((performance.now() - bas) / 1000), plan }
  } catch (h) { try { await cikti.cancel() } catch {} throw h }
  finally { for (const a of acik) try { await a.kapat() } catch {} ciz.kapat(); try { await kilit?.release() } catch {} }
}
