import { kis } from './renk.js'
export const FPS = 30
export const SURE = { yumusak: .45, siyah: .8, beyaz: .4, isik: .6, kaydir: .45, savur: .4, yakinlas: .45 }
/* ---------- Plan ---------- */
/** [p0,p1] aralığında L saniyelik en iyi anın başlangıcı */
export function enIyi(k, p0, p1, L) {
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
  const gecisler = t.gecisler
  const T = gecisler.every(g => g === 'kesme') ? 0 : Math.round(Math.min(SURE[gecisler[0]] ?? .45, sahne / 4) * FPS), plan = []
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
  plan.forEach((s, i) => { s.gecis = gecisler[(i + gecisler.length - 1) % gecisler.length]; s.ses = 1 })
  return sahnelere(plan)
}

/* ---------- Bumerang ---------- */
/** Kısa bir an ileri geri oynar. Saniyede 20 kare alınıp 30'da oynatılır, hareket biraz hızlanır. */
export const bumSn = k => Math.min(.9, k.sure - .1)
export const bumKare = k => Math.round(bumSn(k) * 20)
export const bumVar = k => k.tur !== 'foto' && bumKare(k) >= 6
/** Sahnenin i. karesinde kaçıncı kare görünür: 0 1 2 3 2 1 0 1 ... */
export const bumSira = (i, n) => { const p = 2 * n - 2, a = i % p; return a < n ? a : p - a }

/* ---------- Elle rötuş ---------- */
/** Plan -> düzenlenebilir sahneler */
const sahnelere = plan => plan.map((s, i) => ({ k: s.k, bas: s.bas, sn: ((plan[i + 1]?.f0 ?? s.f0 + s.N) - s.f0) / FPS, gecis: s.gecis, ses: s.ses }))
export const EN_AZ = .7
export const enUzun = s => s.k.tur === 'foto' || s.bum ? 12 : Math.max(EN_AZ, s.k.sure - .1)
/** Düzenlenmiş sahneler -> plan */
export function elleKur(l) {
  const D = l.map(s => Math.round(kis(s.sn, EN_AZ, enUzun(s)) * FPS)), T = l.map((s, i) => !i || s.gecis === 'kesme' ? 0 : Math.max(2, Math.floor(Math.min((SURE[s.gecis] ?? .45) * FPS, D[i] / 2.5, D[i - 1] / 2.5)))), plan = []; let f0 = 0
  l.forEach((s, i) => { let ek = T[i + 1] || 0; const kalan = s.k.tur === 'foto' || s.bum ? 1e9 : Math.floor((s.k.sure - .05) * FPS)
    if (D[i] + ek > kalan) { ek = Math.max(0, kalan - D[i]); if (ek < 2) ek = 0; if (i + 1 < l.length) T[i + 1] = ek }
    const N = D[i] + ek; plan.push({ k: s.k, bas: s.k.tur === 'foto' ? 0 : kis(s.bas, 0, Math.max(0, s.k.sure - (s.bum ? bumSn(s.k) : N / FPS) - .05)), N, f0, T: T[i], gecis: s.gecis, ses: s.bum ? 0 : s.ses, bum: s.bum }); f0 += D[i] })
  return { plan, toplam: f0 }
}
/** Kesmeleri müziğin en yakın vuruşuna çeker */
export function ritmeOturt(l, vurus, muzikBas) {
  const v = vurus.map(x => x - muzikBas).filter(x => x > 0); let t = 0, z = 0
  return l.map((s, i) => { z += s.sn; if (i === l.length - 1) return { ...s, sn: Math.max(EN_AZ, z - t) }; const y = v.filter(x => x - t >= EN_AZ && x - t <= enUzun(s) - .5), e = y.length ? y.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a) : z, sn = Math.max(EN_AZ, (Math.abs(e - z) < .6 ? e : z) - t); t += sn; return { ...s, sn } })
}
