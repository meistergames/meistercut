// Hareketli başlıklar. p: başlangıçtan beri geçen saniye, kal: bitişe kalan saniye.
export const yaziBitti = 1.9
export const YAZILAR = { sinema: 'Sinema', zarif: 'Zarif', blok: 'Afiş', sade: 'Sade', dergi: 'Dergi', retro: 'Retro', senlik: 'Kutlama' }
const FONT = ['600 40px Hanken', '40px Anton', '600 40px Bodoni', '500 40px Cormorant', 'italic 500 40px Cormorant', 'italic 700 40px Playfair', '500 40px Jost']
let hazir; export const yaziHazirla = () => hazir ||= Promise.all(FONT.map(f => document.fonts.load(f, 'AğşİÇ&')))
const cik = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4
const buyuk = s => s.toLocaleUpperCase('tr')

/** Harf aralıklı satır; her tarayıcıda aynı görünsün diye harf harf çizilir. */
function aralik(x, s, X, Y, a, hiza, her) {
  const h = [...s], g = h.map(c => x.measureText(c).width), top = g.reduce((q, w) => q + w + a, -a); let k = hiza === 'sol' ? X : X - top / 2; x.textAlign = 'left'
  h.forEach((c, i) => { if (her) her(i, h.length, () => x.fillText(c, k, Y)); else x.fillText(c, k, Y); k += g[i] + a }); return top
}
const olc = (x, s, a) => [...s].reduce((q, c) => q + x.measureText(c).width + a, -a)
/** Kelimeleri dengeli satırlara böler */
function bol(s, azami) { const k = s.split(/\s+/).filter(Boolean); if (k.length < 2 || s.length <= azami) return [k.join(' ')]; const n = Math.min(3, Math.ceil(s.length / azami)), hed = s.length / n, o = ['']; for (const w of k) { const y = o[o.length - 1]; if (y && y.length + w.length / 2 > hed && o.length < n) o.push(w); else o[o.length - 1] = y ? y + ' ' + w : w } return o }
function sigdir(x, font, boy, metin, W) { let b = boy; for (let i = 0; i < 40; i++) { x.font = font(b); if (Math.max(...metin.map(m => x.measureText(m).width)) <= W || b < 10) break; b *= .95 } return b }
function maske(x, X, Y, w, h, f) { x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); f(); x.restore() }

