import { incele, muzikAc, vuruslar, tepeler, kareAl } from './analiz.js'
import { kartRenk, kis } from './renk.js'
import { FPS, planla, elleKur, ritmeOturt, enUzun, EN_AZ, enIyi, bumVar, bumSn } from './plan.js'
import { sesYap, CanliSes } from './ses.js'
import { Oynatici } from './oynatici.js'
import { kaydet, kontrol, bak } from './film.js'
import { STILLER, RENKLER, GECISLER, boyut } from './stiller.js'
import { yaziCiz, yaziHazirla, YAZILAR } from './yazi.js'
import { MUZIKLER } from './muzikler.js'
import { vitrinKlip, VITRIN } from './vitrin.js'
import { ikon } from './ikon.js'
import * as T from './taslak.js'

const $ = s => document.querySelector(s), E = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e }
const I = (k, b) => { const s = E('span', { style: 'display:contents' }); s.innerHTML = ikon(k, b); return s }
const sn = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, ond = x => x.toFixed(1).replace('.', ','), yz = x => `%${Math.round(x * 100)}`
const goster = a => { for (const k of ['giris', 'duz', 'kyt', 'snc']) $('#' + k).hidden = k !== a }
let tz; function tost(m, dg, f) { const t = $('#tost'); t.replaceChildren(E('span', { textContent: m })); if (dg) t.append(E('button', { textContent: dg, onclick: () => { t.className = ''; f() } })); t.className = 'a'; clearTimeout(tz); tz = setTimeout(() => t.className = '', dg ? 5000 : 2800) }

/* ---------- Durum ---------- */
let klip = [], sahne = [], S = null, oyn = null, secili = null, arac = 'stil', gecmis = [], kendi = null, url = null, elle = false
const mzk = new Map()   // parça -> {ses, vurus, tepe}
let muzikVeri = null
const ILK = { stil: 'sinematik', sure: 60, yon: 'dikey', kalite: 1080, muzikSes: 1, ortam: .25, muzikBas: 0, isim: '', tarih: '' }
function stilUygula(k) { const s = STILLER[k], eski = STILLER[S.stil]; Object.assign(S, { stil: k, renk: s.renk, sahne: s.sahne, gecisler: s.gecisler, yaziStil: s.yaziStil, gecis: 'stil' }); S.parca ??= s.parca; if (!S.isim || S.isim === eski?.yazi) S.isim = s.yazi || '' }
const film = () => { const s = STILLER[S.stil], v = (muzikVeri?.vurus || []).map(x => x - S.muzikBas).filter(x => x >= 0); return { ...elleKur(sahne), t: { renk: S.renk, efekt: s.efekt, isim: S.isim, tarih: S.tarih, yaziStil: S.yaziStil, vurgu: s.vurgu, vurus: v } } }
const kopya = () => ({ S: { ...S }, sahne: sahne.map(s => ({ ...s })), elle, kendi })
/* ---------- Taslak: bir kez kaydedilince sonraki değişiklikler kendiliğinden yazılır ---------- */
let tas = null, tasZ, tasS = false   // {id, boy}
const tasAd = () => S.isim.trim() || `${klip.length} çekim`
async function tasYaz() {
  clearTimeout(tasZ); const t = tas; if (!t || !oyn) return
  const r = { id: t.id, tamam: true, ad: tasAd(), boy: t.boy, resim: sahne[0]?.k.kucuk, S: { ...S }, elle, klip: klip.map(T.klipVer), sahne: sahne.map(({ k, resim, ...s }) => ({ ...s, ki: klip.indexOf(k) })), kendi: null }, m = kendi
  if (m) { if (m.tid !== t.id) { m.no = await T.muzikYaz(t.id, m.dosya); m.tid = t.id } r.kendi = { ad: m.ad, no: m.no } }
  await T.yaz(r)
}
const oto = () => { if (!tas) return; clearTimeout(tasZ); tasZ = setTimeout(() => tasYaz().catch(h => { console.warn(h); tost('Taslak güncellenemedi. Telefonda yer kalmamış olabilir.') }), 1200) }
const tasDugme = m => { $('#tsl').replaceChildren(I(tas ? 'tamam' : 'taslak', 18), m || 'Taslak'); $('#tsl').ariaLabel = tas ? 'Taslak kayıtlı' : 'Taslak olarak kaydet' }
async function tasKaydet() {
  if (tasS) return false; if (tas) { try { await tasYaz(); tost('Taslak güncel. Değişiklikler kendiliğinden kaydedilir.'); return true } catch { tost('Taslak güncellenemedi.'); return false } }
  tasS = true; const id = Date.now().toString(36), l = klip
  try { const boy = await T.dosyalariYaz(id, l, o => { if (klip === l) tasDugme(`%${Math.floor(o * 100)}`) }); if (klip !== l) { await T.sil(id); return false } tas = { id, boy }; await tasYaz(); tost('Taslak kaydedildi. Açılış ekranında bulursun.'); return true }
  catch (h) { tas = null; console.warn(h); tost(h.message); return false } finally { tasS = false; if (klip === l) tasDugme() }
}
$('#tsl').onclick = tasKaydet
async function tasListe() {
  let l = []; try { l = await T.listele() } catch (h) { console.warn(h) } const g = new Date().toDateString()
  $('#tas').hidden = !l.length; $('#tas').replaceChildren(...l.map(r => { const z = new Date(r.zaman), n = z.toDateString() === g ? 'Bugün ' + z.toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' }) : z.toLocaleDateString('tr', { day: 'numeric', month: 'short' }), x = E('button', { className: 'x', ariaLabel: `${r.ad} taslağını sil`, onclick: () => tost(`“${r.ad}” silinsin mi?`, 'Sil', async () => { await T.sil(r.id); tasListe() }) }, I('sil', 18))
    return E('div', {}, E('button', { className: 't', onclick: () => tasAc(r) }, E('img', { src: r.resim, alt: '' }), E('span', {}, E('b', { textContent: r.ad }), E('small', { textContent: `${n}, ${T.mb(r.boy)}` }))), x) }))
}
async function tasAc(r) {
  CanliSes.ac(); $('#giris').inert = true
  try { const l = await T.klipleriAl(r); let m = null; if (r.kendi) { const f = await T.muzikAl(r), ses = await muzikAc(f); m = { ...r.kendi, tid: r.id, dosya: f, ses, vurus: vuruslar(ses), tepe: tepeler(ses) } } klip = l; tas = { id: r.id, boy: r.boy }; await ac({ ...r, kendi: m }) }
  catch (h) { console.warn(h); klip = []; tas = null; tost(h.message || 'Taslak açılamadı.') } finally { $('#giris').inert = false }
}

