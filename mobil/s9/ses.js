import { AudioBufferSink } from 'mediabunny'
import { FPS } from './plan.js'
import { girdi } from './analiz.js'

/* ---------- Ortak ---------- */
const rms = a => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 7) { s += a[i] * a[i]; n++ } return Math.sqrt(s / Math.max(1, n)) }
const gucler = new WeakMap(), guc = m => { if (!gucler.has(m)) gucler.set(m, rms(m.getChannelData(0))); return gucler.get(m) }
const sikistir = o => { const s = o.createDynamicsCompressor(); s.threshold.value = -6; s.ratio.value = 12; s.attack.value = .003; s.connect(o.destination); return s }

/** Bir sahnenin çekim sesi, tek parça. Okunamazsa null: bir çekim yüzünden bütün ses susmasın. */
async function sahneSes(s) {
  if (!s.k.ses) return null
  const g = girdi(s.k.dosya), b0 = s.k.bas0 + s.bas, L = s.N / FPS
  try {
    const a = await g.getPrimaryAudioTrack(); if (!a) return null; let t = null
    for await (const { buffer: b, timestamp } of new AudioBufferSink(a).buffers(b0, b0 + L)) {
      if (!t) t = new AudioBuffer({ numberOfChannels: Math.min(2, b.numberOfChannels), length: Math.ceil(L * b.sampleRate), sampleRate: b.sampleRate })
      const y = Math.round((timestamp - b0) * t.sampleRate), d = Math.max(0, -y); if (y >= t.length || d >= b.length || b.sampleRate !== t.sampleRate) continue
      for (let c = 0; c < t.numberOfChannels; c++) t.copyToChannel(b.getChannelData(Math.min(c, b.numberOfChannels - 1)).subarray(d), c, Math.max(0, y))
    }
    return t && { b: t, r: rms(t.getChannelData(0)) }
  } catch (h) { console.warn('Çekim sesi okunamadı', h); return null } finally { g.dispose() }
}
/** Müziği filmin t anından başlayarak dizer. sifir: filmin 0. saniyesinin bağlamdaki zamanı */
function muzikDiz(o, muzik, hedef, bas, sure, sifir, t) {
  const l = []
  for (let p = 0, o0 = Math.min(bas, Math.max(0, muzik.duration - 1)); p < sure;) {
    const L = muzik.duration - o0
    if (p + L > t + .05) {
      const b = o.createBufferSource(), k = o.createGain(), z = sifir + p; b.buffer = muzik; b.connect(k).connect(hedef)
      if (p > t) { k.gain.setValueAtTime(0, z); k.gain.linearRampToValueAtTime(1, z + 1.5) }
      if (p + L < sure && L > 4 && p + L - 1.5 > t) { k.gain.setValueAtTime(1, z + L - 1.5); k.gain.linearRampToValueAtTime(0, z + L) }
      b.start(Math.max(z, sifir + t), o0 + Math.max(0, t - p)); l.push(b)
    }
    p += Math.max(L - 1.5, 1); o0 = 0
  }
  return l
}
/** Bir sahnenin sesini dizer, konuşma varsa müziği kısar */
function sahneDiz(o, s, sonrakiT, v, duzey, hedef, mg, mgs, sifir, simdi) {
  const L = s.N / FPS, z = sifir + s.f0 / FPS, sv = duzey * Math.min(5, .13 / Math.max(.004, v.r)), bas = Math.max(z, simdi); if (z + L - bas < .06) return null
  const k = o.createGain(), b = o.createBufferSource(), e1 = Math.min(L / 3, Math.max(s.T / FPS, .05)), e2 = Math.min(L / 3, Math.max(sonrakiT / FPS, .05)); b.buffer = v.b; b.connect(k).connect(hedef)
  k.gain.setValueAtTime(0, bas); k.gain.linearRampToValueAtTime(sv, Math.min(bas + e1, z + L - .03)); const c = Math.max(bas + e1, z + L - e2); if (c < z + L) { k.gain.setValueAtTime(sv, c); k.gain.linearRampToValueAtTime(0, z + L) }
  b.start(bas, bas - z, z + L - bas)
  if (mg && duzey >= .6 && v.r > .012) { mg.gain.setTargetAtTime(mgs * .25, Math.max(simdi, z - .15), .12); mg.gain.setTargetAtTime(mgs, Math.max(simdi + .01, z + L - .2), .25) }
  return b
}
const muzikGuc = (a) => a.muzikSes * .16 / Math.max(.01, guc(a.muzik))

