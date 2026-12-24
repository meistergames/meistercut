import { Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink } from 'mediabunny'
import { dengele, kis } from './renk.js'

export class Hata extends Error {}
const luma = (r, g, b) => .2126 * r + .7152 * g + .0722 * b
/* ---------- İnceleme ---------- */
export const girdi = f => new Input({ source: new BlobSource(f), formats: ALL_FORMATS })

/** Bir dosyayı açar, küçük karelerine bakıp netlik/hareket/ışık puanı çıkarır. */
export async function incele(dosya) {
  const k = { dosya, ad: dosya.name, tur: 'video' }
  if (dosya.type.startsWith('image/')) {
    let b; try { b = await createImageBitmap(dosya) } catch { throw new Hata('Bu fotoğraf türü açılamadı.') }
    Object.assign(k, { tur: 'foto', w: b.width, h: b.height, sure: Infinity, ses: false })
    k.kw = 160; k.kh = Math.max(2, Math.round(160 * b.height / b.width)); const c = document.createElement('canvas'); c.width = k.kw; c.height = k.kh
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, k.kw, k.kh); b.close(); k.orta = x.getImageData(0, 0, k.kw, k.kh).data
    { const b2 = await createImageBitmap(dosya), c2 = document.createElement('canvas'); c2.width = 300; c2.height = Math.round(300 * k.h / k.w); c2.getContext('2d').drawImage(b2, 0, 0, 300, c2.height); b2.close(); k.kucuk = c2.toDataURL('image/jpeg', .8); k.oran = c2 } k.duz = dengele([k.orta]); k.puan = [.6]; k.adim = 1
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
    { const b = await new CanvasSink(v, { width: 300 }).getCanvas(k.bas0 + k.sure / 2), c = document.createElement('canvas'); c.width = 300; c.height = Math.max(2, Math.round(300 * k.h / k.w)); const x = c.getContext('2d'); if (b) x.drawImage(b.canvas, 0, 0, c.width, c.height); k.kucuk = c.toDataURL('image/jpeg', .8); k.oran = c }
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

/** Müziğin dalga çizgisi (saniyede 20 nokta) */
export function tepeler(b) { const x = b.getChannelData(0), h = Math.floor(b.sampleRate / 20), o = []; for (let i = 0; i + h <= x.length; i += h) { let m = 0; for (let j = i; j < i + h; j += 9) { const a = Math.abs(x[j]); if (a > m) m = a } o.push(m) } return o }
/** Bir çekimden tek küçük kare */
export async function kareAl(k, zaman) {
  if (k.tur === 'foto') return k.kucuk
  const g = girdi(k.dosya); try { const b = await new CanvasSink(await g.getPrimaryVideoTrack(), { width: 160 }).getCanvas(k.bas0 + kis(zaman, 0, k.sure - .1)); if (!b) return k.kucuk; const c = document.createElement('canvas'); c.width = b.canvas.width; c.height = b.canvas.height; c.getContext('2d').drawImage(b.canvas, 0, 0); return c.toDataURL('image/jpeg', .75) } finally { g.dispose() }
}