function kayit() { oto(); gecmis.push(kopya()); if (gecmis.length > 40) gecmis.shift(); $('#geri').disabled = false }
$('#geri').onclick = async () => { const g = gecmis.pop(); if (!g) return; S = g.S; sahne = g.sahne; elle = g.elle; kendi = g.kendi; secili = null; $('#geri').disabled = !gecmis.length; if (!await muzikYukle() || !oyn) return; boyutla(); tazele(true); panel() }

function yenidenDiz() {
  const v = (muzikVeri?.vurus || []).map(x => x - S.muzikBas).filter(x => x > 0); secili = null; elle = false
  sahne = planla(klip, { sure: S.sure, sahne: S.sahne, gecisler: S.gecisler, yaziVar: false }, v)
}
/** Ayar değişikliği: elle düzen varsa korunup korunmayacağı söylenir */
function diz(neden) { const vardi = elle; yenidenDiz(); if (vardi) tost('Sahneler yeniden dizildi.', 'Geri al', () => $('#geri').click()) }

/** Müziği yükler. Bu arada başka parça seçildiyse false döner; eski seçim yenisinin üstüne yazmaz. */
let muzikNo = 0
async function muzikYukle() {
  const n = ++muzikNo, k = S.parca; if (kendi || !k) { muzikVeri = kendi || null; return true }
  if (!mzk.has(k)) {
    tost('Müzik hazırlanıyor')
    try { const r = await fetch(`muzik/${k}.m4a`); if (!r.ok) throw Error(r.status); const ses = await muzikAc(new File([await r.blob()], 'm.m4a')); if (n !== muzikNo) return false; mzk.clear(); mzk.set(k, { ses, vurus: vuruslar(ses), tepe: tepeler(ses) }) }
    catch (h) { if (n !== muzikNo) return false; console.warn(h); S.parca = ''; muzikVeri = null; tost('Müzik indirilemedi. İnternetini kontrol edip yeniden seç.'); return true }
  }
  muzikVeri = mzk.get(k); return true
}
function tazele(ses = true, bas) { if (!oyn) return; oto(); if (ses) oyn.sa = { muzik: muzikVeri?.ses || null, muzikBas: S.muzikBas, muzikSes: S.muzikSes, ortam: S.ortam }; oyn.kur(film(), bas); zaman(); sure() }