/* ---------- Kayıt için: bütün ses tek seferde ---------- */
export async function sesYap({ plan, toplam }, S, muzik, bak) {
  const sure = toplam / FPS, o = new OfflineAudioContext(2, Math.ceil(sure * 48000), 48000), sik = sikistir(o); let mg = null, mgs = 0, dolu = false
  if (muzik) { mg = o.createGain(); mg.connect(sik); mgs = muzikGuc({ muzik, muzikSes: S.muzikSes }); mg.gain.setValueAtTime(mgs, 0); muzikDiz(o, muzik, mg, S.muzikBas, sure, 0, 0); dolu = true }
  for (const [i, s] of plan.entries()) { const duzey = S.ortam * (s.ses ?? 1); bak?.(); if (duzey <= 0) continue; const v = await sahneSes(s); if (v) { sahneDiz(o, s, plan[i + 1]?.T || 0, v, duzey, sik, mg, mgs, 0, 0); dolu = true } }
  if (!dolu) return null
  const son = await o.startRendering(); let tepe = 0; for (let c = 0; c < 2; c++) for (const v of son.getChannelData(c)) if (Math.abs(v) > tepe) tepe = Math.abs(v)
  const kazanc = tepe > .84 ? .84 / tepe : 1, w = Math.min(son.length, 1.6 * 48000) | 0
  for (let c = 0; c < 2; c++) { const d = son.getChannelData(c); if (kazanc < 1) for (let i = 0; i < d.length; i++) d[i] *= kazanc; for (let i = 0; i < w; i++) d[d.length - 1 - i] *= i / w }
  return son
}

/* ---------- Önizleme için: karıştırmadan, canlı ---------- */
export class CanliSes {
  static ctx = null; static uyan = null
  /** Dokunuşla çağrılınca telefon sese izin verir */
  static ac() {
    if (!CanliSes.ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {} CanliSes.ctx = new AudioContext({ latencyHint: 'playback' }); CanliSes.ctx.onstatechange = () => { if (CanliSes.calisiyor) CanliSes.uyan?.() } }
    if (!CanliSes.calisiyor) CanliSes.ctx.resume().catch(() => {}); return CanliSes.ctx
  }
  static get calisiyor() { return CanliSes.ctx?.state === 'running' }
  onbellek = new Map(); sira = Promise.resolve(); no = 0; b = null
  static imza = (F, a) => [a.muzik ? guc(a.muzik) + '/' + a.muzik.length : 0, a.muzikBas, a.muzikSes, a.ortam, ...F.plan.map(s => `${s.k.ad}|${s.bas}|${s.f0}|${s.N}|${s.T}|${s.ses ?? 1}`)].join()
  bagla(F, a, t) {
    this.kes(); if (!CanliSes.calisiyor) return
    const c = CanliSes.ctx, sure = F.toplam / FPS, simdi = c.currentTime + .04, sifir = simdi - t, ana = c.createGain(), kal = sure - t, v = Math.min(1, kal / 1.6), sik = sikistir(c); if (kal < .1) return sik.disconnect()
    ana.connect(sik); ana.gain.setValueAtTime(0, simdi); ana.gain.linearRampToValueAtTime(v, simdi + .04); ana.gain.setValueAtTime(v, Math.max(simdi + .04, sifir + sure - 1.6)); ana.gain.linearRampToValueAtTime(0, sifir + sure)
    let mg = null, mgs = 0, dugum = []; if (a.muzik) { mg = c.createGain(); mg.connect(ana); mgs = muzikGuc(a); mg.gain.setValueAtTime(mgs, simdi); dugum = muzikDiz(c, a.muzik, mg, a.muzikBas, sure, sifir, t) }
    this.b = { F, a, sifir, ana, sik, mg, mgs, dugum, dizili: new Set(), imza: CanliSes.imza(F, a) }; this.ilerle(t)
  }
  /** Yaklaşan sahnelerin sesini önden hazırlar */
  ilerle(t) {
    const b = this.b; if (!b || b.a.ortam <= 0) return
    b.F.plan.forEach((s, i) => {
      const z = s.f0 / FPS, duzey = b.a.ortam * (s.ses ?? 1); if (b.dizili.has(i) || z > t + 4 || z + s.N / FPS < t + .1) return
      b.dizili.add(i); if (!s.k.ses || duzey <= 0) return
      this.sira = this.sira.then(async () => {
        if (this.b !== b) return; const an = `${s.k.ad}|${s.bas}|${s.N}`; let v = this.onbellek.get(s.k)?.[an]
        if (v === undefined) { v = await sahneSes(s); this.onbellek.delete(s.k); this.onbellek.set(s.k, { [an]: v }); if (this.onbellek.size > 5) this.onbellek.delete(this.onbellek.keys().next().value) }
        if (v && this.b === b) { const d = sahneDiz(CanliSes.ctx, s, b.F.plan[i + 1]?.T || 0, v, duzey, b.ana, b.mg, b.mgs, b.sifir, CanliSes.ctx.currentTime + .02); if (d) b.dugum.push(d) }
      }).catch(h => console.warn(h))
    })
  }
  kes() {
    const b = this.b; this.b = null; if (!b) return; const c = CanliSes.ctx, n = c.currentTime, g = b.ana.gain, v = g.value
    g.cancelScheduledValues(0); g.setValueAtTime(v, n); g.linearRampToValueAtTime(0, n + .04); setTimeout(() => { for (const d of b.dugum) try { d.stop() } catch {} b.ana.disconnect(); b.sik.disconnect() }, 120)
  }
}
