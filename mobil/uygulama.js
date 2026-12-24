import { incele, muzikAc, filmYap, renkOrnekleri, kontrol } from './motor.js?v=4'
import { MUZIKLER } from './muzikler.js?v=4'
const $ = i => document.getElementById(i), E = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e }
const svg = (...p) => `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#1b1533" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${p.map(([f, d]) => `<path fill="${f}" d="${d}"/>`).join('')}</g></svg>`
const IKON = {
  kamera: svg(['#ff7a66', 'M5 14h26a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z'], ['#fff', 'M35 22l9-5v16l-9-5z'], ['#fff', 'M20 20a5 5 0 1 0 .01 0z']),
  klaket: svg(['#fff', 'M6 20h36v20H6z'], ['#ff7a66', 'M5 13l34-8 2 7-34 8z'], ['none', 'M15 11l4 6M25 8l4 6']),
  nota: svg(['none', 'M18 35V11l20-4v24'], ['#7fb2ff', 'M12 30a6 5 0 1 0 .01 0z'], ['#7fb2ff', 'M32 26a6 5 0 1 0 .01 0z']),
  kalp: svg(['#ff5c8a', 'M24 41C10 31 5 24 7 16c2-8 13-9 17 0 4-9 15-8 17 0 2 8-3 15-17 25z']),
  makas: svg(['none', 'M17 30L38 7M31 30L10 7'], ['#c3e855', 'M13 29a6 6 0 1 0 .01 0z'], ['#c3e855', 'M35 29a6 6 0 1 0 .01 0z']),
  yildiz: svg(['#ffe45c', 'M24 5l6 12 13 2-9.500 9 2.300 13L24 35l-11.800 6 2.300-13L5 19l13-2z']),
  film: svg(['#3fd6c2', 'M6 10h36v28H6z'], ['#fff', 'M15 10h18v28H15z'], ['none', 'M6 19h9M6 29h9M33 19h9M33 29h9']),
  firca: svg(['#c5b0ff', 'M38 5l5 5-20 21-6-6z'], ['#ffa94d', 'M17 25l6 6c0 8-8 12-17 11 5-3 3-7 4-11 1-4 4-6 7-6z'])
}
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
let klip = [], kendi = null, ornek = {}, mesgul = false, simdi = 0, url = null, kuyruk = Promise.resolve()
const mesaj = t => { $('mesaj').hidden = !t; $('mesaj').textContent = t || '' }
const sn = s => s === Infinity ? 'Foto' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/* ---- Adımlar: her soru kendi renginde, soldan sağa ---- */
const ADIM = [['cekim', '#ffc933'], ['renk', '#ff7a66'], ['sahne', '#ff9ccb'], ['muzik', '#3fd6c2'], ['gecis', '#7fb2ff'], ['sure', '#c3e855'], ['yazi', '#c5b0ff'], ['ayrinti', '#ffa94d']]
const bolum = {}
for (const [k] of ADIM) { bolum[k] = E('section', { className: 'adim' }); $('sahne').append(bolum[k]); $('yol').append(E('i')) }
const doldur = (k, baslik, ...ic) => bolum[k].replaceChildren(E('h2', { textContent: baslik, tabIndex: -1 }), ...ic)
function secenek(alan, l, sinif, on) {
  const o = E('div', { className: 'op ' + (sinif || ''), role: 'radiogroup' })
  for (const [v, ad, alt] of l) { const i = E('input', { type: 'radio', name: alan, checked: T[alan] === v }), e = E('label', {}, i, ...(on ? [on(v)] : [])), y = E('span', { textContent: ad }); i.onchange = () => { T[alan] = v; kaydet() }; if (alt) y.append(E('small', { textContent: alt })); e.append(y); o.append(e) }
  return o
}
const cal = new Audio(); let calan = null
const sus = () => { cal.pause(); calan?.(false); calan = null }; cal.onended = sus
const RENKLI = { dogal: '#7fbf8e', sicak: '#f0a03c', film: '#b59a7a', sinematik: '#2f7f8c', havadar: '#f6d5dc', koyu: '#4a3340', sb: '#8b8b8b' }
const CIZ = {
  cekim() {
    let i = $('izg'); if (!i) { i = E('div', { id: 'izg' }); doldur('cekim', 'Çekimlerini seç', E('p', { id: 'say', className: 'a' }), i); $('say').setAttribute('role', 'status') }
    const f = E('input', { type: 'file', id: 'dosya', multiple: true, accept: 'video/*,image/*', disabled: mesgul }), b = E('label', { className: 'dug' }); f.onchange = () => ekle([...f.files])
    if (!klip.length) b.innerHTML = IKON.kamera; else b.append(E('b', { textContent: '+' })); b.append(klip.length ? 'Ekle' : 'Galeriden seç', f)
    i.className = klip.length ? '' : 'bos'
    i.replaceChildren(b, ...klip.map((k, n) => E('button', { ariaLabel: `${n + 1}. çekim`, onclick: () => duzenle(k) }, E('img', { src: k.kucuk, alt: '' }), E('span', { textContent: sn(k.sure) })))); alt()
  },
  renk() { doldur('renk', 'Renkler nasıl olsun?', ...(ornek.dogal ? [] : [E('p', { className: 'a', textContent: 'Çekim seçince renkleri kendi görüntünde görürsün.' })]), secenek('renk', RENK, 'renk', v => ornek[v] ? E('img', { src: ornek[v], alt: '' }) : E('em', { style: `background:${RENKLI[v]}` }))) },
  sahne() { doldur('sahne', SORU.sahne[1], secenek('sahne', SORU.sahne[2])) },
  gecis() { doldur('gecis', SORU.gecis[1], secenek('gecis', SORU.gecis[2].map(x => x.slice(0, 2)), 'gec', v => E('div', { className: 'mini' }, E('i', { style: `animation-name:${v}` })))) },
  sure() { doldur('sure', SORU.sure[1], secenek('sure', SORU.sure[2], 'iki'), E('p', { className: 'a', style: 'margin-top:14px', textContent: 'Uzun video için yeterli görüntü gerekir. Eksik kalırsa video kısalır, aynı an tekrar edilmez.' })) },
  yazi() {
    const k = E('div', { hidden: !T.yazi }), o = secenek('yazi', [[true, 'Evet'], [false, 'Hayır']], 'iki'); o.addEventListener('change', () => k.hidden = !T.yazi)
    for (const [a, p] of [['isim', 'Başlık veya isimler, örneğin Elif & Murat'], ['tarih', 'Tarih veya yer']]) { const i = E('input', { type: 'text', placeholder: p, ariaLabel: p, maxLength: 60, value: T[a] }); i.oninput = () => T[a] = i.value.trim(); k.append(i) }
    doldur('yazi', 'Başta ve sonda yazı olsun mu?', o, k)
  },
  ayrinti() { doldur('ayrinti', 'Son ayrıntılar', ...['ses', 'yon', 'kalite'].flatMap(a => [E('h3', { textContent: SORU[a][1] }), secenek(a, SORU[a][2], a === 'ses' ? '' : 'iki')])) },
  muzik() {
    const o = E('div'), ekle = (deger, ad, alt, dosya) => {
      const i = E('input', { type: 'radio', name: 'parca', checked: deger === 'kendi' ? !!kendi : !kendi && T.parca === deger }); i.onchange = () => { if (deger !== 'kendi') { kendi = null; T.parca = deger; kaydet() } }
      const s = E('div', { className: 'par op', style: 'display:flex' }, E('label', {}, i, ad, E('small', { textContent: alt })))
      if (dosya) { const b = E('button', { textContent: '▶', ariaLabel: `${ad} dinle` }), g = v => { b.textContent = v ? '❚❚' : '▶'; b.ariaLabel = v ? 'Durdur' : `${ad} dinle` }; b.onclick = () => { const acikti = calan === g; sus(); if (acikti) return; calan = g; cal.src = dosya; cal.play().then(() => calan === g && g(true), () => g(false)) }; s.append(b) }
      o.append(s)
    }
    const f = E('input', { type: 'file', accept: 'audio/*,video/*,.mp3,.m4a,.wav', ariaLabel: 'Kendi müziğini seç' }), d = E('p', { className: 'a', style: 'margin:6px 0 12px', textContent: 'Bir videonun sesini de kullanabilirsin.' }); d.setAttribute('role', 'status')
    f.onchange = async () => { const x = f.files[0]; if (!x) return; d.textContent = 'Müzik açılıyor…'; try { kendi = { ad: x.name, ses: await muzikAc(x) }; CIZ.muzik() } catch (e) { d.textContent = e.message || 'Müzik açılamadı.' } }
    if (kendi) ekle('kendi', kendi.ad, `Senin müziğin, ${sn(kendi.ses.duration)}`)
    ekle('', 'Müziksiz', 'Yalnız çekimlerin kendi sesi')
    const once = T.sahne >= 4.5 ? ['Romantik', 'Sakin', 'Sinematik', 'Neşeli', 'Enerjik'] : T.sahne >= 3 ? ['Neşeli', 'Sinematik', 'Romantik', 'Sakin', 'Enerjik'] : ['Enerjik', 'Neşeli', 'Sinematik', 'Sakin', 'Romantik']   // tempoya uyan türler üstte
    for (const t of once) { o.append(E('h3', { textContent: t })); for (const [k, ad, tur, kim, s] of MUZIKLER) if (tur === t) ekle(k, ad, `${kim}, ${sn(s)}`, `muzik/${k}.m4a`) }
    doldur('muzik', 'Hangi müzik çalsın?', E('label', { className: 'dug tam', style: 'margin-top:4px' }, 'Kendi müziğini seç', f), d, o, E('p', { className: 'a', style: 'margin-top:14px' }, 'Kitaplıktaki müzikler telifsizdir (CC0). ', E('a', { href: 'muzik/KAYNAKLAR.txt', target: '_blank', textContent: 'Kaynaklar' })))
  }
}
function alt() {
  const s = simdi === ADIM.length - 1; $('ileri').textContent = s ? 'Videoyu hazırla' : 'Devam'; $('ileri').disabled = mesgul || !klip.length; $('once').hidden = !simdi; $('atla').hidden = !klip.length || s; $('atla').disabled = mesgul
}
function git(n, odak = true) {
  sus(); simdi = n; const [k, r] = ADIM[n]; if (k !== 'cekim') CIZ[k]()
  ADIM.forEach(([a], i) => { bolum[a].className = 'adim' + (i < n ? ' once' : i === n ? ' simdi' : ''); bolum[a].inert = i !== n; $('yol').children[i].className = i <= n ? 'ok' : '' })
  $('yol').ariaLabel = `Adım ${n + 1}/${ADIM.length}`; boya(r); bolum[k].scrollTop = 0; mesaj(); alt(); if (odak) bolum[k].querySelector('h2').focus({ preventScroll: true })
}
const boya = r => { document.documentElement.style.setProperty('--r', r); document.querySelector('meta[name=theme-color]').content = r }
// Telefonun geri tuşu bir önceki soruya döner
history.replaceState({ a: 0 }, '')
addEventListener('popstate', e => { const a = e.state?.a ?? 0; if (!$('hazir').hidden || !$('son').hidden) return history.pushState({ a: simdi }, ''); git(klip.length ? Math.min(a, ADIM.length - 1) : 0) })
$('ileri').onclick = () => { if (simdi === ADIM.length - 1) return hazirla(); history.pushState({ a: simdi + 1 }, ''); git(simdi + 1) }
$('once').onclick = () => history.back(); $('atla').onclick = () => hazirla()