/* ---------- Giriş ---------- */
let vit = null
async function vitrin() {
  const c = $('#vit canvas'); try { await yaziHazirla(); const k = await vitrinKlip(), ab = c.parentNode.style; if (!ab.backgroundImage) { ab.backgroundImage = `url(${URL.createObjectURL(k[2].dosya)})`; ab.backgroundSize = 'cover' } if (klip.length || $('#giris').hidden) return; vit = new Oynatici(c, 540, 960); let n = 0
    const kur = () => { const [s, z, isim, tarih] = VITRIN[n++ % VITRIN.length], t = STILLER[s], F = elleKur(z.map((i, j) => ({ k: k[i], bas: 0, sn: j ? .9 : 4.1, gecis: t.gecisler[0], ses: 0 }))); vit.kur({ ...F, solma: false, t: { renk: t.renk, efekt: t.efekt, isim, tarih, yaziStil: t.yaziStil, vurgu: t.vurgu } }, 0) }
    kur(); const az = matchMedia('(prefers-reduced-motion:reduce)').matches; if (az) return vit.git(2.4); vit.oynuyor = true; vit.saat(); vit.kare = f => { if (f >= vit.F.toplam - 3) kur() } } catch (h) { console.warn(h) }
}
const vitKapat = () => { vit?.kapat(); vit = null }
$('#dosya').addEventListener('click', () => CanliSes.ac())
document.addEventListener('pointerup', () => { if (CanliSes.ctx && !CanliSes.calisiyor) CanliSes.ac() }, true)   // arama, başka uygulama vb. sesi durdurduysa
$('#dosya').onchange = async e => {
  const l = [...e.target.files]; e.target.value = ''; if (!l.length) return; const hata = []; $('#sec').style.pointerEvents = 'none'; $('#sec').style.opacity = .5; $('#ilr').hidden = false; klip = []
  for (let i = 0; i < l.length; i++) { $('#gm').textContent = `Çekimlere bakılıyor: ${i + 1}/${l.length}`; try { klip.push(await incele(l[i])) } catch (h) { hata.push(`${l[i].name}: ${h.message}`) } $('#ilr i').style.width = `${(i + 1) / l.length * 100}%` }
  $('#sec').style.cssText = 'position:relative'; $('#ilr').hidden = true; $('#ilr i').style.width = 0
  if (!klip.length) { $('#gm').textContent = `Hiçbir dosya açılamadı. ${hata[0] || ''}`; return }
  $('#gm').textContent = 'Videolarını seç, gerisi hazır gelsin. Görüntülerin telefonundan çıkmaz.'; await ac(); if (hata.length) tost(`${hata.length} dosya eklenemedi: ${hata[0]}`)
}
async function ac(t) {
  vitKapat(); S = { ...ILK }; try { const e = JSON.parse(localStorage.meistercut6 || '{}'); for (const k of ['yon', 'kalite', 'ortam']) if (typeof e[k] === typeof S[k]) S[k] = e[k]; if (STILLER[e.stil] && !STILLER[e.stil].ozel) S.stil = e.stil } catch {}
  const top = klip.reduce((a, k) => a + (k.tur === 'foto' ? 3 : k.sure), 0); S.sure = [180, 150, 120, 60, 30, 15].find(x => x <= Math.min(top * .8, klip.length * 8)) || 15
  kendi = null; gecmis = []; $('#geri').disabled = true; arac = 'stil'; secili = null; kartlar = {}; goster('duz'); tasDugme()
  if (t) { S = { ...ILK, ...t.S }; kendi = t.kendi } else stilUygula(S.stil)
  await yaziHazirla(); await muzikYukle(); if (t) { sahne = t.sahne.map(({ ki, ...s }) => ({ ...s, k: klip[ki] })); elle = t.elle } else yenidenDiz()
   boyutla(); tazele(true, 0); araclar(); panel(); oyn.oynat()
  setTimeout(() => { if (oyn?.oynuyor && !CanliSes.calisiyor) { oyn.dur(); tost('Sesli izlemek için oynat tuşuna bas.') } }, 700)
}
function boyutla() {
  const [W, H] = boyut(S.yon, 540), k = $('#sah>div'); $('#sah').className = S.yon === 'yatay' ? 'yatay' : ''; k.style.aspectRatio = `${W}/${H}`
  if (!oyn) { oyn = new Oynatici($('#sah canvas'), W, H); oyn.degisti = durumYaz; oyn.kare = kareGeldi; oyn.hata = () => tost('Bir çekim önizlenemedi.') } else oyn.boyutla(W, H)
}
$('#kapat').append(I('x')); $('#geri').append(I('geri')); $('#op').append(I('play', 20))
$('#kapat').onclick = async () => {
  oyn.dur(); if (tasS) return tost('Taslak kaydediliyor, az bekle.')
  if (tas) { try { await tasYaz(); sifirla(); tost('Taslağın kayıtlı.') } catch { tost('Taslak güncellenemedi. Telefonda yer kalmamış olabilir.', 'Yine de çık', sifirla) } return }
  $('#cik p').textContent = `Çekimlerin kopyası bu telefonda saklanır ve ${T.mb(klip.reduce((a, k) => a + k.dosya.size, 0))} yer tutar.`; $('#cik').returnValue = ''; $('#cik').showModal()
}
for (const b of $('#cik').querySelectorAll('button')) b.onclick = () => $('#cik').close(b.value)
$('#cik').onclose = async () => { const v = $('#cik').returnValue; if (v === 'sil') sifirla(); else if (v === 'taslak' && await tasKaydet()) { sifirla(); tost('Taslak kaydedildi.') } }
function sifirla() { clearTimeout(tasZ); tas = null; gecmis = []; oyn?.kapat(); if (oyn) { const c = oyn.tuval, y = c.cloneNode(); c.replaceWith(y) } oyn = null; muzikNo++; klip = []; sahne = []; kendi = null; if (url) URL.revokeObjectURL(url); url = null; $('#snc video').removeAttribute('src'); const v = $('#vit canvas'); v.replaceWith(v.cloneNode()); goster('giris'); tasListe(); vitrin() }
const durumYaz = () => { $('#op').replaceChildren(I(oyn.oynuyor ? 'pause' : 'play', 20)); for (const x of ['#oyn', '#op']) $(x).ariaLabel = oyn.oynuyor ? 'Durdur' : 'Oynat' }
$('#op').onclick = $('#oyn').onclick = () => oyn.oynuyor ? oyn.dur() : oyn.oynat()
document.addEventListener('visibilitychange', () => { if (document.hidden) { oyn?.dur(); if (tas) tasYaz().catch(() => {}) } if (vit) vit.uyku = document.hidden })

