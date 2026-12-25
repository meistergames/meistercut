"""Stil: fotoğrafçının bir kez belirlediği ayarlar. Her düğüne aynısı uygulanır."""
import numpy as np, cv2
from . import renk
from .ortam import bilgi, kareler, FOTO, Hata
from pathlib import Path

VARSAYILAN = dict(
    gorunum="dogal", guc=1.0, sicaklik=0.0, parlaklik=0.0, kontrast=0.0, doygunluk=0.0, gren=0.0, vinyet=False, keskin=False,
    sahne=3.6, gecis="isikli", agir=True, sabitle=False, film_sn=240, klip_sn=60, hikaye_sn=15,
    ortam=True, yazi=True, yazi_stil="el", acilis="", kapanis="", logo="", ornek_renk=None, ornek_ad="",
    cikti=dict(film=True, klip=True, hikaye=True, foto=True, tek=False))
GECIS = ("zarif", "ritmik", "isikli")
YAZI = ("el", "klasik", "modern", "italik")


def _coz(yol):
    from .foto import oku
    k = cv2.resize(oku(yol)[0], (320, 240), interpolation=cv2.INTER_AREA)
    return k[None] if k.dtype == np.uint8 else (k[None] >> 8).astype(np.uint8)


def ornekten(yol):
    """Örnek video ya da fotoğraftan renk, tempo, süre ve geçiş tarzını çıkarır."""
    r, anla = {**VARSAYILAN, "cikti": dict(VARSAYILAN["cikti"])}, []
    r["ornek_ad"] = Path(yol).name
    if Path(yol).suffix.lower() in FOTO:
        k = _coz(yol)
    else:
        b = bilgi(yol)
        if not b["video"]:
            raise Hata("Örnek dosya okunamadı.")
        sure = min(b["sure"], 600)
        k = kareler(b, 12, 160, 0, sure)
        g = k.astype(np.int16).mean(3)
        d = np.abs(np.diff(g, axis=0)).mean((1, 2))
        h = np.stack([np.histogram(x, 32, (0, 255))[0] for x in g]) / g[0].size
        dh = np.abs(np.diff(h, axis=0)).sum(1)
        yer = np.array([np.median(d[max(0, i - 8):i + 9]) for i in range(len(d))])
        aday = np.where((d > 9) & (d > yer * 3 + 3) & (dh > .25))[0]
        kes = [int(i) for j, i in enumerate(aday) if j == 0 or i - aday[j - 1] > 3]
        if len(kes) >= 2:
            ort = float(np.median(np.diff([0, *kes, len(g)]) / 12))
            r["sahne"] = round(float(np.clip(ort, 1.0, 8)), 1); r["gecis"] = "ritmik"
            anla.append(f"{len(kes)} kesme bulundu, sahneler yaklaşık {r['sahne']:g} saniye")
        else:
            anla.append("belirgin kesme bulunamadı; tempo değiştirilmedi")
        s = int(round(b["sure"]))
        if b["h"] > b["w"]:
            r["klip_sn"] = int(np.clip(s, 15, 90)); anla.append(f"Instagram klibi {r['klip_sn']} saniye")
        else:
            r["film_sn"] = int(np.clip(s, 60, 900)); anla.append(f"film süresi {r['film_sn']} saniye")
        # Yazı/karartma kareleri rengi bozmasın
        k = k[:: max(1, len(k) // 150)]
        parlak = k.mean((1, 2, 3))
        k = k[(parlak > 18) & (parlak < 238)] if ((parlak > 18) & (parlak < 238)).any() else k
    x = k.reshape(-1, 3)
    r["ornek_renk"] = renk.istatistik(x[:: max(1, len(x) // 80000)].astype(np.float32) / 255)
    anla.insert(0, "renkler örnekten alındı" + (" (siyah-beyaz)" if r["ornek_renk"]["kroma"] < 3 else ""))
    return r, anla
