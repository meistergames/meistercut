export const kis = (x, a, b) => Math.min(b, Math.max(a, x))
/* ---------- Renk (masaüstü sürümüyle aynı görünümler) ---------- */
export const GORUNUM = {
  dogal: { sic: .10, kon: .18, doy: .04, sol: 0, par: .02 },
  sicak: { sic: .75, kon: .22, doy: .05, sol: .15, par: .05, isik: [.022, .010, -.018] },
  film: { sic: .30, kon: .30, doy: -.10, sol: .75, par: .02, golge: [-.012, .004, .012], isik: [.018, .008, -.014] },
  sinematik: { sic: .15, kon: .42, doy: -.04, sol: .25, par: -.04, golge: [-.028, .004, .026], isik: [.026, .008, -.022] },
  havadar: { sic: .22, kon: -.06, doy: -.12, sol: .45, par: .22, isik: [.010, .004, .002] },
  koyu: { sic: .20, kon: .52, doy: -.16, sol: .30, par: -.14, golge: [-.010, .002, .010] },
  canli: { sic: .18, kon: .30, doy: .24, sol: 0, par: .04 },
  retro: { sic: .62, kon: .16, doy: -.14, sol: 1.0, par: .05, golge: [.016, -.004, -.012], isik: [.03, .012, -.034] },
  pembe: { sic: .30, kon: .06, doy: -.05, sol: .35, par: .14, isik: [.024, -.002, .010] },
  sb: { sic: 0, kon: .42, doy: -1, sol: .25, par: .03 }
}
const luma = (r, g, b) => .2126 * r + .7152 * g + .0722 * b
const yuzde = (d, p) => d[Math.min(d.length - 1, Math.floor(p * d.length))]

/** Küçük karelerden ışık ve beyaz dengesi düzeltmesi çıkarır; ortam ışığını öldürmesin diye sınırlı. */
export function dengele(kareler) {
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
export function lut(d, ad, n = 33) {
  const o = new Float32Array(n ** 3 * 4); let p = 0
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const y = renkle([r / (n - 1), g / (n - 1), b / (n - 1)], d, GORUNUM[ad]); o[p++] = y[0]; o[p++] = y[1]; o[p++] = y[2]; o[p++] = 1
  }
  return o
}
/** Küçük bir kareyi seçilen renkle 2B tuvale çizer (stil ve renk kartları). */
export function kartRenk(k, ad, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), o = Math.max(W / k.oran.width, H / k.oran.height), w = k.oran.width * o, h = k.oran.height * o
  x.drawImage(k.oran, (W - w) / 2, (H - h) * .35, w, h); const im = x.getImageData(0, 0, W, H), v = im.data
  for (let i = 0; i < v.length; i += 4) { const y = renkle([v[i] / 255, v[i + 1] / 255, v[i + 2] / 255], k.duz, GORUNUM[ad]); v[i] = y[0] * 255; v[i + 1] = y[1] * 255; v[i + 2] = y[2] * 255 }
  x.putImageData(im, 0, 0); return c
}