/* ---------- Zaman çizgisi: ortadaki çizgi sabit, şerit altından kayar ---------- */
const PX = 40; let elde = false, eldeZ
const sure = () => { const b = E('b', { textContent: sn(oyn.sn) }); $('#sur>span').replaceChildren(b, ` / ${sn(oyn.F.toplam / FPS)}`) }
let sonSn = -1
function kareGeldi(f) { if (!elde) { $('#zk').scrollLeft = f / FPS * PX } const s = Math.floor(f / FPS); if (s !== sonSn) { sonSn = s; sure() } }
{ const z = $('#zk'), tut = () => { elde = true; oyn.dur(); clearTimeout(eldeZ) }, birak = () => { clearTimeout(eldeZ); eldeZ = setTimeout(() => elde = false, 180) }
  z.addEventListener('pointerdown', tut); z.addEventListener('touchstart', tut, { passive: true }); z.addEventListener('wheel', () => { tut(); birak() }, { passive: true }); for (const x of ['pointerup', 'pointercancel', 'touchend']) z.addEventListener(x, birak)
  z.addEventListener('scroll', () => { if (!elde) return; birak(); oyn.git(z.scrollLeft / PX); sure() }) }
let kareNo = 0
function zaman() {
  const F = oyn.F, bas = i => F.plan[i].f0, son = i => F.plan[i + 1]?.f0 ?? F.toplam
  $('#zs').replaceChildren(...sahne.map((s, i) => { const b = E('button', { className: secili === i ? 's' : '', ariaLabel: `${i + 1}. sahne, ${ond(s.sn)} saniye`, onclick: () => sahneSec(i) }); b.dataset.s = ond(s.sn); if (s.bum) b.append(E('i', {}, I('bumerang', 15))); b.style.width = `${(son(i) - bas(i)) / FPS * PX}px`; b.style.backgroundImage = `url(${s.resim || s.k.kucuk})`; return b }))
  const m = $('#zm'), w = Math.min(8000, Math.round(F.toplam / FPS * PX)), c = $('#zm canvas'), t = muzikVeri?.tepe; m.style.width = w + 'px'; m.className = arac === 'muzik' ? 's' : ''; c.width = w; const x = c.getContext('2d'); x.fillStyle = '#2850c855'
  if (t) for (let i = 0; i < w; i += 4) { const h = Math.max(2, (t[Math.floor((i / PX + S.muzikBas) * 20) % t.length] || 0) * Math.min(1.2, S.muzikSes) * 28); x.fillRect(i, 18 - h / 2, 2.4, h) }
  const p = MUZIKLER.find(x => x[0] === S.parca); $('#zm span').replaceChildren(I('muzik', 13), kendi ? kendi.ad : p ? p[1] : 'Müzik ekle'); kareler()
}
$('#zm').onclick = () => { secili = null; arac = 'muzik'; zaman(); araclar(); panel() }
async function kareler() { const n = ++kareNo; await new Promise(r => setTimeout(r, 900)); for (const s of [...sahne]) { if (n !== kareNo || !oyn) return; if (s.resim) continue; if (oyn.oynuyor) { await new Promise(r => setTimeout(r, 400)); if (n !== kareNo) return } try { s.resim = await kareAl(s.k, s.bas + (s.bum ? bumSn(s.k) : s.sn) / 2) } catch { s.resim = s.k.kucuk } const b = $('#zs').children[sahne.indexOf(s)]; if (b && n === kareNo) b.style.backgroundImage = `url(${s.resim})` } }
function sahneSec(i) { if (secili === i) secili = null; else { secili = i; oyn.dur(); const p = oyn.F.plan[i]; if (oyn.f < p.f0 || oyn.f >= p.f0 + p.N) oyn.git((p.f0 + p.T) / FPS + .05) } elde = false; zaman(); araclar(); panel() }

