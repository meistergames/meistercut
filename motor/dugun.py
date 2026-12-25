"""Düğün: çekimleri inceler, bölümlere ayırır, konuşmaları bulur ve müziğe oturan bir hikâye planlar."""
import hashlib, json, os, re
from pathlib import Path
import numpy as np, cv2
from . import foto, renk, muzik as ritim
from .ortam import bilgi, kareler, pcm, Hata

SURUM = 3
# ad, klasör adında aranan kelimeler (Türkçe/Almanca/İngilizce), sahne uzunluğu çarpanı, filmdeki ağırlık, yumuşak geçiş
BOLUM = [
    ("Hazırlık", r"hazirl|kuafor|makyaj|vorbereit|getting|prep|detay|detail", 1.0, 1.0, True),
    ("Gelin alma", r"gelin ?al|kapi|konvoy|abholung|kina|henna", .85, .8, False),
    ("İlk bakış", r"ilk ?bak|first ?look", 1.15, .8, True),
    ("Nikâh", r"nikah|toren|trauung|standesamt|kirche|kilise|ceremon|imza|yuzuk", 1.1, 1.5, True),
    ("Çift çekimi", r"\bcift|dis ?cekim|shooting|paar|portre|couple|park", 1.15, 1.2, True),
    ("İlk dans", r"ilk ?dans|hochzeitstanz|first ?dance|eroffnung|giris|einzug", 1.1, 1.2, True),
    ("Eğlence", r"eglence|\bdans|halay|taki|pasta|parti|party|feier|salon|torte", .62, 1.1, False),
]
OZEL = {b[0]: b for b in BOLUM}


def ozellik(ad):
    return OZEL.get(ad) or next((b for b in BOLUM if re.search(b[1], sade(ad))), (ad, "", 1.0, 1.0, True))


def sade(t):
    return t.replace("İ", "i").replace("I", "ı").lower().translate(str.maketrans("ığüşöçâîäß", "igusocaias"))


# ---------- İnceleme ----------
def _konusma(b):
    """Saniye başına 'burada biri konuşuyor' puanı (0-1). Kesin değildir, fotoğrafçıya öneri olur."""
    if not b["ses"]:
        return np.zeros(0, np.float32)
    son, w = [], np.hanning(512).astype(np.float32)
    fr = np.fft.rfftfreq(512, 1 / 16000); bant = (fr > 250) & (fr < 3500); alt = (fr > 40) & (fr < 200)
    for p in range(0, int(b["sure"]) + 1, 600):
        y = pcm(b["yol"], 16000, 1, p, min(600, b["sure"] - p) or 1)[:, 0]
        if len(y) < 16000:
            break
        S = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(y, 512)[::256] * w, axis=1)) ** 2
        ses, bas, hep = S[:, bant].sum(1), S[:, alt].sum(1), S.sum(1) + 1e-9
        db = 10 * np.log10(ses / 512 + 1e-9)
        for i in range(0, len(S) - 31, 62):
            d = db[i:i + 62]
            oynak = np.percentile(d, 90) - np.percentile(d, 15)   # hecelerin arası boşluk
            son.append(np.clip((ses[i:i + 62].sum() / hep[i:i + 62].sum() - .5) / .3, 0, 1) * np.clip((oynak - 8) / 10, 0, 1)
                       * np.clip((d.max() + 48) / 12, 0, 1) * np.clip(1.4 - bas[i:i + 62].sum() / (ses[i:i + 62].sum() + 1e-9), 0, 1))
    return np.array(son, np.float32)


