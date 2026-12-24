// Videoyu tam kalitede kaydeder. Her şey telefonda olur.
import { Output, Mp4OutputFormat, StreamTarget, CanvasSource, AudioBufferSource, canEncodeAudio, canEncodeVideo } from 'mediabunny'
import { Cizer, sahneAc, kareCiz } from './cizim.js'
import { FPS } from './plan.js'
import { Hata } from './analiz.js'

export const kontrol = { iptal: false }
export const bak = () => { if (kontrol.iptal) throw new Hata('Durduruldu.') }
/** Çıktıyı 8 MB'lık parçalar halinde tutar; uzun video belleği doldurmaz. */
function parcaliHedef() {
  const p = [], yama = []; let son = 0
  const w = new WritableStream({ write({ data, position }) { if (position === son) { p.push(new Blob([data])); son += data.byteLength } else yama.push([position, data.slice()]) } })
  return { hedef: new StreamTarget(w, { chunked: true, chunkSize: 8 << 20 }), bitir() {
    let b = new Blob(p, { type: 'video/mp4' })
    for (const [y, d] of yama) b = new Blob([b.slice(0, y), d, b.slice(y + d.byteLength)], { type: 'video/mp4' })
    return b } }
}

export async function kaydet(F, ses, W, H, bildir) {
  kontrol.iptal = false; const { plan, toplam, t } = F, hiz = Math.min(W, H) >= 1080 ? 12e6 : 6e6
  let kodek = null; for (const c of ['avc', 'hevc', 'vp9']) if (await canEncodeVideo(c, { width: W, height: H, bitrate: hiz })) { kodek = c; break }
  if (!kodek) throw new Hata('Tarayıcın bu boyutta video oluşturamıyor. Telefonunu ve tarayıcını güncelle ya da 720p seç.')
  if (ses && !await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 })) (await import('@mediabunny/aac-encoder')).registerAacEncoder()
  const ciz = new Cizer(W, H), { hedef, bitir } = parcaliHedef(), cikti = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: hedef })
  const vs = new CanvasSource(ciz.c, { codec: kodek, bitrate: hiz, keyFrameInterval: 2, latencyMode: 'quality' }), as = ses && new AudioBufferSource({ codec: 'aac', bitrate: 192000 })
  cikti.addVideoTrack(vs, { frameRate: FPS }); if (as) cikti.addAudioTrack(as)
  let acik = [], kilit = null; try { kilit = await navigator.wakeLock?.request('screen') } catch {}
  try {
    await cikti.start(); const bas = performance.now(); let sesK = 0
    for (let f = 0; f < toplam; f++) {
      bak(); if (ciz.kayip) throw new Hata('Telefonun belleği yetmedi. Diğer uygulamaları kapatıp 720p ile yeniden dene.')
      const canli = []; plan.forEach((s, i) => { if (f >= s.f0 && f < s.f0 + s.N) canli.push(i) })
      for (const a of acik) if (!canli.includes(a.no)) await a.kapat()
      acik = acik.filter(a => canli.includes(a.no)); for (const i of canli) if (!acik.some(a => a.no === i)) { acik.push(await sahneAc(plan[i], ciz, t.renk, i)); acik.sort((a, b) => a.no - b.no) }
      await Promise.all(acik.map(a => a.kare(f - a.s.f0))); kareCiz(ciz, F, f, acik); await vs.add(f / FPS, 1 / FPS)
      if (as && (f % FPS === FPS - 1 || f === toplam - 1)) { const h = Math.min(ses.length, Math.round((f + 1) / FPS * 48000)); if (h > sesK) { const b = new AudioBuffer({ length: h - sesK, numberOfChannels: 2, sampleRate: 48000 }); for (let c = 0; c < 2; c++) b.copyToChannel(ses.getChannelData(c).subarray(sesK, h), c); await as.add(b); sesK = h } }
      if (f % 8 === 0) { const g = (performance.now() - bas) / 1000; bildir(f / toplam, f > 60 ? g / f * (toplam - f) : null, ciz.c); if (f % 32 === 0) await new Promise(r => setTimeout(r)) }
    }
    bildir(1, null, ciz.c); await cikti.finalize()
    return { blob: bitir(), sure: toplam / FPS, sahne: plan.length, W, H, kodek, hiz: toplam / ((performance.now() - bas) / 1000) }
  } catch (h) { try { await cikti.cancel() } catch {} throw h }
  finally { for (const a of acik) try { await a.kapat() } catch {} ciz.kapat(); try { await kilit?.release() } catch {} }
}
