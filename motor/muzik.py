"""Müzikte vuruşları bulur, kesmeler vuruşa denk getirilir."""
import numpy as np
from .ortam import pcm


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