/** Müzik yalnızca buradan değişir: eskisi hemen susar, yenisi hazır olunca film baştan başlar */
async function parcaSec(k, y = null) {
  oyn.dur(); kendi = y; S.parca = k; S.muzikBas = 0; panel(); if (!await muzikYukle() || !oyn) return
  if (!elle && muzikVeri) yenidenDiz(); tazele(true, 0); panel(); oyn.oynat()
}

/* ---------- Araçlar ve paneller ---------- */
const ARAC = [['stil', 'Stil'], ['yazi', 'Yazı'], ['muzik', 'Müzik'], ['renk', 'Renk'], ['gecis', 'Geçiş'], ['sure', 'Süre'], ['ses', 'Ses'], ['bicim', 'Biçim']]
const araclar = () => $('#ar').replaceChildren(...ARAC.map(([k, a]) => E('button', { className: secili === null && arac === k ? 's' : '', onclick: () => { arac = k; secili = null; zaman(); araclar(); panel() } }, I(k), a)))
function surgu(ad, min, max, adim, d, yaz, metin, bitti) { const i = E('input', { type: 'range', min, max, step: adim, ariaLabel: ad }), b = E('span', { textContent: metin(d) }), p = () => i.style.setProperty('--p', `${(i.value - min) / (max - min) * 100}%`); let ilk = true; i.value = d; p(); i.oninput = () => { if (ilk) { kayit(); ilk = false } yaz(+i.value); b.textContent = metin(+i.value); p() }; i.onchange = () => { ilk = true; bitti?.(+i.value) }; return E('div', { className: 'sg' }, E('span', { textContent: ad }), i, b) }
const grup = (l, d, f) => { const g = E('div', { className: 'gr', role: 'radiogroup' }); const c = () => g.replaceChildren(...l.map(([v, a]) => { const b = E('button', { textContent: a, className: v === d ? 's' : '', onclick: () => { if (v === d) return; d = v; c(); f(v) } }); b.setAttribute('role', 'radio'); b.ariaChecked = v === d; return b })); c(); return g }
const cipler = (l, d, f) => { const g = E('div', { className: 'kay' }); l.forEach(([v, a]) => g.append(E('button', { className: 'cip' + (v === d ? ' s' : ''), textContent: a, onclick: e => { for (const x of g.children) x.className = 'cip'; e.currentTarget.className = 'cip s'; f(v) } }))); return g }
let kartlar = {}
const ornekK = () => klip[Math.floor(klip.length / 3)] || klip[0]
const isleme = async f => { kayit(); await f() }
/** Kartlar kullanıcının kendi karesiyle çizilir */
function kart(an, ad, secik, ciz, f, sinif) { let c = kartlar[an]; if (!c) { c = kartlar[an] = E('canvas', { width: 156, height: sinif ? 156 : 224 }); setTimeout(() => ciz(c), 0) } const b = E('button', { className: `kart ${sinif || ''}${secik ? ' s' : ''}`, onclick: () => { for (const x of b.parentNode.children) x.classList.remove('s'); b.classList.add('s'); f() } }, c, ad); b.ariaPressed = secik; return b }
const PANEL = {
  stil() {
    const y = (o) => Object.entries(STILLER).filter(([, s]) => !!s.ozel === o).map(([k, s]) => kart('s' + k, s.ad, S.stil === k, c => { const x = c.getContext('2d'); x.drawImage(kartRenk(ornekK(), s.renk, c.width, c.height), 0, 0); yaziCiz(x, c.width, c.height, s.yaziStil, s.yazi || s.ad, '', s.vurgu, 9, 9) }, () => isleme(async () => { stilUygula(k); try { localStorage.meistercut6 = JSON.stringify(S) } catch {} const vardi = elle, o = STILLER[k].parca; diz(); tazele(true, 0); oyn.oynat(); if (!vardi && !kendi && S.parca && S.parca !== o) tost(`Bu stile uygun: ${MUZIKLER.find(m => m[0] === o)[1]}`, 'Müziği değiştir', () => { kayit(); parcaSec(o) }) })))
    const g = E('div', { className: 'kay' }), c = cipler([[false, 'Genel'], [true, 'Özel günler']], !!STILLER[S.stil].ozel, v => { g.replaceChildren(...y(v)); g.scrollLeft = 0 }); g.replaceChildren(...y(!!STILLER[S.stil].ozel)); c.style.cssText = 'margin-bottom:8px'; for (const b of c.children) b.style.cssText = 'min-height:32px;font-size:13.5px;padding:0 13px'
    setTimeout(() => g.querySelector('.s')?.scrollIntoView({ inline: 'center', block: 'nearest' })); return [c, g]
  },
  renk: () => [E('div', { className: 'kay' }, ...Object.entries(RENKLER).map(([k, a]) => kart('r' + k, a, S.renk === k, c => c.getContext('2d').drawImage(kartRenk(ornekK(), k, c.width, c.height), 0, 0), () => isleme(() => { S.renk = k; tazele(false) }))))],
  yazi() {
    const g = (a, p) => { const i = E('input', { type: 'text', value: S[a], placeholder: p, ariaLabel: p, maxLength: 60 }); let ilk = true; i.oninput = () => { if (ilk) { kayit(); ilk = false } S[a] = i.value; oto(); oyn.dur(); oyn.kur(film(), Math.round(2.4 * FPS)) }; i.onblur = () => ilk = true; return i }
    return [g('isim', 'Başlık, örneğin Elif & Murat'), g('tarih', 'Alt satır, örneğin 12 Eylül 2026'), cipler(Object.entries(YAZILAR), S.yaziStil, v => isleme(() => { S.yaziStil = v; oyn.kur(film(), 0); oyn.dur(); oyn.oynat() }))]
  },
  muzik() {
    const l = E('div'), f = E('input', { type: 'file', accept: 'audio/*,video/*,.mp3,.m4a,.wav', ariaLabel: 'Kendi müziğini seç' })
    f.onchange = async () => { const x = f.files[0]; if (!x) return; tost('Müzik açılıyor'); try { const ses = await muzikAc(x); kayit(); kendi = { dosya: x, ad: x.name.replace(/\.\w+$/, ''), ses, vurus: vuruslar(ses), tepe: tepeler(ses) }; await parcaSec(S.parca, kendi) } catch (h) { tost(h.message || 'Müzik açılamadı.') } }
    const ek = E('label', { className: 'mz', style: 'position:relative' }, E('i', {}, I('dosya', 18)), E('span', {}, 'Kendi müziğini ekle', E('small', { textContent: 'Bir videonun sesi de olur' })), f)
    const sat = (k, a, alt) => { const s = !kendi && S.parca === k; return E('button', { className: 'mz' + (s ? ' s' : ''), onclick: () => { if (!s) isleme(() => parcaSec(k)) } }, E('i', {}, I(k ? s ? 'dalga' : 'muzik' : 'x', 18)), E('span', {}, a, E('small', { textContent: alt }))) }
    l.append(ek); if (kendi) l.append(E('div', { className: 'mz s' }, E('i', {}, I('dalga', 18)), E('span', {}, kendi.ad, E('small', { textContent: sn(kendi.ses.duration) })))); l.append(sat('', 'Müziksiz', 'Yalnız çekimlerin sesi'))
    const p = STILLER[S.stil].parca, sr = [...MUZIKLER].sort((a, b) => (b[0] === p) - (a[0] === p)); for (const [k, a, t, kim, s] of sr) l.append(sat(k, a, `${k === p ? 'Bu stil için · ' : ''}${t}, ${kim}, ${sn(s)}`)); l.append(E('p', { className: 'et', style: 'margin-top:10px' }, 'Müzikler telifsizdir (CC0). ', E('a', { href: 'muzik/KAYNAKLAR.txt', target: '_blank', textContent: 'Kaynaklar' }))); return [l]
  },
  gecis: () => [E('p', { className: 'et', textContent: 'Bütün sahnelere uygulanır. Tek sahne için o sahneye dokun.' }), cipler([['stil', 'Stile uygun'], ...Object.entries(GECISLER)], S.gecis, v => isleme(() => { S.gecis = v; S.gecisler = v === 'stil' ? STILLER[S.stil].gecisler : [v]; sahne.forEach((s, i) => s.gecis = S.gecisler[(i + S.gecisler.length - 1) % S.gecisler.length]); const p = oyn.F.plan[1]; tazele(); if (p) { oyn.git(Math.max(0, p.f0 / FPS - .9)); oyn.oynat() } }))],
  sure: () => [E('p', { className: 'et', textContent: 'Video süresi' }), grup([[15, '15 sn'], [30, '30 sn'], [60, '1 dk'], [120, '2 dk'], [150, '2,5'], [180, '3 dk']], S.sure, v => isleme(() => { S.sure = v; diz(); tazele(); if (oyn.F.toplam / FPS < v * .85) tost(`Çekimlerin ${sn(oyn.F.toplam / FPS)} için yetiyor. Aynı an tekrar edilmez.`) })), E('p', { className: 'et', textContent: 'Tempo' }), grup([[4.8, 'Sakin'], [3.2, 'Dengeli'], [2.1, 'Hızlı'], [1.3, 'Çok hızlı']], [4.8, 3.2, 2.1, 1.3].reduce((a, b) => Math.abs(b - S.sahne) < Math.abs(a - S.sahne) ? b : a), v => isleme(() => { S.sahne = v; diz(); tazele() }))],
  ses: () => [surgu('Müzik', 0, 1.5, .05, S.muzikSes, v => { S.muzikSes = v }, yz, () => { tazele() }), surgu('Çekim sesi', 0, 1.5, .05, S.ortam, v => { S.ortam = v }, yz, () => tazele()), ...(muzikVeri && muzikVeri.ses.duration > 8 ? [surgu('Müzik başı', 0, Math.floor(muzikVeri.ses.duration - 5), .5, S.muzikBas, v => { S.muzikBas = v; zaman() }, sn, () => tazele())] : []), ...(muzikVeri?.vurus.length ? [E('div', { className: 'hz' }, E('button', { className: 'd', textContent: 'Kesmeleri ritme oturt', onclick: () => isleme(() => { sahne = ritmeOturt(sahne, muzikVeri.vurus, S.muzikBas); tazele(); tost('Kesmeler ritme oturdu.') }) }))] : [])],
  bicim: () => [E('p', { className: 'et', textContent: 'Ekran' }), grup([['dikey', 'Dikey 9:16'], ['gonderi', 'Gönderi 4:5'], ['yatay', 'Yatay 16:9']], S.yon, v => isleme(() => { S.yon = v; boyutla(); tazele(false) })), E('p', { className: 'et', textContent: 'Kayıt kalitesi' }), grup([[1080, 'Full HD'], [720, '720p, eski telefonlar']], S.kalite, v => { S.kalite = v })]
}
function sahnePaneli() {
  const i = secili, s = sahne[i], foto = s.k.tur === 'foto', uz = enUzun(s), d = (k, a, f, kap) => E('button', { className: 'd', onclick: f, disabled: !!kap }, I(k, 18), a), ok = () => { elle = true; tazele() }
  const tasi = y => isleme(() => { sahne.splice(i, 1); sahne.splice(i + y, 0, s); secili = i + y; ok(); oyn.git(oyn.F.plan[secili].f0 / FPS + .3); panel() })
  const bum = E('button', { className: 'd' + (s.bum ? ' k' : ''), style: 'min-height:34px;padding:0 13px;font-size:14px;gap:6px;margin-left:auto', onclick: () => isleme(() => {
    if (s.bum = !s.bum) { s.bas = enIyi(s.k, s.bas, Math.min(s.bas + s.sn, s.k.sure - .05), bumSn(s.k)); s.sn = Math.max(s.sn, 1.8) } else { s.sn = Math.min(s.sn, enUzun(s)); s.bas = Math.min(s.bas, Math.max(0, s.k.sure - s.sn - .05)) }
    s.resim = null; ok(); panel(); oyn.git(oyn.F.plan[i].f0 / FPS); oyn.oynat() }) }, I('bumerang', 18), 'Bumerang'); bum.ariaPressed = !!s.bum
  const pay = s.bum ? bumSn(s.k) : s.sn
  return [E('div', { className: 'bas' }, E('h2', { textContent: `${i + 1}. sahne` }), ...(bumVar(s.k) ? [bum] : []), E('button', { className: 'd', style: 'min-height:34px;padding:0 13px;font-size:14px', textContent: 'Tamam', onclick: () => sahneSec(i) })), E('div', { className: 'ic', style: 'padding-top:4px' },
    surgu('Süre', EN_AZ, Math.max(EN_AZ + .1, Math.min(12, Math.floor(uz * 10) / 10)), .1, Math.min(s.sn, uz), v => { s.sn = v; if (!foto && !s.bum) s.bas = Math.min(s.bas, Math.max(0, s.k.sure - v - .05)) }, x => ond(x) + ' sn', () => { s.resim = null; ok(); panel() }),
    ...(!foto && s.k.sure - pay > .3 ? [surgu('Hangi an', 0, Math.floor((s.k.sure - pay - .05) * 10) / 10, .1, s.bas, v => { s.bas = v; oyn.dur(); oyn.kur(film(), Math.min(oyn.F.plan[i].f0 + oyn.F.plan[i].T + 1, oyn.F.toplam - 1)) }, x => ond(x) + ' sn', () => { s.resim = null; ok() })] : []),
    ...(s.k.ses && !s.bum ? [surgu('Ses', 0, 2, .1, s.ses, v => { s.ses = v }, yz, ok)] : []),
    ...(i ? [E('p', { className: 'et', style: 'margin-top:6px', textContent: 'Bu sahneye geçiş' }), cipler(Object.entries(GECISLER), s.gecis, v => isleme(() => { s.gecis = v; ok(); oyn.git(Math.max(0, oyn.F.plan[i].f0 / FPS - .8)); oyn.oynat() }))] : []),
    E('div', { className: 'hz' }, d('sol', 'Öne', () => tasi(-1), !i), d('sag', 'Arkaya', () => tasi(1), i === sahne.length - 1), d('sil', 'Sil', () => isleme(() => { sahne.splice(i, 1); secili = null; ok(); araclar(); panel() }), sahne.length < 2)))]
}
function panel() { $('#pn').replaceChildren(...(secili !== null ? sahnePaneli() : [E('div', { className: 'ic' }, ...PANEL[arac]())])) }

