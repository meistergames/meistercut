import { incele, muzikAc, filmYap, renkOrnekleri, kontrol } from './motor.js'
import { MUZIKLER } from './muzikler.js'
const $ = i => document.getElementById(i), E = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e }
const RENK = [['dogal', 'Doğal'], ['sicak', 'Sıcak'], ['film', 'Film'], ['sinematik', 'Sinematik'], ['havadar', 'Pastel'], ['koyu', 'Dramatik'], ['sb', 'Siyah-beyaz']]
const SORU = {
  sure: ['Süre', 'Ne kadar uzun olsun?', [[15, '15 saniye'], [30, '30 saniye'], [60, '1 dakika'], [120, '2 dakika'], [150, '2,5 dakika'], [180, '3 dakika']]],
  sahne: ['Tempo', 'Havası nasıl olsun?', [[4.8, 'Romantik ve sakin', 'Uzun sahneler'], [3.6, 'Dengeli', 'Orta tempo'], [2.1, 'Enerjik', 'Kısa sahneler'], [1.3, 'Çok hızlı', 'Kısa ve viral videolar için']]],
  gecis: ['Geçişler', 'Sahneler nasıl geçsin?', [['karisik', 'Karışık', 'Farklı geçişler sırayla'], ['yumusak', 'Yumuşak', 'Görüntüler iç içe erir'], ['kesme', 'Düz kesme', 'Efektsiz, ritme oturur'], ['yakinlas', 'Yakınlaşma', 'Görüntünün içine dalar'], ['savur', 'Savurma', 'Kamera hızla döner gibi'], ['kaydir', 'Kaydırma', 'Yeni sahne yandan iter'], ['beyaz', 'Flaş', 'Beyaz ışık patlar'], ['siyah', 'Kararma', 'Siyaha iner, geri gelir'], ['perde', 'Perde', 'Yumuşak çizgiyle açılır'], ['daire', 'Daire', 'Ortadan büyür']]],
  ses: ['Ses', 'Çekimdeki sesler duyulsun mu?', [['yok', 'Yalnız müzik'], ['kisik', 'Hafif ortam sesi'], ['acik', 'Konuşmalar duyulsun']]],
  yon: ['Ekran', 'Nerede izlenecek?', [['dikey', 'Dikey', 'Instagram, telefon'], ['yatay', 'Yatay', 'TV, bilgisayar']]],
  kalite: ['Kalite', 'Görüntü kalitesi', [[1080, 'Full HD', '1080p'], [720, 'Hızlı', '720p, eski telefonlar için']]]
}
const T = { yon: 'dikey', sure: 150, sahne: 3.6, gecis: 'karisik', renk: 'sicak', ses: 'kisik', kalite: 1080, yazi: true, isim: '', tarih: '', parca: '' }
try { const e = JSON.parse(localStorage.meistercut || '{}'); for (const k in T) if (typeof e[k] === typeof T[k] && (!SORU[k] || SORU[k][2].some(x => x[0] === e[k]))) T[k] = e[k]; T.isim = T.tarih = ''; if (!MUZIKLER.some(m => m[0] === T.parca)) T.parca = '' } catch {}
const kaydet = () => { try { localStorage.meistercut = JSON.stringify({ ...T, isim: '', tarih: '' }) } catch {} }
let klip = [], kendi = null, ornek = {}, mesgul = false, url = null, kuyruk = Promise.resolve()
const mesaj = t => { $('mesaj').hidden = !t; $('mesaj').textContent = t || '' }
const sn = s => s === Infinity ? 'Foto' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/* ---- Alttan açılan pencere ---- */
const cal = new Audio(); let calan = null
const sus = () => { cal.pause(); calan?.(false); calan = null }
function ac(baslik, ...ic) { $('pt').textContent = baslik; $('pi').replaceChildren(...ic); if (!$('pen').open) $('pen').showModal(); $('pi').scrollTop = 0 }
$('kapat').onclick = () => $('pen').close(); $('pen').onclick = e => { if (e.target === $('pen')) $('pen').close() }; $('pen').onclose = () => { sus(); satirlar() }
function secenek(alan, l, sinif, img) {
  const o = E('div', { className: 'op ' + (sinif || ''), role: 'radiogroup' })
  for (const [v, ad, alt] of l) { const i = E('input', { type: 'radio', name: alan, checked: T[alan] === v }), e = E('label', {}, i); i.onchange = () => { T[alan] = v; kaydet(); satirlar() }; if (img?.[v]) e.append(E('img', { src: img[v], alt: '' })); e.append(E('span', { textContent: ad })); if (alt) e.append(E('small', { textContent: alt })); o.append(e) }
  return o
}
function muzikAcPencere() {
  const o = E('div'), ekle = (deger, ad, alt, dosya) => {
    const i = E('input', { type: 'radio', name: 'parca', checked: deger === 'kendi' ? !!kendi : !kendi && T.parca === deger }); i.onchange = () => { if (deger !== 'kendi') { kendi = null; T.parca = deger; kaydet() } satirlar() }
    const s = E('div', { className: 'par op', style: 'display:flex' }, E('label', {}, i, ad, E('small', { textContent: alt })))
    if (dosya) { const b = E('button', { textContent: '▶', ariaLabel: `${ad} dinle` }); b.onclick = () => { const acikti = calan === g; sus(); if (acikti) return; calan = g; cal.src = dosya; cal.play().then(() => g(true), () => g(false)) }; const g = v => { b.textContent = v ? '❚❚' : '▶'; b.ariaLabel = v ? 'Durdur' : `${ad} dinle` }; s.append(b) }
    o.append(s)
  }
  cal.onended = sus
  const f = E('input', { type: 'file', accept: 'audio/*,video/*,.mp3,.m4a,.wav', ariaLabel: 'Kendi müziğini seç' }), d = E('p', { className: 'a', role: 'status', textContent: 'Bir videonun sesini de kullanabilirsin.' })
  f.onchange = async () => { const x = f.files[0]; if (!x) return; d.className = 'a'; d.textContent = 'Müzik açılıyor…'; try { kendi = { ad: x.name, ses: await muzikAc(x) }; satirlar(); if ($('pen').open) muzikAcPencere() } catch (e) { d.className = 'hata'; d.textContent = e.message || 'Müzik açılamadı.' } }
  if (kendi) ekle('kendi', kendi.ad, `Senin müziğin, ${sn(kendi.ses.duration)}`)
  ekle('', 'Müziksiz', 'Yalnız çekimlerin kendi sesi')
  // Tempoya uyan türler üstte
  const once = T.sahne >= 4.5 ? ['Romantik', 'Sakin', 'Sinematik', 'Neşeli', 'Enerjik'] : T.sahne >= 3 ? ['Neşeli', 'Sinematik', 'Romantik', 'Sakin', 'Enerjik'] : ['Enerjik', 'Neşeli', 'Sinematik', 'Sakin', 'Romantik']
  for (const t of once) { o.append(E('h3', { textContent: t })); for (const [k, ad, tur, kim, s] of MUZIKLER) if (tur === t) ekle(k, ad, `${kim}, ${sn(s)}`, `muzik/${k}.m4a`) }
  ac('Müzik', E('label', { className: 'dug tam' }, 'Kendi müziğini seç', f), d, o, E('p', { className: 'a', style: 'margin-top:14px' }, 'Kitaplıktaki müzikler telifsizdir (CC0). ', E('a', { href: 'muzik/KAYNAKLAR.txt', target: '_blank', textContent: 'Kaynaklar', style: 'color:inherit' })))
}
function yaziPencere() {
  const k = E('div', { hidden: !T.yazi }), o = secenek('yazi', [[true, 'Evet'], [false, 'Hayır']], 'iki'); o.onchange = () => k.hidden = !T.yazi
  for (const [a, p] of [['isim', 'Başlık veya isimler, örneğin Elif & Murat'], ['tarih', 'Tarih veya yer']]) { const i = E('input', { type: 'text', placeholder: p, ariaLabel: p, maxLength: 60, value: T[a] }); i.oninput = () => T[a] = i.value.trim(); k.append(i) }
  ac('Başta ve sonda yazı olsun mu?', o, k)
}
const adi = (l, v) => l.find(x => x[0] === v)?.[1]
function satirlar() {
  const m = MUZIKLER.find(x => x[0] === T.parca), odak = document.activeElement?.dataset?.s
  const l = [['muzik', 'Müzik', kendi ? kendi.ad : m ? m[1] : 'Seç', muzikAcPencere], ['renk', 'Renk', adi(RENK, T.renk), () => ac('Renkler nasıl olsun?', secenek('renk', RENK, 'renk', ornek), ...(ornek.dogal ? [] : [E('p', { className: 'a', style: 'margin-top:10px', textContent: 'Çekim seçince renkleri kendi görüntünde görürsün.' })]))]]
  for (const a of ['gecis', 'sahne', 'sure']) l.push([a, SORU[a][0], adi(SORU[a][2], T[a]), () => ac(SORU[a][1], secenek(a, SORU[a][2], 'iki'))])
  l.push(['yazi', 'Yazı', !T.yazi ? 'Yok' : [T.isim, T.tarih].filter(Boolean).join(', ') || 'Ekle', yaziPencere])
  for (const a of ['ses', 'yon', 'kalite']) l.push([a, SORU[a][0], adi(SORU[a][2], T[a]), () => ac(SORU[a][1], secenek(a, SORU[a][2], a === 'ses' ? '' : 'iki'))])
  $('satir').replaceChildren(...l.map(([k, ad, d, f]) => { const b = E('button', { onclick: f }, E('span', { textContent: ad }), E('b', { textContent: d })); b.dataset.s = k; return b }))
  if (odak) document.querySelector(`[data-s=${odak}]`)?.focus()
}

