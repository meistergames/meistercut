"""Müzikte vuruşları bulur, kesmeler vuruşa denk getirilir."""
import numpy as np
from .ortam import pcm, Hata


def vuruslar(yol):
    hz, hop, n = 22050, 512, 1024
    y = pcm(yol, hz, 1)[:, 0]
    if len(y) < hz * 3:
        return []
    kare = np.lib.stride_tricks.sliding_window_view(y, n)[::hop]
    w = np.hanning(n).astype(np.float32)
    S = np.concatenate([np.log1p(50 * np.abs(np.fft.rfft(kare[i:i + 4000] * w, axis=1))) for i in range(0, len(kare), 4000)])
    o = np.maximum(np.diff(S, axis=0), 0).mean(1)
    o = np.maximum(o - np.convolve(o, np.ones(43) / 43, "same"), 0)
    if o.std() < 1e-5:
        return []
    o /= o.std()
    fr = hz / hop
    gec = np.arange(int(fr * 60 / 180), int(fr * 60 / 55))
    ac = np.array([np.dot(o[g:], o[:-g]) / (len(o) - g) for g in gec])
    ac *= np.exp(-.5 * (np.log2(60 * fr / gec / 105) / .9) ** 2)
    T = gec[int(np.argmax(ac))]
    # Dinamik programlama ile vuruş zinciri
    C, geri = o.copy(), np.full(len(o), -1)
    pr = np.arange(-int(2 * T), -max(1, T // 2) + 1)
    ceza = -100 * np.log(-pr / T) ** 2
    for i in range(int(2 * T), len(o)):
        a = C[i + pr] + ceza
        j = int(np.argmax(a))
        if a[j] > 0:
            C[i] += a[j]; geri[i] = i + pr[j]
    i = int(len(C) - T + np.argmax(C[-T:]))
    v = []
    while i >= 0:
        v.append(i); i = geri[i]
    return [round((k + 1) * hop / hz + n / 2 / hz, 3) for k in v[::-1]]


_hafiza = {}


def coz(yol):
    """Parçanın süresi, vuruşları ve en güçlü yükselişi (nakaratın patladığı yer)."""
    a = str(yol)
    if a not in _hafiza:
        y = pcm(yol, 8000, 1)[:, 0]
        sn = len(y) // 8000
        if sn < 5:
            raise Hata("Müzik okunamadı ya da çok kısa.")
        g = np.log(np.sqrt((y[: sn * 8000].reshape(sn, 8000) ** 2).mean(1)) + 1e-4)
        g = np.convolve(np.pad(g, 2, "edge"), np.ones(5) / 5, "valid")
        # Öncesindeki 12 saniyeye göre en çok yükselen ve yüksek kalan yer
        p = [g[i:i + 15].mean() - g[max(0, i - 12):i].mean() + .5 * (g[i:i + 15].mean() - g.mean()) if 8 <= i < sn - 12 else -9 for i in range(sn)]
        _hafiza[a] = dict(yol=a, sure=len(y) / 8000, vurus=vuruslar(yol), tepe=int(np.argmax(p)) if max(p) > -9 else 0)
    return _hafiza[a]


def dizi(parcalar, sure, kaydir=0.0, gec=2.0):
    """Parçaları film boyunca uç uca dizer. (yol, parça içi başlangıç, filmdeki yer) listesi ve filmdeki vuruşlar"""
    l, v, p, i = [], [], 0.0, 0
    while parcalar and p < sure and i < 60:
        m = parcalar[i % len(parcalar)]
        o = kaydir if i == 0 else 0.0
        l.append((m["yol"], o, p))
        kal = max(m["sure"] - o, 3)
        v += [p + x - o for x in m["vurus"] if x >= o and (p == 0 or x - o > gec) and x - o < kal - .3]
        p += max(kal - gec, 1); i += 1
    return l, sorted(x for x in v if x < sure)