/* ---- Çekimler ---- */
const say = () => { const t = klip.filter(k => k.tur === 'video').reduce((a, k) => a + k.sure, 0); $('say').textContent = klip.length ? `${klip.length} çekim seçildi` + (t ? `, ${sn(t)} görüntü` : '') + '. Sırasını değiştirmek için dokun.' : 'Görüntülerin telefonundan çıkmaz.' }
$('kapat').onclick = () => $('pen').close(); $('pen').onclick = e => { if (e.target === $('pen')) $('pen').close() }
function duzenle(k) {
  const i = klip.indexOf(k), tasi = d => { klip.splice(i, 1); klip.splice(i + d, 0, k); CIZ.cekim(); duzenle(k) }, b = (t, f, d) => E('button', { className: 'tam', textContent: t, onclick: f, disabled: !!d })
  $('pt').textContent = `${i + 1}. çekim`; $('pi').replaceChildren(E('img', { src: k.kucuk, alt: '', style: 'display:block;max-height:30dvh;margin:auto;border-radius:12px' }), b('Öne al', () => tasi(-1), !i), b('Arkaya al', () => tasi(1), i === klip.length - 1), b('Çıkar', () => { klip.splice(i, 1); CIZ.cekim(); say(); $('pen').close() })); if (!$('pen').open) $('pen').showModal()
}
function ekle(l) { kuyruk = kuyruk.then(async () => {
  mesgul = true; CIZ.cekim(); mesaj(); const hata = []
  for (let i = 0; i < l.length; i++) { $('say').textContent = `İnceleniyor: ${i + 1}/${l.length}`; try { const ilk = !klip.length, k = await incele(l[i]); klip.push(k); if (ilk) ornek = renkOrnekleri(k); CIZ.cekim() } catch (e) { hata.push(`${l[i].name}: ${e.message}`) } }
  mesgul = false; say(); CIZ.cekim(); if (hata.length) mesaj(`${hata.length} dosya eklenemedi. ${hata.slice(0, 2).join(' ')}`) }) }

