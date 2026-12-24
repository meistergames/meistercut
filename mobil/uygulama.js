import { incele, muzikAc, filmYap, renkOrnekleri, kontrol } from './motor.js'
const $ = i => document.getElementById(i), E = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e }
const T = { yon: 'dikey', sure: 150, sahne: 3.6, gecis: 'yumusak', renk: 'sicak', ses: 'kisik', kalite: 1080, yazi: true, isim: '', tarih: '' }
try { const e = JSON.parse(localStorage.meistercut || '{}'); for (const k in T) if (typeof e[k] === typeof T[k]) T[k] = e[k]; T.isim = T.tarih = '' } catch {}
const kaydet = () => { try { localStorage.meistercut = JSON.stringify({ ...T, isim: '', tarih: '' }) } catch {} }
let klip = [], secili = -1, muzik = null, ornek = {}, mesgul = false, url = null, kuyruk = Promise.resolve()

const RENK = [['dogal', 'Doğal'], ['sicak', 'Sıcak'], ['film', 'Film'], ['sinematik', 'Sinematik'], ['havadar', 'Pastel'], ['koyu', 'Dramatik'], ['sb', 'Siyah-beyaz']]
const SORU = [
  ['sure', 'Ne kadar uzun olsun?', [[30, '30 saniye'], [60, '1 dakika'], [120, '2 dakika'], [150, '2,5 dakika'], [180, '3 dakika']]],
  ['yon', 'Nerede izlenecek?', [['dikey', 'Instagram, telefon (dikey)'], ['yatay', 'TV, bilgisayar (yatay)']]],
  ['sahne', 'Havası nasıl olsun?', [[4.8, 'Romantik ve sakin'], [3.6, 'Dengeli'], [2.1, 'Enerjik']]],
  ['gecis', 'Sahneler nasıl geçsin?', [['yumusak', 'Yumuşak'], ['kesme', 'Düz kesme'], ['siyah', 'Siyaha kararma']]],
  ['ses', 'Çekimdeki sesler duyulsun mu?', [['yok', 'Yalnız müzik'], ['kisik', 'Hafif ortam sesi'], ['acik', 'Konuşmalar duyulsun']]],
  ['yazi', 'İsim ve tarih yazılsın mı?', [[true, 'Evet'], [false, 'Hayır']]],
  ['kalite', 'Görüntü kalitesi', [[1080, 'Full HD (1080p)'], [720, 'Hızlı (720p, eski telefonlar)']]]]
const sec = (alan, l, img) => { const o = E('div', { className: 'op', role: 'radiogroup' }); for (const [v, ad] of l) { const i = E('input', { type: 'radio', name: alan, checked: T[alan] === v }); i.onchange = () => { T[alan] = v; kaydet(); $('yaz')?.toggleAttribute('hidden', !T.yazi) }; const e = E('label', {}, i); if (img?.[v]) e.append(E('img', { src: img[v], alt: '' })); e.append(img ? E('b', { textContent: ad }) : ad); o.append(e) } return o }
const renkCiz = () => { const o = sec('renk', RENK, ornek); o.ariaLabel = 'Renk'; $('renk').replaceChildren(o) }
renkCiz()
for (const [a, b, l] of SORU) { const o = sec(a, l); o.ariaLabel = b; $('sorular').append(E('h2', { textContent: b }), o); if (a === 'yazi') { const d = E('div', { id: 'yaz', hidden: !T.yazi }); for (const [k, p] of [['isim', 'İsimler, örneğin Elif & Murat'], ['tarih', 'Tarih']]) { const i = E('input', { type: 'text', placeholder: p, ariaLabel: p, maxLength: 60 }); i.oninput = () => T[k] = i.value.trim(); d.append(i) } $('sorular').append(d) } }