/* ---- Çekimler ---- */
const say = () => { const t = klip.filter(k => k.tur === 'video').reduce((a, k) => a + k.sure, 0); $('say').textContent = klip.length ? `${klip.length} çekim seçildi` + (t ? `, ${sn(t)} görüntü` : '') + '. Sırasını değiştirmek için dokun.' : 'Görüntülerin telefonundan çıkmaz.' }
function serit() {
  const f = E('input', { type: 'file', id: 'dosya', multiple: true, accept: 'video/*,image/*', disabled: mesgul }); f.onchange = () => ekle([...f.files])
  $('serit').className = klip.length ? '' : 'bos'
  $('serit').replaceChildren(E('label', { className: 'dug' }, E('b', { textContent: '+' }), klip.length ? 'Ekle' : 'Video ve fotoğraf seç', f), ...klip.map((k, i) => { const b = E('button', { ariaLabel: `${i + 1}. çekim`, onclick: () => duzenle(k) }, E('img', { src: k.kucuk, alt: '' }), E('span', { textContent: sn(k.sure) })); return b }))
  $('basla').disabled = mesgul || !klip.length
}
function duzenle(k) {
  const i = klip.indexOf(k), tasi = d => { klip.splice(i, 1); klip.splice(i + d, 0, k); serit(); duzenle(k) }, b = (t, f, d) => E('button', { className: 'tam', textContent: t, onclick: f, disabled: !!d })
  ac(`${i + 1}. çekim`, E('img', { src: k.kucuk, alt: '', style: 'display:block;max-height:30dvh;margin:auto;border-radius:8px' }), b('Öne al', () => tasi(-1), !i), b('Arkaya al', () => tasi(1), i === klip.length - 1), b('Çıkar', () => { klip.splice(i, 1); serit(); say(); $('pen').close() }))
}
function ekle(l) { kuyruk = kuyruk.then(async () => {
  mesgul = true; serit(); mesaj(); const hata = []
  for (let i = 0; i < l.length; i++) { $('say').textContent = `İnceleniyor: ${i + 1}/${l.length}`; try { const ilk = !klip.length, k = await incele(l[i]); klip.push(k); serit(); if (ilk) ornek = renkOrnekleri(k) } catch (e) { hata.push(`${l[i].name}: ${e.message}`) } }
  mesgul = false; say(); serit(); if (hata.length) mesaj(`${hata.length} dosya eklenemedi. ${hata.slice(0, 2).join(' ')}`) }) }

