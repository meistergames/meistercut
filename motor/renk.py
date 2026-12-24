"""Renk: önce her görüntü dengelenir, sonra hepsine aynı görünüm uygulanır. Sonuç tek bir LUT'tur."""
import numpy as np, cv2

# sic=sıcaklık kon=kontrast doy=doygunluk sol=soluk siyah par=parlaklık golge/isik=renk tonu
GORUNUM = {
    "dogal":     dict(ad="Doğal", sic=.10, kon=.18, doy=.04, sol=.0, par=.02),
    "sicak":     dict(ad="Sıcak", sic=.75, kon=.22, doy=.05, sol=.15, par=.05, isik=(.022, .010, -.018)),
    "film":      dict(ad="Film", sic=.30, kon=.30, doy=-.10, sol=.75, par=.02, golge=(-.012, .004, .012), isik=(.018, .008, -.014), gren=.35),
    "sinematik": dict(ad="Sinematik", sic=.15, kon=.42, doy=-.04, sol=.25, par=-.04, golge=(-.028, .004, .026), isik=(.026, .008, -.022)),
    "havadar":   dict(ad="Aydınlık / pastel", sic=.22, kon=-.06, doy=-.12, sol=.45, par=.22, isik=(.010, .004, .002)),
    "koyu":      dict(ad="Koyu / dramatik", sic=.20, kon=.52, doy=-.16, sol=.30, par=-.14, golge=(-.010, .002, .010)),
    "sb":        dict(ad="Siyah-beyaz", sic=0, kon=.42, doy=-1, sol=.25, par=.03, sb=True),
}
LUMA = np.array([.2126, .7152, .0722], np.float32)