const mesaj = t => { $('mesaj').hidden = !t; $('mesaj').textContent = t || '' }
const dugme = () => { $('basla').disabled = mesgul || !klip.length }
const sn = s => s === Infinity ? 'Foto' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
function izgara() {
  $('izg').replaceChildren(...klip.map((k, i) => { const b = E('button', { className: i === secili ? 'sec' : '', ariaLabel: `${i + 1}. çekim` }, E('img', { src: k.kucuk, alt: '' }), E('span', { textContent: sn(k.sure) })); b.ariaPressed = i === secili; b.onclick = () => { secili = secili === i ? -1 : i; izgara() }; return b }))
  $('duz').hidden = secili < 0; $('sol').disabled = secili <= 0; $('sag').disabled = secili >= klip.length - 1; dugme()
}
const say = () => { const t = klip.filter(k => k.tur === 'video').reduce((a, k) => a + k.sure, 0); $('say').textContent = klip.length ? `${klip.length} çekim seçildi` + (t ? `, ${sn(t)} görüntü` : '') : 'Sırayı sonra değiştirebilirsin.' }
$('dosya').onchange = () => { const l = [...$('dosya').files]; $('dosya').value = ''; kuyruk = kuyruk.then(async () => {
  mesgul = true; dugme(); mesaj(); const hata = []
  for (let i = 0; i < l.length; i++) { $('say').textContent = `İnceleniyor: ${i + 1}/${l.length}`; try { const ilk = !klip.length, k = await incele(l[i]); klip.push(k); izgara(); if (ilk) { ornek = renkOrnekleri(k); renkCiz() } } catch (e) { hata.push(`${l[i].name}: ${e.message}`) } }
  mesgul = false; say(); izgara(); if (hata.length) mesaj(`${hata.length} dosya eklenemedi. ${hata.slice(0, 2).join(' ')}`) }) }
const tasi = d => { const [k] = klip.splice(secili, 1); secili += d; klip.splice(secili, 0, k); izgara() }
$('sol').onclick = () => tasi(-1); $('sag').onclick = () => tasi(1); $('sil').onclick = () => { klip.splice(secili, 1); secili = -1; izgara(); say() }
$('muz').onchange = async () => { const f = $('muz').files[0]; $('muz').value = ''; if (!f) return; $('muzAd').textContent = 'Müzik açılıyor…'; try { muzik = await muzikAc(f); $('muzAd').textContent = `${f.name} (${sn(muzik.duration)})`; $('muzSil').hidden = false } catch (e) { muzik = null; $('muzSil').hidden = true; $('muzAd').textContent = e.message || 'Müzik açılamadı.' } }
$('muzSil').onclick = () => { muzik = null; $('muzSil').hidden = true; $('muzAd').textContent = 'Müzik seçilmedi.' }

$('basla').onclick = async () => {
  mesgul = true; dugme(); mesaj(); $('son').hidden = true; $('ilerle').hidden = $('dur').hidden = false; $('basla').hidden = true; $('vid').removeAttribute('src'); if (url) URL.revokeObjectURL(url)
  try {
    const r = await filmYap(klip, { ...T }, muzik, (o, a, kal) => { $('cub').value = o; $('asama').textContent = `${a}: %${Math.floor(o * 100)}` + (kal ? kal > 90 ? `, yaklaşık ${Math.round(kal / 60)} dakika kaldı` : `, yaklaşık ${Math.max(1, Math.round(kal))} saniye kaldı` : '') })
    const ad = `MeisterCut ${new Date().toLocaleDateString('sv')}.mp4`, f = new File([r.blob], ad, { type: 'video/mp4' }); url = URL.createObjectURL(r.blob); self.sonuc = r
    $('vid').src = url; $('indir').href = url; $('indir').download = ad; $('bilgi').textContent = `${sn(r.sure)}, ${r.sahne} sahne, ${r.W}×${r.H}, ${Math.round(r.blob.size / 1e6)} MB` + (r.sure < T.sure * .85 ? '. İstediğin süre için yeterli görüntü yoktu, aynı anlar tekrar edilmedi.' : '')
    let ps = false; try { ps = navigator.canShare?.({ files: [f] }) } catch {} $('paylas').hidden = !ps; $('paylas').onclick = () => navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') mesaj('Paylaşım açılamadı. "Dosya olarak indir"i kullan.') })
    $('son').hidden = false; $('son').scrollIntoView({ behavior: 'smooth' })
  } catch (e) { console.error(e); mesaj(e.message === 'Durduruldu.' ? 'Durduruldu.' : `Video hazırlanamadı. ${e.message}`) }
  mesgul = false; $('ilerle').hidden = $('dur').hidden = true; $('basla').hidden = false; $('dur').disabled = false; dugme()
}
$('dur').onclick = () => { kontrol.iptal = true; $('dur').disabled = true }
addEventListener('beforeunload', e => { if (!$('dur').hidden) e.preventDefault() })
if (!('VideoEncoder' in self && 'VideoDecoder' in self)) { $('uyari').hidden = false; $('uyari').textContent = 'Bu tarayıcı video hazırlayamıyor. iPhone\'da Safari, Android\'de Chrome kullan ve telefonunu güncelle.' }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