/* ---- Hazırlama ve sonuç ---- */
const ekran = son => { $('kur').hidden = son; $('son').hidden = !son; $('alt').hidden = son; scrollTo(0, 0) }
$('basla').onclick = async () => {
  mesgul = true; mesaj(); $('kur').inert = true; $('ilerle').hidden = $('dur').hidden = false; $('basla').hidden = true; $('asama').textContent = 'Hazırlanıyor'; $('cub').value = 0
  try {
    let muzik = kendi?.ses || null
    if (!muzik && T.parca) { $('asama').textContent = 'Müzik indiriliyor'; const r = await fetch(`muzik/${T.parca}.m4a`).catch(() => null); if (!r?.ok) throw Error('Müzik indirilemedi. İnternet bağlantını kontrol et.'); muzik = await muzikAc(new File([await r.blob()], 'muzik.m4a')) }
    const r = await filmYap(klip, { ...T }, muzik, (o, a, kal) => { $('cub').value = o; $('asama').textContent = `${a}: %${Math.floor(o * 100)}` + (kal ? kal > 90 ? `, yaklaşık ${Math.round(kal / 60)} dakika kaldı` : `, yaklaşık ${Math.max(1, Math.round(kal))} saniye kaldı` : '') })
    if (url) URL.revokeObjectURL(url)
    const ad = `MeisterCut ${new Date().toLocaleDateString('sv')}.mp4`, f = new File([r.blob], ad, { type: 'video/mp4' }); url = URL.createObjectURL(r.blob); self.sonuc = r
    $('vid').src = url + '#t=1.5'; $('indir').href = url; $('indir').download = ad; $('bilgi').textContent = `${sn(r.sure)}, ${r.sahne} sahne, ${r.W}×${r.H}, ${Math.round(r.blob.size / 1e6)} MB` + (r.sure < T.sure * .85 ? '. İstediğin süre için yeterli görüntü yoktu, aynı anlar tekrar edilmedi.' : '')
    let ps = false; try { ps = navigator.canShare?.({ files: [f] }) } catch {} $('paylas').hidden = !ps; $('paylas').onclick = () => navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') $('bilgi').textContent = 'Paylaşım açılamadı. "Dosya olarak indir"i kullan.' })
    ekran(true); $('sb').focus()
  } catch (e) { console.error(e); mesaj(e.message === 'Durduruldu.' ? 'Durduruldu.' : `Video hazırlanamadı. ${e.message}`) }
  mesgul = false; $('kur').inert = false; $('ilerle').hidden = $('dur').hidden = true; $('basla').hidden = false; $('dur').disabled = false; serit()
}
$('dur').onclick = () => { kontrol.iptal = true; $('dur').disabled = true }
let emin = 0
$('yeni').onclick = () => { // Kaydedilmemiş video yanlışlıkla silinmesin
  if (Date.now() - emin > 5000) { emin = Date.now(); $('yeni').textContent = 'Videoyu kaydettiysen tekrar dokun'; setTimeout(() => $('yeni').textContent = 'Yeni video', 5000); return }
  emin = 0; $('yeni').textContent = 'Yeni video'; $('vid').removeAttribute('src'); $('vid').load(); if (url) URL.revokeObjectURL(url); url = null; self.sonuc = null; klip = []; ornek = {}; T.isim = T.tarih = ''; serit(); say(); satirlar(); ekran(false)
}
$('geri').onclick = () => { $('vid').pause(); ekran(false) }
addEventListener('beforeunload', e => { if (!$('dur').hidden) e.preventDefault() })
serit(); satirlar()
if (!('VideoEncoder' in self && 'VideoDecoder' in self)) { $('uyari').hidden = false; $('uyari').textContent = 'Bu tarayıcı video hazırlayamıyor. iPhone\'da Safari, Android\'de Chrome kullan ve telefonunu güncelle.' }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
