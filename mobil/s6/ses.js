import { AudioBufferSink } from 'mediabunny'
import { FPS } from './plan.js'
import { girdi, Hata } from './analiz.js'

/* ---------- Ses ---------- */
const rms = a => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 7) { s += a[i] * a[i]; n++ } return Math.sqrt(s / Math.max(1, n)) }
export async function sesYap({ plan, toplam }, t, muzik, bak) {
  let mgs = 0; const e = t, ortam = e.ortam, m0 = e?.muzikBas || 0, msv = e?.muzikSes ?? 1
  const sure = toplam / FPS, o = new OfflineAudioContext(2, Math.ceil(sure * 48000), 48000), sik = o.createDynamicsCompressor()
  sik.threshold.value = -6; sik.ratio.value = 12; sik.attack.value = .003; sik.connect(o.destination)
  const mg = o.createGain(); mg.connect(sik); let var_ = false
  if (muzik) {
    const g = msv * .16 / Math.max(.01, rms(muzik.getChannelData(0))); mg.gain.setValueAtTime(g, 0)
    for (let p = 0, o0 = Math.min(m0, Math.max(0, muzik.duration - 1)); p < sure;) { const b = o.createBufferSource(), k = o.createGain(), L = muzik.duration - o0; b.buffer = muzik; b.connect(k).connect(mg); if (p) { k.gain.setValueAtTime(0, p); k.gain.linearRampToValueAtTime(1, p + 1.5) } if (p + L < sure && L > 4) { k.gain.setValueAtTime(1, p + L - 1.5); k.gain.linearRampToValueAtTime(0, p + L) } b.start(p, o0); p += Math.max(L - 1.5, 1); o0 = 0 }
    var_ = true
    mgs = g
  }
  if (ortam > 0) for (const [i, s] of plan.entries()) {
    const duzey = ortam * (s.ses ?? 1); bak?.(); if (!s.k.ses || duzey <= 0) continue
    const g = girdi(s.k.dosya)
    try {
      const a = await g.getPrimaryAudioTrack(), b0 = s.k.bas0 + s.bas, L = s.N / FPS, z = s.f0 / FPS, p = []
      for await (const b of new AudioBufferSink(a).buffers(b0, b0 + L)) p.push(b)
      if (!p.length) continue
      const r = Math.sqrt(p.reduce((q, b) => q + rms(b.buffer.getChannelData(0)) ** 2, 0) / p.length), sv = duzey * Math.min(5, .13 / Math.max(.004, r))
      const k = o.createGain(), e1 = Math.min(L / 3, Math.max(s.T / FPS, .05)), e2 = Math.min(L / 3, Math.max((plan[i + 1]?.T || 0) / FPS, .05)); k.connect(sik)
      k.gain.setValueAtTime(0, z); k.gain.linearRampToValueAtTime(sv, z + e1); k.gain.setValueAtTime(sv, z + L - e2); k.gain.linearRampToValueAtTime(0, z + L)
      for (const b of p) { const c = o.createBufferSource(), d = b.timestamp - b0; c.buffer = b.buffer; c.connect(k); c.start(Math.max(0, z + d), Math.max(0, -d)) }
      if (muzik && duzey >= .6 && r > .012) { mg.gain.setTargetAtTime(mgs * .25, Math.max(0, z - .15), .12); mg.gain.setTargetAtTime(mgs, z + L - .2, .25) }
      var_ = true
    } catch (h) { if (h instanceof Hata) throw h } finally { g.dispose() }
  }
  if (!var_) return null
  const son = await o.startRendering(); let tepe = 0; for (let c = 0; c < 2; c++) for (const v of son.getChannelData(c)) if (Math.abs(v) > tepe) tepe = Math.abs(v)
  const kazanc = tepe > .84 ? .84 / tepe : 1, w = Math.min(son.length, 1.6 * 48000) | 0
  for (let c = 0; c < 2; c++) { const d = son.getChannelData(c); if (kazanc < 1) for (let i = 0; i < d.length; i++) d[i] *= kazanc; for (let i = 0; i < w; i++) d[d.length - 1 - i] *= i / w }
  return son
}

