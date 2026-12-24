// Canlı önizleme: videoyu kaydetmeden, gerçek zamanlı oynatır.
import { Cizer, sahneAc, kareCiz } from './cizim.js'
import { FPS } from './plan.js'

export class Oynatici {
  constructor(tuval, W, H) { this.tuval = tuval; this.acik = new Map(); this.f = 0; this.oynuyor = false; this.surum = 0; this.ses = null; this.kirli = true; this.boyutla(W, H); this.dongu() }
  boyutla(W, H) { if (this.ciz?.W === W && this.ciz?.H === H) return; this.kapatSahneler(); const eski = this.tuval; if (this.ciz) { const y = eski.cloneNode(); eski.replaceWith(y); this.tuval = y; this.ciz.g.getExtension('WEBGL_lose_context')?.loseContext() } this.ciz = new Cizer(W, H, this.tuval); this.kirli = true; this.surum++ }
  /** Yeni plan; oynatma yeri korunur */
  kur(F, bas) { const eski = this.F; this.F = F; this.surum++; if (!eski || eski.plan !== F.plan || eski.t.renk !== F.t.renk) this.kapatSahneler(); if (bas != null) this.f = bas; this.f = Math.min(this.f, F.toplam - 1); this.kirli = true; if (this.oynuyor) this.saat() }
  sesKoy(b) { this.ses = b; if (this.oynuyor) this.sesBagla() }
  get sn() { return this.f / FPS }
  saat() { this.bas = performance.now() - this.f / FPS * 1000; this.sesBagla() }
  static baglam() { if (!Oynatici.ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {} Oynatici.ctx = new AudioContext({ latencyHint: 'interactive' }) } if (Oynatici.ctx.state !== 'running') Oynatici.ctx.resume().catch(() => {}); return Oynatici.ctx }
  sesKes() { try { this.dugum?.stop() } catch {} this.dugum = null }
  sesBagla() { this.sesKes(); if (!this.ses || !Oynatici.ctx) return; const c = Oynatici.ctx, d = c.createBufferSource(), t = (performance.now() - this.bas) / 1000; if (t >= this.ses.duration) return; d.buffer = this.ses; d.connect(c.destination); d.start(0, Math.max(0, t)); this.dugum = d }
  oynat() { if (this.oynuyor || !this.F) return; Oynatici.baglam(); this.oynuyor = true; if (this.f >= this.F.toplam - 2) this.f = 0; this.saat(); this.degisti?.() }
  dur() { if (!this.oynuyor) return; this.oynuyor = false; this.sesKes(); this.degisti?.() }
  git(sn) { if (!this.F) return; this.f = Math.min(this.F.toplam - 1, Math.max(0, Math.round(sn * FPS))); this.kirli = true; if (this.oynuyor) this.saat() }
  kapatSahneler() { for (const p of this.acik?.values() || []) p.then(y => y.kapat(), () => {}); this.acik?.clear() }
  al(no) { if (!this.acik.has(no)) { const p = sahneAc(this.F.plan[no], this.ciz, this.F.t.renk, no, true); p.catch(() => {}); this.acik.set(no, p) } return this.acik.get(no) }
  async dongu() {
    while (!this.kapali) {
      await new Promise(r => requestAnimationFrame(r)); if (!this.F || this.uyku) continue
      if (this.oynuyor) { const f = Math.floor((performance.now() - this.bas) / 1000 * FPS); if (f >= this.F.toplam) { this.f = 0; this.saat(); this.kirli = true } else if (f === this.f && !this.kirli) continue; else this.f = f }
      else if (!this.kirli) continue
      this.kirli = false; const F = this.F, f = this.f, s = this.surum
      try {
        const canli = [], yakin = []; F.plan.forEach((p, i) => { if (f >= p.f0 && f < p.f0 + p.N) canli.push(i); else if (this.oynuyor && p.f0 > f && p.f0 - f < 28) yakin.push(i) })
        for (const [no, p] of this.acik) if (!canli.includes(no) && !yakin.includes(no)) { this.acik.delete(no); p.then(y => y.kapat(), () => {}) }
        for (const i of yakin) if (!this.acik.has(i)) this.al(i).then(y => y.kare(0)).catch(() => {})   // kesme anında takılmasın
        const l = await Promise.all(canli.map(i => this.al(i))); if (s !== this.surum) { this.kirli = true; continue }
        await Promise.all(l.map(y => y.kare(f - y.s.f0))); if (s !== this.surum) { this.kirli = true; continue }
        kareCiz(this.ciz, F, f, l); this.hazir = true; this.kare?.(f)
      } catch (h) { if (s === this.surum) { console.warn(h); this.hata?.(h) } }
    }
  }
  kapat() { this.kapali = true; this.dur(); this.kapatSahneler(); this.ciz.g.getExtension('WEBGL_lose_context')?.loseContext() }
}