/* ---- Hazırlanma sahnesi ---- */
$('iko').innerHTML = ['klaket', 'nota', 'kalp', 'makas', 'yildiz', 'film', 'firca'].map((k, i, l) => IKON[k].replace('<svg', `<svg style="--d:${i * 360 / l.length}deg"`)).join('')
const goster = a => { for (const k of ['uyg', 'hazir', 'son']) $(k).hidden = k !== a }
function kareGoster(c) { const x = $('kare').getContext('2d'), k = Math.min(c.width, c.height); x.drawImage(c, (c.width - k) / 2, (c.height - k) * .4, k, k, 0, 0, 180, 180) }
async function hazirla() {
  sus(); mesgul = true; mesaj(); $('dur').disabled = false; $('yuz').textContent = '%0'; $('kalan').textContent = ''; $('asama').textContent = 'Hazırlanıyor'; $('kare').getContext('2d').clearRect(0, 0, 180, 180); goster('hazir')
  { const b = new Image(); b.onload = () => $('kare').getContext('2d').drawImage(b, 0, (b.width - b.height) / 2 * 180 / b.width, 180, 180 * b.height / b.width); b.src = klip[0].kucuk }
  let hata = ''
  try {
    let muzik = kendi?.ses || null
    if (!muzik && T.parca) { $('asama').textContent = 'Müzik indiriliyor'; const r = await fetch(`muzik/${T.parca}.m4a`).catch(() => null); if (!r?.ok) throw Error('Müzik indirilemedi. İnternet bağlantını kontrol et.'); muzik = await muzikAc(new File([await r.blob()], 'muzik.m4a')) }
    const r = await filmYap(klip, { ...T }, muzik, (o, a, kal, c) => { $('yuz').textContent = `%${Math.floor(o * 100)}`; if ($('asama').textContent !== a) $('asama').textContent = a; $('kalan').textContent = kal ? kal > 90 ? `Yaklaşık ${Math.round(kal / 60)} dakika kaldı` : `Yaklaşık ${Math.max(1, Math.round(kal))} saniye kaldı` : ''; if (c) kareGoster(c) })
    if (url) URL.revokeObjectURL(url)
    const ad = `MeisterCut ${new Date().toLocaleDateString('sv')}.mp4`, f = new File([r.blob], ad, { type: 'video/mp4' }); url = URL.createObjectURL(r.blob); self.sonuc = r
    $('vid').src = url + '#t=1.5'; $('indir').href = url; $('indir').download = ad; $('bilgi').textContent = `${sn(r.sure)}, ${r.sahne} sahne, ${r.W}×${r.H}, ${Math.round(r.blob.size / 1e6)} MB` + (r.sure < T.sure * .85 ? '. İstediğin süre için yeterli görüntü yoktu, aynı anlar tekrar edilmedi.' : '')
    let ps = false; try { ps = navigator.canShare?.({ files: [f] }) } catch {} $('paylas').hidden = !ps; $('paylas').onclick = () => navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') $('bilgi').textContent = 'Paylaşım açılamadı. "Dosya olarak indir"i kullan.' })
    goster('son'); boya('#ffc933'); $('sb').focus()
  } catch (e) { console.error(e); hata = e.message === 'Durduruldu.' ? 'Durduruldu.' : `Video hazırlanamadı. ${e.message}`; goster('uyg') }
  mesgul = false; CIZ.cekim(); if (hata) mesaj(hata)
}
$('dur').onclick = () => { kontrol.iptal = true; $('dur').disabled = true; $('asama').textContent = 'Durduruluyor' }
let emin = 0
$('yeni').onclick = () => { // Kaydedilmemiş video yanlışlıkla silinmesin
  if (Date.now() - emin > 5000) { emin = Date.now(); $('yeni').textContent = 'Videoyu kaydettiysen tekrar dokun'; setTimeout(() => $('yeni').textContent = 'Yeni video', 5000); return }
  emin = 0; $('yeni').textContent = 'Yeni video'; $('vid').removeAttribute('src'); $('vid').load(); if (url) URL.revokeObjectURL(url); url = null; self.sonuc = null; klip = []; ornek = {}; T.isim = T.tarih = ''; goster('uyg'); history.pushState({ a: 0 }, ''); CIZ.cekim(); say(); git(0)
}
$('geri').onclick = () => { $('vid').pause(); goster('uyg'); history.pushState({ a: 1 }, ''); git(1) }
addEventListener('beforeunload', e => { if (!$('hazir').hidden) e.preventDefault() })
CIZ.cekim(); say(); git(0, false)
if (!('VideoEncoder' in self && 'VideoDecoder' in self)) mesaj('Bu tarayıcı video hazırlayamıyor. iPhone\'da Safari, Android\'de Chrome kullan ve telefonunu güncelle.')
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