def dengele(k):
    """Örnek karelerden (…,3 uint8) ışık ve beyaz dengesi düzeltmesi çıkarır; ortam ışığını öldürmemek için sınırlı."""
    x = k.reshape(-1, 3)
    x = x[:: max(1, len(x) // 60000)].astype(np.float32) / 255
    l = x @ LUMA
    dyg = x.max(1) - x.min(1)
    n = x[(dyg < .22) & (l > .15) & (l < .92)]
    wb = np.ones(3, np.float32)
    if len(n) > len(x) * .03:
        o = n.mean(0)
        wb = np.clip((o.mean() / o) ** .4, .93, 1.07)
    alt, ust = np.percentile(l, [.5, 99.5])
    alt, ust = min(alt * .6, .05), 1 - min((1 - ust) * .6, .14)
    m = float(np.clip((np.median(l) - alt) / (ust - alt), .03, .95))
    g = float(np.clip((np.log(.45) / np.log(m)) ** .5, .74, 1.22))
    return dict(wb=wb.tolist(), alt=float(alt), ust=float(ust), g=g)


def _duzelt(x, d):
    x = (x * np.array(d["wb"], np.float32) - d["alt"]) / (d["ust"] - d["alt"])
    # Parlak alanları (gelinlik) sertçe kesmek yerine yumuşat
    x = np.where(x > .9, .9 + .1 * np.tanh((x - .9) / .1), x)
    return np.clip(x, 0, 1) ** d["g"]


def _gorunum(x, r, hedef=None, havuz=None):
    if hedef:
        x = _ornege_uydur(x, hedef, havuz)
        g = dict(sic=0, kon=0, doy=0, sol=0, par=0)
    else:
        g = GORUNUM[r["gorunum"]]
    k = 1.0 if hedef else r["guc"]
    sic, kon = g["sic"] * k + r["sicaklik"], g["kon"] * k + r["kontrast"]
    doy, par = (-1 if g.get("sb") else g["doy"] * k) + r["doygunluk"] * (not g.get("sb")), g["par"] * k + r["parlaklik"]
    x = np.clip(x, 0, 1) ** (2 ** (-par * 1.1))
    l0 = (x @ LUMA)[:, None]
    x = x * np.array([1 + .075 * sic, 1 + .012 * sic, 1 - .085 * sic], np.float32)
    x *= l0 / np.maximum((x @ LUMA)[:, None], 1e-4)
    x = np.clip(x, 0, 1)
    kon = float(np.clip(kon, -.8, 1))
    x = x + kon * 1.6 * x * (1 - x) * (x - .5 + .04)
    l = (x @ LUMA)[:, None]
    d = x.max(1, keepdims=True) - x.min(1, keepdims=True)
    art = 1 + doy * (np.where(doy > 0, 1 - .7 * d, 1))   # canlılık artışı ten rengini boğmasın
    x = l + (x - l) * art
    if g.get("golge"):
        x = x + np.array(g["golge"], np.float32) * k * (1 - l) ** 2 * np.minimum(l * 5, 1)
    if g.get("isik"):
        x = x + np.array(g["isik"], np.float32) * k * l * np.minimum((1 - l) * 4, 1)
    s = g["sol"] * k * .075
    return np.clip(s + x * (1 - s - .012 * g["sol"] * k), 0, 1)


def _lab(x):
    return cv2.cvtColor(x.reshape(-1, 1, 3).astype(np.float32), cv2.COLOR_RGB2LAB).reshape(-1, 3)


def istatistik(x):
    """Renk parmak izi: L dağılımı, a/b ortalama ve yayılımı. x: (n,3) 0-1"""
    lab = _lab(np.ascontiguousarray(x))
    return dict(q=np.percentile(lab[:, 0], np.linspace(2, 98, 9)).tolist(),
                ab=lab[:, 1:].mean(0).tolist(), yay=(lab[:, 1:].std(0) + 1e-3).tolist(),
                kroma=float(np.hypot(lab[:, 1], lab[:, 2]).mean()))


def _ornege_uydur(x, h, p, guc=.75):
    lab = _lab(np.clip(x, 0, 1).astype(np.float32))
    pq, hq = np.array(p["q"]), np.array(h["q"])
    pq = np.maximum.accumulate(pq + np.arange(9) * 1e-3)
    fark = np.clip((hq - pq) * guc, -16, 16)
    xs, ys = [0.0], [0.0]
    for a, b in zip(pq, pq + fark):
        a, b = float(np.clip(a, .5, 99.5)), float(np.clip(b, 0, 100))
        if a - xs[-1] < 1.5:
            continue
        e = np.clip((b - ys[-1]) / (a - xs[-1]), .45, 1.9)   # bantlaşma olmasın
        xs.append(a); ys.append(ys[-1] + e * (a - xs[-2]))
    ust = min(100.0, max(ys[-1] + .45 * (100 - xs[-1]), 97.0))
    xs.append(100.0); ys.append(max(ust, ys[-1]))
    L = np.interp(lab[:, 0], xs, ys)
    c = np.float32(np.convolve(np.interp(np.linspace(0, 100, 101), xs, ys), np.ones(9) / 9, "valid"))
    L = np.where((lab[:, 0] > 4) & (lab[:, 0] < 96), np.interp(lab[:, 0], np.arange(4, 97), c), L)
    if h["kroma"] < 3.0:
        ab = np.zeros_like(lab[:, 1:])
    else:
        olc = np.clip(np.array(h["yay"]) / np.array(p["yay"]), .65, 1.35) ** guc
        kay = np.clip((np.array(h["ab"]) - np.array(p["ab"])) * guc, -9, 9)
        agirlik = np.clip(np.minimum(lab[:, :1], 100 - lab[:, :1]) / 25, 0, 1)   # saf siyah/beyaz boyanmasın
        ab = lab[:, 1:] * olc + kay * agirlik
    out = np.column_stack([L, ab]).astype(np.float32).reshape(-1, 1, 3)
    return np.clip(cv2.cvtColor(out, cv2.COLOR_LAB2RGB).reshape(-1, 3), 0, 1)


def havuz_istatistigi(ornekler):
    """Klasörün tamamının (dengelenmiş) renk ortalaması; örnek görünüm herkese aynı uygulanır."""
    p = []
    for k, d in ornekler:
        x = k.reshape(-1, 3)
        p.append(_duzelt(x[:: max(1, len(x) // 4000)].astype(np.float32) / 255, d))
    return istatistik(np.concatenate(p))


def cube_yaz(yol, d, r, havuz=None, n=33):
    e = np.linspace(0, 1, n, dtype=np.float32)
    b, g, rr = np.meshgrid(e, e, e, indexing="ij")
    x = np.stack([rr.ravel(), g.ravel(), b.ravel()], 1)
    y = _gorunum(_duzelt(x, d), r, r.get("ornek_renk"), havuz)
    with open(yol, "w") as f:
        f.write(f"LUT_3D_SIZE {n}\n")
        np.savetxt(f, y, fmt="%.5f")


def gren_miktari(r):
    g = 0 if r.get("ornek_renk") else GORUNUM[r["gorunum"]].get("gren", 0) * r["guc"]
    return max(g, r["gren"])