export function yaziCiz(x, W, H, stil, isim, tarih, vurgu, p, kal) {
  const B = Math.min(W, H), dik = H > W, c = Math.min(1, Math.max(0, kal / .45)); isim = (isim || '').trim(); tarih = (tarih || '').trim(); if (!isim) { isim = tarih; tarih = '' } if (!isim) return
  x.save(); x.globalAlpha = c; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'
  const perde = (y0, y1, k) => { const g = x.createLinearGradient(0, y0 * H, 0, y1 * H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(0,0,0,${k * cik(p / .8)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, y0 * H, W, (y1 - y0) * H) }
  const alttan = k => { const g = x.createLinearGradient(0, H * .45, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k * cik(p / .8)})`); x.fillStyle = g; x.fillRect(0, H * .45, W, H * .55) }
  const golge = (k, b) => { x.shadowColor = `rgba(0,0,0,${k})`; x.shadowBlur = b * B }
  if (stil === 'sinema') {
    perde(.2, .8, .34); golge(.3, .02); const l = bol(buyuk(isim), dik ? 13 : 24), e = cik(p / 1.7); let b = Math.min(B * .092, H * .12), a = 0; const f = q => `500 ${q}px Cormorant`
    for (;;) { x.font = f(b); a = b * (.2 + .16 * (1 - e)); if (Math.max(...l.map(s => olc(x, s, b * .36))) <= W * .88 || b < 12) break; b *= .95 }
    const sy = b * 1.25, y0 = H * .5 - (l.length - 1) * sy / 2 + b * .3; x.fillStyle = '#fff'; l.forEach((s, i) => aralik(x, s, W / 2, y0 + i * sy, a, 'orta', (n, N, ciz) => { x.globalAlpha = c * cik((p - .035 * n - .15 * i) / 1.1); ciz() })); x.globalAlpha = c
    const y1 = y0 + (l.length - 1) * sy + b * .62, k = cik((p - .7) / .9); x.fillRect(W / 2 - B * .09 * k, y1, B * .18 * k, Math.max(1, B * .0016))
    if (tarih) { x.globalAlpha = c * .92 * cik((p - .9) / .8); x.font = `500 ${b * .34}px Jost`; aralik(x, buyuk(tarih), W / 2, y1 + b * .68, b * .13) }
  } else if (stil === 'zarif') {
    perde(.18, .86, .3); golge(.28, .025); const m = isim.match(/^(.+?)\s*(&|\+|ve)\s*(.+)$/i), l = m ? [m[1], m[2].length > 1 ? '&' : m[2], m[3]] : bol(isim, 13), f = q => `italic 500 ${q}px Cormorant`, b = sigdir(x, f, Math.min(B * .2, H * .2), l, W * .84), sy = b * (m ? .82 : .95), y0 = H * .5 - (l.length - 1) * sy / 2 + b * .22
    x.fillStyle = '#fffdf8'; x.textAlign = 'center'; l.forEach((s, i) => { const e = cik((p - .22 * i) / 1.2), k = m && i === 1; x.globalAlpha = c * e * (k ? .85 : 1); x.font = f(k ? b * .6 : b); x.fillText(s, W / 2, y0 + i * sy + (1 - e) * b * .22 - (k ? b * .08 : 0)) })
    if (tarih) { const e = cik((p - .8) / .9), y = y0 + (l.length - 1) * sy + b * .62; x.globalAlpha = c * e; x.font = `500 ${b * .155}px Jost`; const w = aralik(x, buyuk(tarih), W / 2, y, b * .05), h = Math.max(1, B * .0015), g = b * .4 * e; x.fillRect(W / 2 - w / 2 - b * .14 - g, y - b * .055, g, h); x.fillRect(W / 2 + w / 2 + b * .14, y - b * .055, g, h) }
  } else if (stil === 'blok') {
    perde(.15, .9, .25); const l = bol(buyuk(isim), dik ? 9 : 18), GW = W * (dik ? .86 : .62), q = l.map(s => { x.font = '100px Anton'; return Math.min(100 * GW / x.measureText(s).width, H * (dik ? .17 : .27)) }), yk = q.map(b => b * .98), top = yk.reduce((a, b) => a + b, 0); let y = H * .5 - top / 2
    l.forEach((s, i) => { const b = q[i], e = cik((p - .09 * i) / .5), v = 1 - cik((p - .09 * i) / .9); y += yk[i]; x.font = `${b}px Anton`; const w = x.measureText(s).width; maske(x, 0, y - b * 1.02, W, b * 1.12, () => { golge(.22, .02); x.fillStyle = i === l.length - 1 && l.length > 1 ? vurgu : '#fff'; x.translate(W / 2, y - b * .08 + (1 - e) * b * 1.15); x.scale(1 + .06 * v, 1); x.textAlign = 'center'; x.fillText(s, 0, 0) }) })
    if (tarih) { const e = cik((p - .35) / .5), b = B * .036; x.font = `600 ${b}px Jost`; const s = buyuk(tarih), w = olc(x, s, b * .08) + b * 1.5, Y = y + b * .75; x.fillStyle = vurgu; x.fillRect(W / 2 - w / 2, Y, w * e, b * 1.95); maske(x, W / 2 - w / 2, Y, w * e, b * 1.95, () => { x.fillStyle = '#101014'; aralik(x, s, W / 2, Y + b * 1.33, b * .08) }) }
  } else if (stil === 'dergi') {
    alttan(.55); const l = bol(isim, dik ? 11 : 20), f = q => `600 ${q}px Bodoni`, b = sigdir(x, f, Math.min(B * .165, H * .2), l, W * .86), M = W * .07, sy = b * .98, y1 = H * (dik ? .84 : .86); x.fillStyle = '#fff'; x.textAlign = 'left'
    l.forEach((s, i) => { const e = cik((p - .12 * i) / .9), y = y1 - (l.length - 1 - i) * sy; maske(x, 0, y - b * .95, W, b * 1.25, () => { x.font = f(b); x.fillText(s, M, y + (1 - e) * b * 1.2) }) })
    const e = cik((p - .4) / 1), yu = y1 - l.length * sy - b * .12; x.fillRect(M, yu, (W - 2 * M) * e, Math.max(1, B * .002)); if (tarih) { x.globalAlpha = c * cik((p - .7) / .7); x.font = `500 ${B * .03}px Jost`; aralik(x, buyuk(tarih), M, yu - B * .022, B * .006, 'sol') }
  } else if (stil === 'retro') {
    perde(.2, .85, .2); const l = bol(isim, dik ? 13 : 24), f = q => `italic 700 ${q}px Playfair`, b = sigdir(x, f, Math.min(B * .135, H * .17), l, W * .8), sy = b * 1.12, y0 = H * .5 - (l.length - 1) * sy / 2 + b * .3, uz = l.join('').length; let n = 0
    x.textAlign = 'left'; l.forEach((s, i) => { const y = y0 + i * sy; x.font = f(b); const X = W / 2 - x.measureText(s).width / 2; [...s].forEach((h, j) => { const o = x.measureText(s.slice(0, j)).width; x.globalAlpha = c * cik((p - n++ * Math.min(.06, 1 / uz)) / .35); x.fillStyle = '#7a2413'; x.fillText(h, X + o + b * .035, y + b * .035); x.fillStyle = '#ffe7b0'; x.fillText(h, X + o, y) }) })
    if (tarih) { x.globalAlpha = c * cik((p - 1) / .6); x.fillStyle = '#ffe7b0'; x.font = `500 ${b * .3}px Jost`; aralik(x, buyuk(tarih), W / 2, y0 + (l.length - 1) * sy + b * .72, b * .06) }
  } else if (stil === 'senlik') {
    perde(.15, .88, .3); golge(.3, .02); const l = bol(isim, dik ? 11 : 20), f = q => `italic 700 ${q}px Playfair`, b = sigdir(x, f, Math.min(B * .17, H * .2), l, W * .84), sy = b * 1.04, y0 = H * .5 - (l.length - 1) * sy / 2 + b * .26; let n = 0; x.fillStyle = '#fff'
    l.forEach((s, i) => { x.font = f(b); const w = x.measureText(s).width; x.textAlign = 'left'; let o = ''; for (const k of s.split(' ')) { const t = (p - .13 * n++) / .75, e = cik(t), X = W / 2 - w / 2 + x.measureText(o).width, kw = x.measureText(k).width; x.save(); x.globalAlpha = c * Math.min(1, e * 1.4); x.translate(X + kw / 2, y0 + i * sy - b * .3); const z = .82 + .18 * e + .05 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI); x.scale(z, z); x.fillText(k, -kw / 2, b * .3); x.restore(); o += k + ' ' } })
    if (tarih) { x.globalAlpha = c * cik((p - .75) / .7); x.fillStyle = vurgu; x.font = `600 ${b * .19}px Jost`; aralik(x, buyuk(tarih), W / 2, y0 + (l.length - 1) * sy + b * .55, b * .055) }
  } else {
    alttan(.45); const l = bol(isim, dik ? 18 : 30), f = q => `600 ${q}px Hanken`, b = sigdir(x, f, Math.min(B * .082, H * .1), l, W * .84), M = W * .07, y1 = H * .88 - (tarih ? b * .72 : 0); x.textAlign = 'left'; x.fillStyle = '#fff'
    l.forEach((s, i) => { const e = cik((p - .08 * i) / .7), y = y1 - (l.length - 1 - i) * b * 1.1; maske(x, 0, y - b, W, b * 1.32, () => { x.font = f(b); x.fillText(s, M, y + (1 - e) * b * 1.2) }) })
    if (tarih) { x.globalAlpha = c * .82 * cik((p - .35) / .7); x.font = `450 ${b * .46}px Hanken`; x.fillText(tarih, M, y1 + b * .72) }
  }
  x.restore()
}
