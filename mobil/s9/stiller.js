// Her stil birbirine uyumlu bir bütün: renk, tempo, geçiş, yazı, ışık ve müzik.
const GUL = ['#ffd7dd', '#ffb3c1', '#fff1f3'], ALTIN = ['#ffcf7a', '#ffe9bf', '#ffb457']
export const STILLER = {
  sinematik: { ad: 'Sinematik', renk: 'sinematik', sahne: 3.8, gecisler: ['yumusak', 'yumusak', 'siyah'], yaziStil: 'sinema', vurgu: '#e9c98f', parca: 'new-sunrise', efekt: { gren: .16, vinyet: .55, yakin: .05, sizinti: .12, isik1: '#3f7fd0', isik2: '#e08a3c' } },
  retro: { ad: 'Retro film', renk: 'retro', sahne: 3, gecisler: ['isik', 'kesme', 'kesme'], yaziStil: 'retro', vurgu: '#ffe7b0', parca: 'vintage-hawaii', efekt: { gren: .3, vinyet: .55, sizinti: .75, cerceve: .055, titrek: 1 } },
  reels: { ad: 'Hızlı Reels', renk: 'canli', sahne: 1.5, gecisler: ['kesme', 'yakinlas', 'kesme', 'savur'], yaziStil: 'blok', vurgu: '#ffe14a', parca: 'arbitrary', efekt: { nabiz: 1, vinyet: .2 } },
  sade: { ad: 'Sade', renk: 'dogal', sahne: 3.2, gecisler: ['kesme', 'yumusak'], yaziStil: 'sade', vurgu: '#ffffff', parca: 'chill-lofi-inspired', efekt: { yakin: .03 } },
  yaz: { ad: 'Yaz', renk: 'canli', sahne: 2.4, gecisler: ['isik', 'kaydir', 'kesme'], yaziStil: 'blok', vurgu: '#ffb52e', parca: 'summers', efekt: { sizinti: .6, isik1: '#ffa53a', isik2: '#ff5f7e', vinyet: .12 } },
  dergi: { ad: 'Dergi', renk: 'sb', sahne: 3.4, gecisler: ['kesme', 'siyah'], yaziStil: 'dergi', vurgu: '#ffffff', parca: 'daisy', efekt: { gren: .26, vinyet: .4, yakin: .04 } },
  gece: { ad: 'Gece', renk: 'koyu', sahne: 2.6, gecisler: ['beyaz', 'yakinlas', 'kesme'], yaziStil: 'sinema', vurgu: '#ff7ac0', parca: 'midnight-drive', efekt: { sizinti: .5, isik1: '#ff3fa0', isik2: '#3f6bff', gren: .2, vinyet: .5 } },
  dugun: { ozel: 1, ad: 'Düğün', renk: 'sicak', sahne: 4, gecisler: ['yumusak', 'isik'], yaziStil: 'zarif', vurgu: '#f3d9a4', parca: 'ozel-dugun', yazi: 'Sonsuza dek', efekt: { bokeh: ALTIN, toz: '#ffe6b5', sizinti: .28, isik1: '#ffb066', isik2: '#ff8f7a', vinyet: .3, yakin: .05 } },
  dogum: { ozel: 1, ad: 'Doğum günü', renk: 'canli', sahne: 2.6, gecisler: ['yakinlas', 'yumusak', 'kaydir'], yaziStil: 'senlik', vurgu: '#ffd76a', parca: 'ozel-dogum', yazi: 'İyi ki doğdun', efekt: { konfeti: ['#ff5a5f', '#ffc53d', '#2ec4b6', '#4d7cff', '#fff3d6', '#ff8fb1'], toz: '#fff0c4', vinyet: .15 } },
  yilbasi: { ozel: 1, ad: 'Yılbaşı', renk: 'sinematik', sahne: 2.8, gecisler: ['yumusak', 'isik'], yaziStil: 'senlik', vurgu: '#ffd98a', parca: 'ozel-yilbasi', yazi: 'Mutlu yıllar', efekt: { kar: 1, bokeh: ALTIN, vinyet: .4 } },
  bebek: { ozel: 1, ad: 'Bebek', renk: 'havadar', sahne: 4, gecisler: ['yumusak'], yaziStil: 'zarif', vurgu: '#ffe3c2', parca: 'ozel-bebek', yazi: 'Hoş geldin bebek', efekt: { bokeh: ['#fff3dc', '#ffe0cc', '#dff1ff'], yakin: .04, sizinti: .15, isik1: '#ffd9a8', isik2: '#ffc4c4' } },
  sevgi: { ozel: 1, ad: 'Sevgi', renk: 'pembe', sahne: 3.8, gecisler: ['yumusak', 'isik'], yaziStil: 'zarif', vurgu: '#ffd0d6', parca: 'etirwer', yazi: 'Seni seviyorum', efekt: { bokeh: GUL, sizinti: .35, isik1: '#ff6f91', isik2: '#ff9a76', vinyet: .3, yakin: .05 } },
  mezun: { ozel: 1, ad: 'Mezuniyet', renk: 'dogal', sahne: 3, gecisler: ['yumusak', 'beyaz'], yaziStil: 'dergi', vurgu: '#f0c765', parca: 'across-the-stars', yazi: 'Mezun oldum', efekt: { konfeti: ['#f0c765', '#d9a93a', '#fff1c9', '#ffffff'], vinyet: .25 } },
  bayram: { ozel: 1, ad: 'Bayram', renk: 'sicak', sahne: 3, gecisler: ['yumusak', 'kaydir'], yaziStil: 'senlik', vurgu: '#ffd98a', parca: 'summer-walk', yazi: 'İyi bayramlar', efekt: { bokeh: ALTIN, toz: '#ffeec2', konfeti: ['#ffcf7a', '#e8604c', '#2f9e8f', '#fff1d0'], vinyet: .2 } }
}
export const RENKLER = { dogal: 'Doğal', canli: 'Canlı', sicak: 'Sıcak', sinematik: 'Sinematik', film: 'Film', retro: 'Retro', havadar: 'Pastel', pembe: 'Gül', koyu: 'Gece', sb: 'Siyah-beyaz' }
export const GECISLER = { yumusak: 'Yumuşak', isik: 'Işık', yakinlas: 'Yakınlaşma', savur: 'Savurma', kaydir: 'Kaydırma', beyaz: 'Flaş', siyah: 'Kararma', kesme: 'Düz kesme' }
export const boyut = (yon, k) => ({ dikey: [k, k * 16 / 9], gonderi: [k, k * 5 / 4], yatay: [k * 16 / 9, k] })[yon].map(x => Math.round(x / 2) * 2)
