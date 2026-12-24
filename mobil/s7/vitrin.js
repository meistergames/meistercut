// Giriş ekranındaki canlı vitrin: motorun kendisi, çizilmiş manzaralarla.
import { dengele } from './renk.js'
const W = 540, H = 960
function resim(ciz) { const c = document.createElement('canvas'); c.width = W; c.height = H; ciz(c.getContext('2d')); return c }
const gr = (x, l) => { const g = x.createLinearGradient(0, 0, 0, H); l.forEach(([a, r]) => g.addColorStop(a, r)); x.fillStyle = g; x.fillRect(0, 0, W, H) }
const isik = (x, a, b, r, renk) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, renk); g.addColorStop(1, renk.slice(0, 7) + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H) }
const tepe = (x, y, k, renk, t) => { x.fillStyle = renk; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 6) x.lineTo(i, y - k * (Math.sin(i * .011 + t) + .5 * Math.sin(i * .027 + t * 2) + .22 * Math.sin(i * .06 + t * 3))); x.lineTo(W, H); x.fill() }
const SAHNE = [
  x => { gr(x, [[0, '#2b3a67'], [.35, '#b5677a'], [.58, '#ffb27a'], [1, '#ffd9a0']]); isik(x, 330, 540, 330, '#fff1c8cc'); x.fillStyle = '#fff4d6'; x.beginPath(); x.arc(330, 540, 46, 0, 7); x.fill();['#c9808a', '#8d5a78', '#53406a', '#2a2547'].forEach((r, i) => tepe(x, 600 + i * 78, 34 + i * 10, r, i * 1.9 + .4)) },
  x => { gr(x, [[0, '#0b1026'], [.6, '#1d1f45'], [1, '#3a2346']]); for (let i = 0; i < 70; i++) { const a = (i * 97.3) % W, b = 330 + (i * 53.7) % 560, r = 9 + (i * 31) % 36; x.globalAlpha = .16 + (i % 5) * .09; x.fillStyle = ['#ffb45e', '#ff6f91', '#ffe3a8', '#6fa8ff'][i % 4]; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() } x.globalAlpha = 1 },
  x => { gr(x, [[0, '#2f7fa3'], [.4, '#9fd0cf'], [.6, '#ffe2b8'], [1, '#f2b47c']]); isik(x, 140, 470, 380, '#fff6dddd');['#eebd8d', '#dc9563', '#b9683f', '#7d3f2b'].forEach((r, i) => { x.save(); x.filter = `blur(${[3, 1, 0, 5][i]}px)`; tepe(x, 610 + i * 88, 46 + i * 16, r, i * 2.3 + 1.2); x.restore() }) },
  x => { gr(x, [[0, '#13233f'], [.55, '#33587f'], [1, '#a9c4dc']]); isik(x, 400, 210, 260, '#dcecff88');['#27415f', '#1c3049'].forEach((r, i) => { x.fillStyle = r; for (let j = 0; j < 13; j++) { const a = j * 47 - 20 + i * 22, b = 700 + i * 95, h = 170 + (j * 71) % 120; for (let q = 0; q < 4; q++) { x.beginPath(); x.moveTo(a, b - h + q * h * .2); x.lineTo(a - 20 - q * 11, b - h + (q + 1.6) * h * .26); x.lineTo(a + 20 + q * 11, b - h + (q + 1.6) * h * .26); x.fill() } x.fillRect(a - 4, b - 20, 8, 60) } }); tepe(x, 760, 16, '#dbe7f2', 1); tepe(x, 845, 14, '#f4f8fc', 3) }]
export async function vitrinKlip() {
  return Promise.all(SAHNE.map(async (f, i) => { const c = resim(f), k = document.createElement('canvas'); k.width = 90; k.height = 160; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 90, 160)
    return { tur: 'foto', ad: 'vitrin' + i, w: W, h: H, sure: Infinity, duz: dengele([x.getImageData(0, 0, 90, 160).data]), oran: c, dosya: await new Promise(r => c.toBlob(r, 'image/jpeg', .92)) } }))
}
export const VITRIN = [['dugun', [0, 1], 'Elif & Murat', '12 Eylül 2026'], ['reels', [2, 0], 'Yaz tatili 2026', 'Bodrum'], ['yilbasi', [3, 1], 'Mutlu yıllar', '2027'], ['dergi', [0, 2], 'Uzun bir hafta sonu', 'Kapadokya']]