/* ---------- Kaydetme ---------- */
$('#kaydet').onclick = async () => {
  oyn.dur(); oyn.uyku = true; oyn.kapatSahneler(); goster('kyt'); const c = $('#kyt canvas'), [W, H] = boyut(S.yon, S.kalite), [w, h] = boyut(S.yon, 200); c.width = w; c.height = h; const x = c.getContext('2d'), F = film(), P = $('#kyt p'); x.drawImage(oyn.tuval, 0, 0, w, h); $('#kyt b').textContent = '%0'; $('#kyt .cz i').style.width = 0; $('#iptal').disabled = false; P.textContent = 'Ses hazırlanıyor'; kontrol.iptal = false
  try {
    const ses = await sesYap(F, S, muzikVeri?.ses || null, bak), r = await kaydet(F, ses, W, H, (o, kal, t) => { $('#kyt b').textContent = `%${Math.floor(o * 100)}`; $('#kyt .cz i').style.width = `${o * 100}%`; P.textContent = kal == null ? 'Video kaydediliyor' : kal > 90 ? `Yaklaşık ${Math.round(kal / 60)} dakika kaldı` : `Yaklaşık ${Math.max(1, Math.round(kal))} saniye kaldı`; x.drawImage(t, 0, 0, w, h) })
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); self.sonuc = r; const ad = `MeisterCut ${new Date().toLocaleDateString('sv')}.mp4`, f = new File([r.blob], ad, { type: 'video/mp4' })
    $('#snc video').src = url + '#t=2'; $('#snc p').textContent = `${sn(r.sure)}, ${r.W}×${r.H}, ${Math.round(r.blob.size / 1e6)} MB`; $('#ind').href = url; $('#ind').download = ad; let ps = false; try { ps = navigator.canShare?.({ files: [f] }) } catch {} $('#pay').hidden = !ps; $('#ind').className = ps ? 'd b' : 'd v b'; $('#pay').onclick = () => navigator.share({ files: [f] }).catch(h => { if (h.name !== 'AbortError') tost('Paylaşım açılamadı. Dosya olarak indir.') }); goster('snc')
  } catch (h) { console.error(h); goster('duz'); tost(h.message === 'Durduruldu.' ? 'Kayıt durduruldu.' : `Kaydedilemedi. ${h.message}`) }
  oyn.uyku = false; oyn.kirli = true
}
$('#iptal').onclick = () => { kontrol.iptal = true; $('#iptal').disabled = true }
$('#don').append(I('onceki'), 'Düzenlemeye dön'); $('#pay').append(I('paylas', 20), 'Kaydet veya paylaş'); $('#ind').append(I('indir', 20), 'Dosya olarak indir')
$('#don').onclick = () => { $('#snc video').pause(); goster('duz') }; $('#yeni').onclick = () => { $('#snc video').pause(); if (tas) return $('#kapat').onclick(); tost('Video kaydedildi mi? Bu düzenleme silinecek.', 'Yeni video', sifirla) }
addEventListener('beforeunload', e => { if (klip.length && !tas) e.preventDefault() })
if (!('VideoEncoder' in self && 'VideoDecoder' in self)) $('#gm').textContent = 'Bu tarayıcı video hazırlayamıyor. iPhone\'da Safari, Android\'de Chrome kullan ve telefonunu güncelle.'
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
self.mc = { get oyn() { return oyn }, get S() { return S }, get vit() { return vit } }
vitrin()
tasListe()
