// Taslaklar bu telefonun tarayıcısında durur (IndexedDB); hiçbir yere gönderilmez.
import { Hata } from './analiz.js'

let db; const soz = i => new Promise((r, j) => { i.onsuccess = () => r(i.result); i.onerror = () => j(i.error) })
const ac = () => db ??= new Promise((r, j) => { const i = indexedDB.open('meistercut', 1); i.onupgradeneeded = () => { i.result.createObjectStore('taslak', { keyPath: 'id' }); i.result.createObjectStore('dosya') }; i.onsuccess = () => r(i.result); i.onerror = () => { db = null; j(i.error) } })
async function islem(ad, yaz, f) { const t = (await ac()).transaction(ad, yaz ? 'readwrite' : 'readonly'), bit = new Promise((r, j) => { t.oncomplete = r; t.onabort = t.onerror = () => j(t.error || Error('Kayıt tamamlanamadı')) }); bit.catch(() => {}); const y = await f(t.objectStore(ad)); await bit; return y }
const dosyaYaz = (an, f) => islem('dosya', true, s => soz(s.put(new File([f], f.name || 'cekim', { type: f.type }), an)))
export const yaz = r => islem('taslak', true, s => soz(s.put({ ...r, zaman: Date.now() })))
export async function sil(id) { await islem('dosya', true, s => soz(s.delete(IDBKeyRange.bound(id + '/', id + '/\uffff')))); await islem('taslak', true, s => soz(s.delete(id))) }
/** Yarıda kalmış kayıtları temizler, bitmişleri yeniden eskiye verir */
export async function listele() {
  const l = await islem('taslak', false, s => soz(s.getAll())); for (const r of l) if (!r.tamam && Date.now() - r.zaman > 6 * 36e5) await sil(r.id)
  return l.filter(r => r.tamam).sort((a, b) => b.zaman - a.zaman)
}
const mb = x => x > 1e9 ? `${(x / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(x / 1e6))} MB`
export { mb }
/** Çekimleri kopyalar. Fotoğraf arşivinden silinseler de taslak açılır. */
export async function dosyalariYaz(id, klip, bildir) {
  const top = klip.reduce((a, k) => a + k.dosya.size, 0); try { await navigator.storage?.persist?.() } catch {}
  const e = await navigator.storage?.estimate?.().catch(() => null); if (e?.quota && e.quota - e.usage < top * 1.05) throw new Hata(`Telefonda yer yetmiyor. Taslak ${mb(top)} yer ister.`)
  await yaz({ id, tamam: false }); let n = 0
  try { for (const [i, k] of klip.entries()) { bildir(n / top); await dosyaYaz(`${id}/${i}`, k.dosya); n += k.dosya.size } }
  catch (h) { await sil(id).catch(() => {}); throw new Hata(h?.name === 'QuotaExceededError' ? `Telefonda yer yetmiyor. Taslak ${mb(top)} yer ister.` : 'Taslak kaydedilemedi. Gizli sekmedeysen normal sekmede dene.') }
  return top
}
export async function muzikYaz(id, f) { const no = 'm' + Date.now(); await dosyaYaz(`${id}/${no}`, f); return no }
const dosyaAl = async an => { const f = await islem('dosya', false, s => soz(s.get(an))); if (!f) throw new Hata('Taslağın bir çekimi telefondan silinmiş.'); return f }
/** Çekimin inceleme sonucu da saklanır, taslak beklemeden açılır */
export const klipVer = ({ dosya, oran, _lut, _r, ...k }) => k
export async function klipleriAl(r) {
  return Promise.all(r.klip.map(async (k, i) => { const m = new Image(); m.src = k.kucuk; await m.decode(); const c = document.createElement('canvas'); c.width = m.naturalWidth; c.height = m.naturalHeight; c.getContext('2d').drawImage(m, 0, 0); return { ...k, oran: c, dosya: await dosyaAl(`${r.id}/${i}`) } }))
}
export const muzikAl = r => dosyaAl(`${r.id}/${r.kendi.no}`)