def incele(yol, onbellek=None):
    """Videonun küçük halini izler: netlik, titreme, ışık, yüz, benzerlik ve konuşma. Sonuç saklanır."""
    st = os.stat(yol)
    an = hashlib.sha1(f"{SURUM}|{yol}|{st.st_size}|{st.st_mtime}".encode()).hexdigest()[:20]
    f = Path(onbellek) / f"{an}.npz" if onbellek else None
    if f and f.exists():
        try:
            with np.load(f, allow_pickle=False) as z:
                b = json.loads(str(z["bilgi"])); b.update({k: z[k] for k in ("puan", "iz", "ornek", "kon")})
            return b
        except Exception:
            f.unlink(missing_ok=True)
    b = bilgi(yol)
    if not b["video"] or b["sure"] < .6:
        raise Hata("çok kısa ya da okunamıyor")
    uzun = b["sure"] > 150
    fps = (.5 if b["sure"] > 1200 else 1) if uzun else 4
    k = kareler(b, fps, 320, yalniz_anahtar=uzun)
    if not len(k):
        k = kareler(b, fps, 320)
    if not len(k):
        raise Hata("görüntü okunamadı")
    g = [cv2.cvtColor(x, cv2.COLOR_RGB2GRAY) for x in k]
    net = np.array([cv2.Laplacian(x, cv2.CV_32F).var() for x in g])
    ort = np.array([x.mean() for x in g])
    har = np.array([0.0] + [float(cv2.absdiff(g[i], g[i - 1]).mean()) for i in range(1, len(g))])
    kay = [(0.0, 0.0)] + [cv2.phaseCorrelate(np.float32(g[i - 1]), np.float32(g[i]))[0] for i in range(1, len(g))]
    kay = np.clip(np.array(kay), -40, 40)
    titre = np.r_[0, np.hypot(*np.diff(kay, axis=0).T)] if len(kay) > 1 else np.zeros(1)
    yuz = [foto.yuzler(x) if i % (1 if uzun else 2) == 0 else None for i, x in enumerate(k)]
    for i in range(len(yuz)):
        if yuz[i] is None:
            yuz[i] = yuz[i - 1]
    yv = np.array([min(1, len(y)) + min(.6, sum(q[2] for q in y[:4]) * 2) for y in yuz])
    puan = .8 * net / (np.percentile(net, 90) + 1e-3) + .35 * np.log1p(net) / 6 + .8 * yv + .25 * np.minimum(har, 8) / 8 - (0 if uzun else .5) * np.minimum(titre, 12) / 12
    puan -= 1.5 * ((ort < 14) | (ort > 243))
    m = max(1, int(fps * .5))   # ilk ve son yarım saniyede kamera genelde oynar
    if len(puan) > 6 * m:
        puan[:m] -= .5; puan[-m:] -= .5
    b.update(puan=puan.astype(np.float32), pfps=fps, yuz=[[[round(v, 4) for v in q] for q in y] for y in yuz], ornek=k[:: max(1, len(k) // 6)][:8].copy(),
             iz=np.stack([cv2.resize(x, (12, 8), interpolation=cv2.INTER_AREA) for x in k]), duz=renk.dengele(k[:: max(1, len(k) // 12)]), kon=_konusma(b), an=an, tur="video")
    if f:
        d = {x: b[x] for x in ("puan", "iz", "ornek", "kon")}
        np.savez_compressed(f, bilgi=json.dumps({x: v for x, v in b.items() if x not in d}), **d)
        en = int(np.argmax(np.convolve(b["puan"], np.ones(3) / 3, "same")))
        cv2.imwrite(str(f.with_suffix(".jpg")), cv2.cvtColor(k[en], cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 84])
    return b


def konusma_ani(b, sn=8.0):
    """En belirgin konuşma: (başlangıç, puan). Cümle ortasından başlamasın diye en sessiz yere çekilir."""
    k = b["kon"]
    n = int(min(sn, max(1, len(k))))
    if len(k) < 2:
        return 0.0, 0.0
    c = np.convolve(k, np.ones(n) / n, "valid"); i = int(np.argmax(c))
    if i > 0:
        i = i - 1 + int(np.argmin(k[i - 1:i + 1]))
    return float(min(i, max(0, b["sure"] - sn))), float(c.max())


def bolumle(klipler, kok):
    """İlk öneri: klasör adları anlaşılıyorsa onlara, değilse çekim saatindeki büyük aralara göre."""
    kok = Path(kok); ust = {}
    for k in klipler:
        p = Path(k["yol"]).relative_to(kok).parts[:-1]
        ust[k["yol"]] = p
    bul = lambda p: next((b[0] for a in reversed(p) for b in (BOLUM[5], *BOLUM) if re.search(b[1], sade(a))), None)
    ad = {y: bul(p) for y, p in ust.items()}
    sirali = sorted(klipler, key=lambda k: (k["zaman"], k["yol"]))
    if sum(v is not None for v in ad.values()) >= len(ad) * .5:
        s = {b[0]: [] for b in BOLUM}
        for k in sirali:
            s.setdefault(ad[k["yol"]] or (ust[k["yol"]][0] if ust[k["yol"]] else "Diğer"), []).append(k["yol"])
        return [dict(ad=a, klip=l) for a, l in s.items()], "klasor"
    from datetime import datetime
    t = [datetime.fromisoformat(k["zaman"]).timestamp() for k in sirali]
    ara = sorted(((t[i] - t[i - 1], i) for i in range(1, len(t))), reverse=True)
    kes = sorted(i for a, i in ara[:5] if a > 600)
    grup = [[k["yol"] for k in sirali[a:b]] for a, b in zip([0, *kes], [*kes, len(sirali)])]
    # Grup sayısına göre en olası bölümler; fotoğrafçı ekranda düzeltir
    yer = {1: [4], 2: [3, 6], 3: [0, 3, 6], 4: [0, 3, 4, 6], 5: [0, 3, 4, 5, 6], 6: [0, 1, 3, 4, 5, 6]}[len(grup)]
    return [dict(ad=b[0], klip=grup[yer.index(i)] if i in yer else []) for i, b in enumerate(BOLUM)], "saat" if kes else "tek"


# ---------- Renk uyumu ----------
def renkleri_esle(gruplar):
    """Aynı bölümdeki farklı kameralar birbirine yaklaşsın: ışık ve beyaz dengesi bölümün ortancasına çekilir."""
    for l in gruplar:
        if len(l) < 2:
            continue
        o = []
        for k in l:
            x = k["ornek"].reshape(-1, 3)
            x = renk._duzelt(x[:: max(1, len(x) // 6000)].astype(np.float32) / 255, k["duz"])
            y = x @ renk.LUMA; orta = x[(y > .12) & (y < .92)]
            o.append(np.r_[np.median(y), (orta.mean(0) / max(orta.mean(), 1e-3)) if len(orta) > 50 else np.ones(3)])
        o = np.array(o); h = np.median(o, 0)
        for k, a in zip(l, o):
            d = dict(k["duz"])
            wb = np.clip((h[1:] / a[1:]) ** .45, .94, 1.06)
            d["wb"] = (np.array(d["wb"]) * wb).tolist()
            m, t = np.clip([a[0], h[0]], .08, .9)
            d["g"] = float(np.clip(d["g"] * (np.log(t) / np.log(m)) ** .5, .68, 1.32))
            k["duz_e"] = d


# ---------- Hikâye ----------
def _pencereler(b, W, azami):
    f, n = b["pfps"], len(b["puan"])
    w = max(1, min(n, round(W * f)))
    c = np.convolve(b["puan"], np.ones(w) / w, "valid"); son = []
    while len(son) < azami and len(c) and c.max() > -1e8:
        i = int(np.argmax(c)); son.append((float(c[i]), i / f))
        c[max(0, i - w):i + w] = -1e9
    return son


def _izi(k, bas, sn):
    if k["tur"] == "foto":
        return k["iz"]
    return k["iz"][min(len(k["iz"]) - 1, int((bas + sn / 2) * k["pfps"]))]


def _benzer(a, b):
    a, b = a.astype(np.float32).reshape(-1, 3), b.astype(np.float32).reshape(-1, 3)
    return float(np.clip(1 - np.abs(a - b).mean() / 38, 0, 1))


def _yakinlik(k, bas, sn):
    """En büyük yüzün genişliği: 0 = genel plan, .2 üstü = yakın plan"""
    l = k["yuz"] if k["tur"] == "foto" else [q for y in k["yuz"][int(bas * k["pfps"]):int((bas + sn) * k["pfps"]) + 1] for q in y]
    return max((q[2] for q in l), default=0.0)


def _sec(l, n, W, secili):
    """Bölümden n an seçer: güçlü, birbirine benzemeyen, mümkün olduğunca farklı çekimlerden."""
    aday = []
    for k, a in l:
        if a.get("an") is not None:
            aday.append([9.0, float(a["an"]), k])
        elif k["tur"] == "foto":
            aday.append([.9 + (4 if a.get("d") == 1 else 0), 0.0, k])
        else:
            for i, (p, s) in enumerate(_pencereler(k, W, max(1, min(8, int(k["sure"] / W))))):
                aday.append([p - .12 * i + (4 if a.get("d") == 1 and i == 0 else 0), s, k])
    son = []
    while aday and len(son) < n:
        def deger(x):
            ayni = [s for s in secili + son if s[2] is x[2]]
            if any(abs(s[1] - x[1]) < W * .9 for s in ayni):
                return -1e9
            z = _izi(x[2], x[1], W)
            return x[0] - .8 * max((_benzer(z, _izi(s[2], s[1], W)) for s in son[-6:] + secili[-2:]), default=0) - .45 * len(ayni)
        d = [deger(x) for x in aday]; i = int(np.argmax(d))
        if d[i] < -1e8:
            break
        son.append(aday.pop(i))
    return son


GEC = {   # (bölüm içi, bölüm arası): tür ve süre
    "zarif": (("fade", .5), ("fadeblack", 1.0)), "ritmik": (("", 0), ("fade", .7)), "isikli": (("", 0), ("isik", .8))}


def planla(bolumler, ayar, r, tur, fps, muzikler, baslik):
    """bolumler: [(ad, [klip])]. Dönen: sahneler, müzik dizisi, notlar"""
    hedef = {"film": r["film_sn"], "klip": r["klip_sn"], "hikaye": r["hikaye_sn"]}[tur]
    taban = float(np.clip(r["sahne"] * {"film": 1, "klip": .62, "hikaye": .45}[tur], .9, 8))
    notlar = []
    bl = [(ad, [(k, ayar.get(k["yol"], {})) for k in l if ayar.get(k["yol"], {}).get("d") != -1]) for ad, l in bolumler]
    bl = [(ad, l, ozellik(ad)) for ad, l in bl if l]
    if not bl:
        raise Hata("Filmde kullanılacak çekim kalmadı.")
    parca = [ritim.coz(m) for m in muzikler]
    # Konuşmalar: hikâyede yok, kısa klipte en fazla iki tane
    soz = {}
    if tur != "hikaye":
        for ad, l, _ in bl:
            for k, a in l:
                if a.get("ses") and k["tur"] == "video" and k["ses"]:
                    sn = min(float(a.get("sn") or 8), k["sure"] - .1, 30 if tur == "film" else 6)
                    soz[k["yol"]] = (a["an"] if a.get("an") is not None else konusma_ani(k, sn)[0], sn, 4 if a.get("d") == 1 else 0)
        if tur == "klip":
            soz = dict(sorted(soz.items(), key=lambda x: -x[1][2])[:2])
    # Açılış ve kapanış: çiftin en güzel genel ve yakın planı
    secili = []
    def ozelan(adlar, yakin, W):
        for a in adlar:
            l = [(k, y) for ad, z, _ in bl if ad == a for k, y in z if k["yol"] not in soz and k["tur"] == "video" and k["sure"] > W]
            e = [(p + (.9 if (_yakinlik(k, s, W) > .1) == yakin else 0) + (1 if y.get("d") == 1 else 0), s, k) for k, y in l for p, s in _pencereler(k, W, 3)]
            e = [x for x in e if not any(x[2] is s[2] and abs(x[1] - s[1]) < W for s in secili)]
            if e:
                secili.append(list(max(e, key=lambda x: x[0]))); return secili[-1]
    hep = [ad for ad, _, _ in bl]; say = sum(len(l) for _, l, _ in bl)
    ac = ozelan(["Çift çekimi", "İlk bakış", *hep], False, 4) if baslik and tur != "hikaye" and say > 5 else None
    kap = ozelan(["Çift çekimi", "İlk dans", *reversed(hep)], True, 4) if say > 7 else None
    kalan = max(hedef * .35, hedef - sum(s[1] for s in soz.values()) - (4.5 if ac else 0) - (3.5 if kap else 0))
    # Bölümlere süre dağıt; kısa işte bütün bölümlere yer yoksa hafif olanlar düşer
    pay = {ad: o[3] * min(len(l), 40) ** .35 for ad, l, o in bl}
    sig = max(1, int(kalan / taban / (1 if tur == "hikaye" else 1.6)))
    kul = set(sorted(pay, key=lambda a: -pay[a])[:sig])
    top = sum(pay[a] for a in kul)
    ham = []
    for ad, l, o in bl:
        S = taban * o[2]
        bos = [(k, a) for k, a in l if k["yol"] not in soz]
        n = max(1, round(kalan * pay[ad] / top / S)) if ad in kul and bos else 0
        zor = sum(a.get("d") == 1 or a.get("an") is not None for _, a in bos) if tur == "film" else 0
        s = _sec(bos, max(n, zor), S * 1.4 + .6, secili) if bos and (n or zor) else []
        sira = {k["yol"]: i for i, (k, _) in enumerate(l)}
        s = [dict(k=k, bas=b, S=S, puan=p) for p, b, k in s] + [dict(k=k, bas=soz[k["yol"]][0], S=soz[k["yol"]][1], puan=9, soz=True) for k, _ in l if k["yol"] in soz]
        s.sort(key=lambda x: (sira[x["k"]["yol"]], x["bas"]))
        # Bölüm genel planla açılsın
        for i in range(1, min(3, len(s))):
            if not s[0].get("soz") and not s[i].get("soz") and _yakinlik(s[0]["k"], s[0]["bas"], S) > .12 and _yakinlik(s[i]["k"], s[i]["bas"], S) < .07:
                s.insert(0, s.pop(i)); break
        for x in s:
            x.update(bolum=ad, yum=o[4])
        ham += s
    if ac:
        ham.insert(0, dict(k=ac[2], bas=ac[1], S=4.5 if tur == "film" else 3.6, puan=9, bolum="Açılış", yum=True))
    if kap:
        ham.append(dict(k=kap[2], bas=kap[1], S=4.0 if tur == "film" else 3.0, puan=9, bolum="Kapanış", yum=True))
    if len(ham) == 1:
        ham[0]["S"] = max(ham[0]["S"], min(hedef, ham[0]["k"]["sure"]) if ham[0]["k"]["tur"] == "video" else 5)
    ic, dis = GEC[r["gecis"]]
    if tur != "film" and dis[0] == "fadeblack":   # kısa videoda karartma akışı böler
        dis = ("fade", .5)
    olc = [1.0]

    def kur(v):
        plan, t = [], 0.0; v = np.array(v) if len(v) else None
        for i, h in enumerate(ham):
            k, son = h["k"], i == len(ham) - 1
            yeni = not son and ham[i + 1]["bolum"] != h["bolum"]
            ad, sn = dis if yeni else ic if h["yum"] and not (tur == "hikaye") else ("", 0)
            if not son and (h.get("soz") or ham[i + 1].get("soz")) and not yeni and not sn:
                ad, sn = "fade", .4
            hiz = 1.0
            if r["agir"] and k["tur"] == "video" and not h.get("soz") and h["yum"] and k["fps"] >= fps * 1.6:
                hiz = max(.5, fps / k["fps"])
            T = 0 if son else round(min(sn, h["S"] / 3, ham[i + 1]["S"] / 3) * fps)
            dolu = 1e9 if k["tur"] == "foto" else k["sure"] / hiz - .1
            S = h["S"] * (1 if h.get("soz") else olc[0])
            bit = t + min(S, max(.5, dolu - T / fps))
            if v is not None and not son:
                u = v[(v > t + max(.7, S * .6, 2 * T / fps)) & (v < t + min(dolu - T / fps, S * 1.5 + .4))]
                if len(u):
                    bit = float(u[np.argmin(np.abs(u - bit))])
            onc = plan[-1]["T"] if plan else 0
            N = max(round(bit * fps) - round(t * fps), 6, onc + 4) + T
            bas = h["bas"]
            if k["tur"] == "video":
                bas = float(np.clip(bas, 0, max(0, k["sure"] - N / fps * hiz - .05)))
            plan.append(dict(k=k, bas=bas, N=N, hiz=hiz, T=T, gec=ad if T else "", soz=bool(h.get("soz")), bolum=h["bolum"], t=round(t, 3))); t += (N - T) / fps
        for a, b in zip(plan, plan[1:]):   # aynı videodan art arda gelen sahneler çakışmasın
            if a["k"] is b["k"] and a["k"]["tur"] == "video" and not b["soz"] and b["bas"] < a["bas"] + a["N"] / fps * a["hiz"]:
                b["bas"] = float(np.clip(a["bas"] + a["N"] / fps * a["hiz"], 0, max(0, b["k"]["sure"] - b["N"] / fps * b["hiz"] - .05)))
        return plan, t
    plan, sure = kur([])
    olc[0] = float(np.clip(hedef / sure, .8, 1.3)); plan, sure = kur([])
    # Müziğin yükseldiği yer filmin zirvesine gelsin
    m0 = 0.0
    if parca:
        zirve = next((s["t"] for a in ("İlk dans", "Çift çekimi", "Nikâh", "Eğlence") for s in plan if s["bolum"] == a and s["t"] > sure * .15), sure * .4)
        m0 = float(np.clip(parca[0]["tepe"] - zirve, 0, max(0, parca[0]["sure"] - sure - 2)))
        v0 = [x for x in parca[0]["vurus"] if x >= m0]
        m0 = max(0.0, v0[0] - .02) if m0 and v0 else m0
        dz, v = ritim.dizi(parca, sure + 20, m0)
        plan, sure = kur(v)
        dz = [d for d in dz if d[2] < sure]
        if tur == "film" and len(dz) > len(parca):
            notlar.append("Film seçilen müzikten uzun, müzik baştan çalıyor. İkinci bir parça seçersen daha iyi olur.")
    else:
        dz = []
    if sure < hedef * .75:
        notlar.append(f"{dict(film='Düğün filmi', klip='Instagram klibi', hikaye='Hikâye')[tur]} istenenden kısa ({int(sure)} saniye): aynı anları tekrar etmeden daha uzunu için yeterli çekim yok.")
    return plan, dz, notlar
