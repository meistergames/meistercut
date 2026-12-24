import { incele, muzikAc, filmYap, renkOrnekleri, kontrol, gecisOnizle, sahnelere, ritmeOturt, tepeler, vuruslar, kareAl, enUzun, EN_AZ } from './motor.js?v=5'
import { MUZIKLER } from './muzikler.js?v=5'
const $ = i => document.getElementById(i), E = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e }
const iko = (k, c) => E('img', { src: `ikon/${k}.webp`, alt: '', className: c || '' })
const KONFETI = [[1, .35, .37], [1, .79, .2], [.25, .84, .76], [.5, .7, 1], [.77, .69, 1], [.76, .91, .33]], ALTIN = [[1, .84, .45], [.93, .72, .3], [1, .95, .8], [1, 1, 1]]
const pr = (k, n, hareket, boy) => ({ img: `ikon/${k}.webp`, n, hareket, boy })
// Özel günler: ikon, hazır yazı, önerilen müzik, videodaki efekt
const GUN = {
  yok: ['hayir', 'Özel gün değil'],
  dogum: ['pasta', 'Doğum günü', 'İyi ki doğdun', 'ozel-dogum', { parca: [pr('balon', 9, 'yuksel', .17)], konfeti: KONFETI }],
  dugun: ['yuzuk', 'Düğün', 'Sonsuza dek', 'ozel-dugun', { parca: [pr('beyazkalp', 10, 'yuksel', .085)], konfeti: ALTIN }],
  sevgi: ['kalpok', 'Sevgililer günü', 'Seni seviyorum', 'daisy', { parca: [pr('kalp', 14, 'yuksel', .1)] }],
  bebek: ['bebek', 'Bebek', 'Hoş geldin bebek', 'ozel-bebek', { parca: [pr('ayicik', 5, 'yuksel', .15), pr('yildiz', 8, 'yuksel', .08)] }],
  mezun: ['kep', 'Mezuniyet', 'Mezun oldum', 'new-sunrise', { parca: [pr('kep', 9, 'firla', .16)], konfeti: ALTIN }],
  yilbasi: ['agac', 'Yılbaşı', 'Mutlu yıllar', 'ozel-yilbasi', { parca: [pr('kar', 34, 'kar', .055)] }],
  bayram: ['lolipop', 'Bayram', 'İyi bayramlar', 'summers', { parca: [pr('seker', 8, 'firla', .12), pr('lolipop', 6, 'firla', .13)], konfeti: KONFETI }]
}
let gun = 'yok'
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
let R = null, sonParca = null, klip = [], kendi = null, ornek = {}, mesgul = false, simdi = 0, url = null, kuyruk = Promise.resolve()
const mesaj = t => { $('mesaj').hidden = !t; $('mesaj').textContent = t || '' }
const sn = s => s === Infinity ? 'Foto' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/* ---- Adımlar: her soru kendi renginde, soldan sağa ---- */
const ADIM = [['cekim', '#ffc933'], ['gun', '#6fd3ff'], ['renk', '#ff7a66'], ['sahne', '#ff9ccb'], ['muzik', '#3fd6c2'], ['gecis', '#7fb2ff'], ['sure', '#c3e855'], ['yazi', '#c5b0ff'], ['ayrinti', '#ffa94d']]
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
    if (!klip.length) b.append(iko('kamera')); else b.append(E('b', { textContent: '+' })); b.append(klip.length ? 'Ekle' : 'Galeriden seç', f)
    i.className = klip.length ? '' : 'bos'
    i.replaceChildren(b, ...klip.map((k, n) => E('button', { ariaLabel: `${n + 1}. çekim`, onclick: () => duzenle(k) }, E('img', { src: k.kucuk, alt: '' }), E('span', { textContent: sn(k.sure) })))); alt()
  },
  gun() {
    const o = E('div', { className: 'op gun', role: 'radiogroup' })
    for (const k in GUN) { const i = E('input', { type: 'radio', name: 'gun', checked: gun === k }); i.onchange = () => { const eski = GUN[gun][3]; if (!kendi && (!T.parca || T.parca === eski)) T.parca = GUN[k][3] || ''; gun = k }; o.append(E('label', {}, i, iko(GUN[k][0]), GUN[k][1])) }
    doldur('gun', 'Özel bir gün mü?', E('p', { className: 'a', textContent: 'Seçersen güne uygun efekt, yazı ve müzik gelir. Hepsini sonra değiştirebilirsin.' }), o)
  },
  renk() { doldur('renk', 'Renkler nasıl olsun?', ...(ornek.dogal ? [] : [E('p', { className: 'a', textContent: 'Çekim seçince renkleri kendi görüntünde görürsün.' })]), secenek('renk', RENK, 'renk', v => ornek[v] ? E('img', { src: ornek[v], alt: '' }) : E('em', { style: `background:${RENKLI[v]}` }))) },
  sahne() { doldur('sahne', SORU.sahne[1], secenek('sahne', SORU.sahne[2], 'ik', v => iko({ 4.8: 'cicek', 3.6: 'denge', 2.1: 'ates', 1.3: 'roket' }[v]))) },
  gecis() {
    const c = E('canvas', { width: 360, height: 360 }), ad = E('b'), o = secenek('gecis', SORU.gecis[2].map(x => x.slice(0, 2)), 'gec')
    doldur('gecis', SORU.gecis[1], E('div', { id: 'gon' }, c, ad), o)
    const yukle = x => new Promise((r, h) => { const i = new Image(); i.onload = () => r(i); i.onerror = h; i.src = x })
    const A = klip[0].kucuk, B = klip.find(k => k.kucuk !== A && k !== klip[0])?.kucuk, benim = simdi
    Promise.all([yukle(A), B ? yukle(B) : yukle('ikon/palet.webp').then(i => { const q = E('canvas', { width: 360, height: 360 }), x = q.getContext('2d'); x.fillStyle = '#ffc933'; x.fillRect(0, 0, 360, 360); x.drawImage(i, 70, 70, 220, 220); return q })]).then(([a, b]) => {
      if (simdi !== benim || !c.isConnected || !$('hazir').hidden) return; oniz?.kapat(); oniz = gecisOnizle(c, a, b, T.gecis, k => ad.textContent = SORU.gecis[2].find(x => x[0] === k)[1]) }).catch(() => $('gon')?.remove())
    o.addEventListener('change', () => oniz?.sec(T.gecis))
  },
  sure() { doldur('sure', SORU.sure[1], secenek('sure', SORU.sure[2], 'iki'), E('p', { className: 'a', style: 'margin-top:14px', textContent: 'Uzun video için yeterli görüntü gerekir. Eksik kalırsa video kısalır, aynı an tekrar edilmez.' })) },
  yazi() {
    const k = E('div', { hidden: !T.yazi }), o = secenek('yazi', [[true, 'Evet'], [false, 'Hayır']], 'iki'); o.addEventListener('change', () => k.hidden = !T.yazi)
    for (const [a, p] of [['isim', GUN[gun][2] ? `İsim (boşsa: ${GUN[gun][2]})` : 'Başlık veya isimler, örneğin Elif & Murat'], ['tarih', 'Tarih veya yer']]) { const i = E('input', { type: 'text', placeholder: p, ariaLabel: p, maxLength: 60, value: T[a] }); i.oninput = () => T[a] = i.value.trim(); k.append(i) }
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
    once.unshift('Özel günler'); if (gun === 'yok') once.push(once.shift())
    for (const t of once) { o.append(E('h3', { textContent: t })); for (const [k, ad, tur, kim, s] of MUZIKLER) if (tur === t) ekle(k, ad, `${kim}, ${sn(s)}`, `muzik/${k}.m4a`) }
    doldur('muzik', 'Hangi müzik çalsın?', E('label', { className: 'dug tam', style: 'margin-top:4px' }, 'Kendi müziğini seç', f), d, o, E('p', { className: 'a', style: 'margin-top:14px' }, 'Kitaplıktaki müzikler telifsizdir (CC0). ', E('a', { href: 'muzik/KAYNAKLAR.txt', target: '_blank', textContent: 'Kaynaklar' })))
  }
}
function alt() {
  const s = simdi === ADIM.length - 1; $('ileri').textContent = s ? 'Videoyu hazırla' : 'Devam'; $('ileri').disabled = mesgul || !klip.length; $('once').hidden = !simdi; $('atla').hidden = !klip.length || s; $('atla').disabled = mesgul
}
let oniz = null
function git(n, odak = true) {
  sus(); simdi = n; const [k, r] = ADIM[n]; oniz?.kapat(); oniz = null; if (k !== 'cekim') CIZ[k]()
  ADIM.forEach(([a], i) => { bolum[a].className = 'adim' + (i < n ? ' once' : i === n ? ' simdi' : ''); bolum[a].inert = i !== n; $('yol').children[i].className = i <= n ? 'ok' : '' })
  $('yol').ariaLabel = `Adım ${n + 1}/${ADIM.length}`; boya(r); bolum[k].scrollTop = 0; mesaj(); alt(); if (odak) bolum[k].querySelector('h2').focus({ preventScroll: true })
}
const boya = r => { document.documentElement.style.setProperty('--r', r); document.querySelector('meta[name=theme-color]').content = r }
// Telefonun geri tuşu bir önceki soruya döner
history.replaceState({ a: 0 }, '')
addEventListener('popstate', e => { const a = e.state?.a ?? 0; if ($('uyg').hidden) return history.pushState({ a: simdi }, ''); git(klip.length ? Math.min(a, ADIM.length - 1) : 0) })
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
$('iko').append(...['klaket', 'nota', 'kalp', 'makas', 'yildiz', 'film', 'palet'].map((k, i, l) => { const e = E('span', {}, iko(k)); e.style.setProperty('--d', `${i * 360 / l.length}deg`); return e }))
const goster = a => { for (const k of ['uyg', 'hazir', 'son', 'rotus']) $(k).hidden = k !== a }
function kareGoster(c) { const x = $('kare').getContext('2d'), k = Math.min(c.width, c.height); x.drawImage(c, (c.width - k) / 2, (c.height - k) * .4, k, k, 0, 0, 180, 180) }
function ayar(elle) {
  const t = { ...T, elle, efekt: GUN[gun][4] }, y = GUN[gun][2]
  if (y) { if (!t.isim) t.isim = y; else if (!t.tarih) t.tarih = y }
  return t
}
async function hazirla(elle) {
  sus(); oniz?.kapat(); oniz = null; $('rv').pause(); $('vid').pause(); mesgul = true; mesaj(); $('dur').disabled = false; $('yuz').textContent = '%0'; $('kalan').textContent = ''; $('asama').textContent = 'Hazırlanıyor'; $('kare').getContext('2d').clearRect(0, 0, 180, 180); goster('hazir')
  { const b = new Image(); b.onload = () => $('kare').getContext('2d').drawImage(b, 0, (b.width - b.height) / 2 * 180 / b.width, 180, 180 * b.height / b.width); b.src = klip[0].kucuk }
  let hata = ''
  try {
    let muzik = kendi?.ses || null
    if (!muzik && T.parca) { $('asama').textContent = 'Müzik indiriliyor'; const r = await fetch(`muzik/${T.parca}.m4a`).catch(() => null); if (!r?.ok) throw Error('Müzik indirilemedi. İnternet bağlantını kontrol et.'); muzik = await muzikAc(new File([await r.blob()], 'muzik.m4a')) }
    const r = await filmYap(klip, ayar(elle), muzik, (o, a, kal, c) => { $('yuz').textContent = `%${Math.floor(o * 100)}`; if ($('asama').textContent !== a) $('asama').textContent = a; $('kalan').textContent = kal ? kal > 90 ? `Yaklaşık ${Math.round(kal / 60)} dakika kaldı` : `Yaklaşık ${Math.max(1, Math.round(kal))} saniye kaldı` : ''; if (c) kareGoster(c) })
    if (url) URL.revokeObjectURL(url)
    const ad = `MeisterCut ${new Date().toLocaleDateString('sv')}.mp4`, f = new File([r.blob], ad, { type: 'video/mp4' }); url = URL.createObjectURL(r.blob); self.sonuc = r
    sonParca = { tepe: r.tepe, vurus: r.vurus }; if (elle) R.degisti = false; else R = null
    $('vid').src = url + '#t=1.5'; $('indir').href = url; $('indir').download = ad; $('bilgi').textContent = `${sn(r.sure)}, ${r.sahne} sahne, ${r.W}×${r.H}, ${Math.round(r.blob.size / 1e6)} MB` + (r.sure < T.sure * .85 ? '. İstediğin süre için yeterli görüntü yoktu, aynı anlar tekrar edilmedi.' : '')
    let ps = false; try { ps = navigator.canShare?.({ files: [f] }) } catch {} $('paylas').hidden = !ps; $('paylas').onclick = () => navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') $('bilgi').textContent = 'Paylaşım açılamadı. "Dosya olarak indir"i kullan.' })
    goster('son'); boya('#ffc933'); $('rv').removeAttribute('src'); $('sb').focus()
  } catch (e) { console.error(e); hata = e.message === 'Durduruldu.' ? 'Durduruldu.' : `Video hazırlanamadı. ${e.message}`; goster(elle ? 'rotus' : 'uyg'); if (!elle) git(simdi, false) }
  mesgul = false; CIZ.cekim(); if (hata) elle ? $('pano').prepend(E('p', { className: 'hata', textContent: hata })) : mesaj(hata)
}
$('dur').onclick = () => { kontrol.iptal = true; $('dur').disabled = true; $('asama').textContent = 'Durduruluyor' }
/* ---------- Rötuş: sahneler ve müzik elle ---------- */
const PX = 26, sny = x => `${x.toFixed(1).replace('.', ',')} sn`
let secim = 0   // sahne numarası ya da 'm' (müzik)
const degisti = () => { R.degisti = true; $('rgun').disabled = !R.sahne.length }
const basi = i => R.sahne.slice(0, i).reduce((a, s) => a + s.sn, 0)
$('rot').onclick = () => {
  $('vid').pause(); if (!R) { R = { sahne: sahnelere(sonuc), muzikBas: 0, muzikSes: 1, ortam: kendi || T.parca ? { yok: 0, kisik: .25, acik: 1 }[T.ses] : 1, degisti: false }; secim = 0 }
  $('rv').src = url + '#t=0.8'; $('rgun').disabled = !R.degisti; goster('rotus'); $('rotus').scrollTop = 0; cizR(); kareler()
}
$('rkap').onclick = () => { $('rv').pause(); goster('son') }
$('rgun').onclick = () => hazirla({ sahne: R.sahne, muzikBas: R.muzikBas, muzikSes: R.muzikSes, ortam: R.ortam })
let kareNo = 0
async function kareler() { const n = ++kareNo; for (const s of R.sahne) { if (s.resim || n !== kareNo || $('rotus').hidden) continue; try { s.resim = await kareAl(s.k, s.bas + s.sn / 2) } catch { s.resim = s.k.kucuk } if (n !== kareNo || !R) return; const i = R.sahne.indexOf(s), b = $('sat').children[i]; if (b) b.firstChild.src = s.resim } }
function cizR() {
  $('sat').replaceChildren(...R.sahne.map((s, i) => { const b = E('button', { ariaLabel: `${i + 1}. sahne, ${sny(s.sn)}`, className: secim === i ? 'sec' : '', onclick: () => { secim = i; cizR(); if (!R.degisti) $('rv').currentTime = basi(i) + .1 } }, E('img', { src: s.resim || s.k.kucuk, alt: '' }), E('span', { textContent: s.sn.toFixed(1).replace('.', ',') })); b.style.width = `${Math.max(30, s.sn * PX - 3)}px`; return b }))
  dalga(); pano()
}
function dalga() {
  const m = $('mzk'), c = m.firstChild, w = Math.round(R.sahne.reduce((a, s) => a + Math.max(33, s.sn * PX), 0)) - 3, x = c.getContext('2d'); m.className = secim === 'm' ? 'sec' : ''; c.width = w; c.style.width = w + 'px'; m.style.width = w + 'px'
  const t = sonParca?.tepe; x.fillStyle = '#1b1533'
  if (!t) { x.font = '600 15px system-ui'; x.fillText('Müzik yok, dokunup ekleyebilirsin', 12, 29); return }
  x.fillStyle = '#2f6bff'; for (let i = 0; i < w; i += 3) { const y = t[Math.floor((i / PX + R.muzikBas) * 20) % t.length] || 0, h = Math.max(2, y * R.muzikSes * 40); x.fillRect(i, 24 - h / 2, 2, Math.min(h, 46)) }
}
$('mzk').onclick = () => { secim = 'm'; cizR() }
const satir = (ad, ...ic) => E('div', { className: 'dz' }, E('span', { textContent: ad }), ...ic)
function surgu(ad, min, max, adim, d, yaz, metin) { const b = E('span', { textContent: metin(d), style: 'flex:0 0 58px;text-align:right;font-size:15px' }), i = E('input', { type: 'range', min, max, step: adim, ariaLabel: ad }); i.value = d; i.oninput = () => { yaz(+i.value, false); b.textContent = metin(+i.value); degisti() }; i.onchange = () => yaz(+i.value, true); return satir(ad, i, b) }
const yz = x => `%${Math.round(x * 100)}`
function pano() {
  const p = $('pano')
  if (secim === 'm') {
    const sec = E('select', { ariaLabel: 'Müzik parçası' }, ...(kendi ? [E('option', { value: 'kendi', textContent: kendi.ad })] : []), E('option', { value: '', textContent: 'Müziksiz' }), ...MUZIKLER.map(m => E('option', { value: m[0], textContent: `${m[1]} (${m[2]})` }))); sec.value = kendi ? 'kendi' : T.parca
    sec.onchange = async () => { if (sec.value === 'kendi') return; kendi = null; T.parca = sec.value; kaydet(); R.muzikBas = 0; sonParca = null; degisti(); const bu = T.parca; if (bu) try { const a = await muzikAc(new File([await (await fetch(`muzik/${bu}.m4a`)).blob()], 'm.m4a')); if (bu !== T.parca) return; sonParca = { tepe: tepeler(a), vurus: vuruslar(a) } } catch {} if (secim === 'm') cizR(); else dalga() }
    const uz = (sonParca?.tepe?.length || 0) / 20
    p.replaceChildren(E('h3', { textContent: 'Ses ve müzik' }), satir('Parça', sec), ...(uz > 5 ? [surgu('Başlangıç', 0, Math.floor(uz - 4), .5, R.muzikBas, v => { R.muzikBas = v; dalga() }, sn), surgu('Müzik sesi', 0, 1.5, .05, R.muzikSes, v => { R.muzikSes = v; dalga() }, yz)] : []), surgu('Çekim sesi', 0, 1.5, .05, R.ortam, v => R.ortam = v, yz),
      ...(sonParca?.vurus?.length ? [E('button', { className: 'tam', textContent: 'Kesmeleri ritme oturt', onclick: () => { R.sahne = ritmeOturt(R.sahne, sonParca.vurus, R.muzikBas); degisti(); cizR() } })] : []))
    return
  }
  const i = secim = Math.min(secim, R.sahne.length - 1), s = R.sahne[i], uz = enUzun(s), foto = s.k.tur === 'foto', yenile = () => { s.resim = null; degisti(); cizR(); kareler() }
  const sure = d => { s.sn = Math.min(uz, Math.max(EN_AZ, Math.round((s.sn + d) * 10) / 10)); if (!foto) s.bas = Math.min(s.bas, Math.max(0, s.k.sure - s.sn - .05)); yenile() }
  const tasi = d => { R.sahne.splice(i, 1); R.sahne.splice(i + d, 0, s); secim = i + d; degisti(); cizR(); $('sat').children[secim].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }
  const ge = E('select', { ariaLabel: 'Bu sahneye geçiş' }, ...SORU.gecis[2].filter(x => x[0] !== 'karisik').map(x => E('option', { value: x[0], textContent: x[1] }))); ge.value = s.gecis; ge.onchange = () => { s.gecis = ge.value; degisti() }
  const dg = (t, ad, f, d) => E('button', { textContent: t, ariaLabel: ad, onclick: f, disabled: !!d })
  p.replaceChildren(E('h3', {}, E('span', { textContent: `${i + 1}. sahne` }), E('span', { className: 'a', style: 'font-weight:400', textContent: `${R.sahne.length} sahne, ${sn(basi(R.sahne.length))}` })),
    satir('Süre', dg('−', 'Kısalt', () => sure(-.5), s.sn <= EN_AZ), E('b', { textContent: sny(s.sn) }), dg('+', 'Uzat', () => sure(.5), s.sn >= uz - .01)),
    ...(!foto && s.k.sure - s.sn > .3 ? [surgu('Hangi an', 0, Math.floor((s.k.sure - s.sn - .05) * 10) / 10, .1, s.bas, (v, bitti) => { s.bas = v; if (bitti) { s.resim = null; kareler() } }, sny)] : []),
    ...(i ? [satir('Geçiş', ge)] : []), ...(s.k.ses ? [surgu('Sahne sesi', 0, 2, .1, s.ses, v => s.ses = v, yz)] : []),
    E('div', { style: 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:10px' }, dg('Öne al', 'Öne al', () => tasi(-1), !i), dg('Arkaya al', 'Sahneyi arkaya al', () => tasi(1), i === R.sahne.length - 1), dg('Çıkar', 'Sahneyi çıkar', () => { R.sahne.splice(i, 1); degisti(); cizR() }, R.sahne.length < 2)))
}
// Kırmızı çizgi videoyla birlikte ilerler
function ibre() { requestAnimationFrame(ibre); if ($('rotus').hidden || !R) return; const t = $('rv').currentTime; let x = 0, k = 0, b = null; for (let i = 0; i < R.sahne.length; i++) { b = $('sat').children[i]; if (!b) return; const s = R.sahne[i].sn; x = b.offsetLeft; if (t < k + s || i === R.sahne.length - 1) { x += Math.min(1, (t - k) / s) * b.offsetWidth; break } k += s } $('ibre').style.left = x + 'px'; const z = $('zaman'); if (!$('rv').paused) { const g = x + 18 - z.clientWidth / 2; if (Math.abs(z.scrollLeft - g) > 4) z.scrollLeft = g } }
ibre()
let emin = 0
$('yeni').onclick = () => { // Kaydedilmemiş video yanlışlıkla silinmesin
  if (Date.now() - emin > 5000) { emin = Date.now(); $('yeni').textContent = 'Videoyu kaydettiysen tekrar dokun'; setTimeout(() => $('yeni').textContent = 'Yeni video', 5000); return }
  emin = 0; $('yeni').textContent = 'Yeni video'; $('vid').removeAttribute('src'); $('vid').load(); if (url) URL.revokeObjectURL(url); url = null; self.sonuc = null; klip = []; ornek = {}; R = null; gun = 'yok'; if (T.parca.startsWith('ozel-')) T.parca = ''; T.isim = T.tarih = ''; goster('uyg'); history.pushState({ a: 0 }, ''); CIZ.cekim(); say(); git(0)
}
$('geri').onclick = () => { $('vid').pause(); goster('uyg'); history.pushState({ a: 1 }, ''); git(1) }
addEventListener('beforeunload', e => { if (!$('hazir').hidden) e.preventDefault() })
CIZ.cekim(); say(); git(0, false)
if (!('VideoEncoder' in self && 'VideoDecoder' in self)) mesaj('Bu tarayıcı video hazırlayamıyor. iPhone\'da Safari, Android\'de Chrome kullan ve telefonunu güncelle.')
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
