"""Tarif: bir kez yazılan (ya da örnekten çıkarılan) düzenleme isteği -> her klasöre uygulanan ayarlar."""
import re
import numpy as np, cv2
from . import renk
from .ortam import bilgi, kareler, FOTO, Hata
from pathlib import Path

VARSAYILAN = dict(
    gorunum="dogal", guc=1.0, sicaklik=0.0, parlaklik=0.0, kontrast=0.0, doygunluk=0.0, gren=0.0, vinyet=False, keskin=False,
    sahne=3.6, gecis="yumusak", agir=False, sabitle=False, film_sn=0, klip_sn=30, filmde_foto=False,
    ses="kisik", yazi=True, acilis="", kapanis="", akis=[], ornek_renk=None, ornek_ad="",
    cikti=dict(foto=True, film=True, klip=True, tek=False))
GECIS = {"yumusak": "yumuşak geçiş", "kesme": "düz kesme", "siyah": "siyaha karartarak geçiş", "beyaz": "beyaz ışıkla geçiş"}
SES = {"yok": "yalnız müzik", "kisik": "müzik önde, ortam sesi kısık", "acik": "konuşmalar duyulur, müzik altta"}


def sade(t):
    return t.replace("İ", "i").replace("I", "ı").lower().translate(str.maketrans("ığüşöçâî", "igusocai"))


SAYI = {"bir": 1, "iki": 2, "uc": 3, "dort": 4, "bes": 5, "alti": 6, "yedi": 7, "sekiz": 8, "dokuz": 9, "on": 10, "on bes": 15,
        "yirmi": 20, "otuz": 30, "kirk": 40, "kirk bes": 45, "elli": 50, "altmis": 60, "doksan": 90}
_S = r"(\d+(?:[.,]\d+)?|" + "|".join(sorted(SAYI, key=len, reverse=True)) + r"|yarim)"
_SURE = re.compile(r"\b" + _S + r"(\s*bucuk)?\s*(dakika|dk|saniye|sn)")
OLUMSUZ = re.compile(r"\b(olmasin|istemiyorum|istemem|kullanma|ekleme|yapma|koyma|yazma|kalmasin|gerek yok|yok|uygulama\b$|degil|olmadan|hic)\b|siz\b|suz\b")

RENKLER = [("sb", r"siyah[\s-]*beyaz|monokrom"), ("sinematik", r"sinematik|sinema"), ("havadar", r"pastel|havadar|ferah|aydinlik|acik ton"),
           ("koyu", r"dramatik|koyu|karanlik|moody"), ("film", r"film (havasi|gorunumu|tonu|gibi|efekti|rengi)|analog|nostalji|vintage|retro|eski film"),
           ("sicak", r"\bsicak|altin|gun bati|golden"), ("dogal", r"dogal(?! ses)|natural|sade renk")]


def yazidan(metin, taban=None):
    """Türkçe düz yazıyı ayarlara çevirir. (ayarlar, anlaşılanlar, anlaşılmayanlar)"""
    r = {**VARSAYILAN, **(taban or {})}
    r["cikti"] = dict(r["cikti"])
    anla, bos = [], []
    # Akış cümleleri virgülden bölünmesin: "önce hazırlık, sonra nikâh, sonra dans"
    metin = re.sub(r",\s*(?=(en\s+)?son(ra|unda|da)?\s+\w+\s*([,.\n]|$))(?!\s*sonunda|\s*sonda)", " > ", metin)
    metin = re.sub(r"(?im)^(.*\b(?:akış|sıralama)\w*\s*:)(.+)$", lambda m: m[1] + m[2].replace(",", " > "), metin)
    for ham in re.split(r"[\n;!?]+|(?<!\d)\.|\.(?!\d)|,(?!\d)|\b(?:ama|ancak|fakat|ayrıca)\b", metin):
        ham = ham.strip(" -•\t")
        if len(ham) < 3 or not re.search(r"\w", ham):
            continue
        tirnak = re.findall(r"[\"“”„«]([^\"“”„»]+)[\"“”»]", ham)
        c = sade(re.sub(r"[\"“”„«][^\"“”„»]+[\"“”»]", " ", ham))
        n0 = len(anla)
        neg = bool(OLUMSUZ.search(c))
        cok = bool(re.search(r"\b(cok|bayagi|iyice|guclu|belirgin)\b", c))
        az = bool(re.search(r"\b(hafif|hafifce|az|biraz|bir tik|abartma|abartisiz)", c))
        if re.search("sonra|>|akis", c):
            c = re.sub(r"\s+(olsun|gelsin|gelir|olacak)$", "", c)
        kat = 1.5 if cok else .55 if az else 1.0

        for ad, k in RENKLER:
            if re.search(k, c):
                if neg:
                    if r["gorunum"] == ad:
                        r["gorunum"] = "dogal"
                    anla.append(f"{renk.GORUNUM[ad]['ad']} renk kullanılmayacak")
                elif ad == "havadar" and r["gorunum"] != "dogal" and "acik" not in c and "pastel" not in c:
                    r["parlaklik"] = .15 * kat; anla.append("daha aydınlık")
                else:
                    if ad == "sicak" and re.search("film|sinema", c):
                        r["sicaklik"] = .4 * kat; anla.append("renkler daha sıcak"); continue
                    r["gorunum"], r["ornek_renk"] = ad, None
                    r["guc"] = 1.3 if cok else .6 if az else 1.0
                    anla.append(f"renk: {renk.GORUNUM[ad]['ad']}" + (" (hafif)" if az else " (belirgin)" if cok else ""))
                    if re.search(r"\bfoto", c) != None and not re.search("video|klip", c) or re.search("video|klip", c) and "foto" not in c:
                        anla.append("not: renk, foto ve videoya birlikte uygulanır")
                if ad != "sicak":
                    if not neg and re.search(r"\bsicak", c):
                        r["sicaklik"] = .4; anla.append("renkler daha sıcak")
                    break
        for alan, k, v, ad in (("sicaklik", r"\bsoguk|serin", -.6, "daha soğuk renkler"), ("doygunluk", r"canli renk|renkler\w* (daha )?(canli|parlak)|doygun", .22, "canlı renkler"),
                               ("doygunluk", r"\b(soluk|mat)\b", -.18, "soluk renkler"), ("kontrast", r"kontrast", .3, "yüksek kontrast"),
                               ("parlaklik", r"parlaklig|isik\w* (artir|ac)|daha parlak|isigi artir", .18, "daha parlak")):
            if re.search(k, c):
                if alan == "kontrast" and re.search(r"dusuk|azalt|yumusak", c):
                    v, ad = -.25, "düşük kontrast"
                r[alan] = 0 if neg else v * kat
                anla.append(("yok: " if neg else "") + ad)
        for alan, k, ad in (("vinyet", r"vinyet|kenar\w* (\w+ )?(karart|koyu)", "kenarları hafif karartma"), ("keskin", r"keskin|\bnet(les|lik)", "hafif netleştirme"),
                            ("agir", r"agir cekim|slow|yavas cekim", "ağır çekim"), ("sabitle", r"titre|sabitle|stabil", "titreme azaltma")):
            if re.search(k, c):
                r[alan] = True if alan == "sabitle" and re.search("titre", c) else not neg
                anla.append(ad + ("" if r[alan] else " yok"))
        if re.search(r"\b(gren|grain|kumlanma)", c):
            r["gren"] = 0 if neg else .5 * kat
            anla.append("film greni" + (" yok" if neg else ""))

        for g, k in (("kesme", r"(duz|sert|direkt|net) (kes|gec)|gecis efekti|gecissiz"), ("siyah", r"karart(?!ma olmasin)\w* gec|siyah\w* gec"), ("beyaz", r"beyaz\w* (isik\w* )?gec|flas\w* gec"),
                     ("yumusak", r"yumusak gec|gecis\w* yumusak|yumusak\w* gecis|eriyerek|cozul")):
            if re.search(k, c):
                if g == "kesme" and "gecis efekti" in c and not neg:
                    g = "yumusak"
                r["gecis"] = g; anla.append("geçişler: " + GECIS[g])
                break
        s = _SURE.search(c)
        if s:
            v = .5 if s[1] == "yarim" else SAYI.get(s[1]) or float(s[1].replace(",", "."))
            v = (v + (.5 if s[2] else 0)) * (60 if s[3][0] == "d" else 1)
            if re.search(r"sahne|plan\b|her goruntu|kesit", c) and v <= 15:
                r["sahne"] = max(1.0, v); anla.append(f"her sahne yaklaşık {v:g} saniye")
            elif re.search(r"insta|reel|dikey|tiktok|story|hikaye|short", c) or v < 60 and not re.search(r"uzun|yatay", c):
                r["klip_sn"] = int(min(max(v, 8), 90)); r["cikti"]["klip"] = True; anla.append(f"Instagram klibi {r['klip_sn']} saniye")
            else:
                r["film_sn"] = int(max(v, 15)); r["cikti"]["film"] = True; anla.append(f"uzun film {v / 60:.3g} dakika" if v >= 60 else f"uzun film {v:g} saniye")
        elif re.search(r"insta|reel|dikey|tiktok", c):
            r["cikti"]["klip"] = not neg; anla.append("dikey Instagram klibi" + (" yok" if neg else ""))
        elif re.search(r"uzun film|yatay film|yatay video|ana film", c):
            r["cikti"]["film"] = not neg; anla.append("yatay uzun film" + (" yok" if neg else ""))
        if re.search(r"tek tek|ayri ayri|her video\w* ayri", c):
            r["cikti"]["tek"] = not neg; anla.append("videolar ayrıca tek tek düzenlenir")
        if re.search(r"foto\w*.*(video|film|klib)\w*.*(ekle|koy|kullan|olsun|gir|yer al)|(video|film)\w*.*foto\w* (ekle|koy|kullan|olsun|gir|yer al)", c):
            r["filmde_foto"] = not neg; anla.append("fotoğraflar filmde de " + ("kullanılmaz" if neg else "kullanılır"))

        if re.search(r"hareketli|enerjik|\bhizli|dinamik|tempolu|eglenceli|coskulu", c) and not s:
            r["sahne"] = 3.6 if neg else 1.6 if cok else 2.1; anla.append("tempo: " + ("orta" if neg else "hareketli"))
        elif re.search(r"\bsakin|romantik|duygusal|\bagir(?! cekim)|\byavas(?! cekim)|huzurlu|zarif", c):
            r["sahne"] = 4.8 if not cok else 5.8; anla.append("tempo: sakin")

        if re.search(r"konusma|\byemin|sesler? duyul|orijinal ses|dogal ses|ortam ses|kendi ses|muzik ses", c) or re.search(r"sadece muzik|yalniz(ca)? muzik", c):
            if re.search(r"(sadece|yalniz(ca)?) muzik", c) or neg or re.search("kapat|kaldir|sil", c):
                r["ses"] = "yok"
            elif re.search(r"kisik|hafif|altta|arkada", c) and "muzik" not in c:
                r["ses"] = "kisik"
            else:
                r["ses"] = "acik"
            anla.append("ses: " + SES[r["ses"]])
        elif re.search(r"muzig|muzik", c) and not neg:
            anla.append("kesmeler müziğin ritmine göre")

        if tirnak:
            son = re.search(r"\bson\w*|kapanis|bitis|biter", c)
            r["kapanis" if son else "acilis"] = tirnak[0].strip(); r["yazi"] = True
            anla.append(("kapanış" if son else "açılış") + f" yazısı: “{tirnak[0].strip()}”")
        elif re.search(r"\b(isim|yazi|baslik|tarih)", c) and not re.search("ritim", c):
            r["yazi"] = not neg; anla.append("isim ve tarih yazısı" + (" yok" if neg else ""))
        m = re.search(r"\b(akis|siralama)\w*\s*:\s*(.+)", c)
        ok = re.split(r"\s*(?:->|→|>|\ben son\b|\bson\b|\bsonra\b)\s*", m[2] if m else re.sub(r"^(once|ilk(?: olarak)?|basta)\s+", "", c))
        ok = [a.strip(" :") for a in ok if a.strip(" :")]
        if (m or len(ok) > 1) and not neg and all(len(a.split()) <= 3 for a in ok):
            r["akis"] = ok; anla.append("akış: " + " → ".join(ok) + " (alt klasör veya dosya adıyla eşleşir)")
        if len(anla) == n0:
            bos.append(ham)
    return r, list(dict.fromkeys(anla)), bos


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
            r["sahne"] = round(float(np.clip(ort, 1.0, 8)), 1); r["gecis"] = "kesme"
            anla.append(f"{len(kes)} kesme bulundu, sahneler yaklaşık {r['sahne']:g} saniye")
        else:
            anla.append("belirgin kesme bulunamadı; tempo orta, geçişler yumuşak bırakıldı")
        s = int(round(b["sure"]))
        if b["h"] > b["w"]:
            r["klip_sn"] = int(np.clip(s, 8, 90)); anla.append(f"dikey örnek: Instagram klibi {r['klip_sn']} saniye")
        else:
            r["film_sn"] = max(15, min(s, 1200)); anla.append(f"film süresi {r['film_sn']} saniye")
        # Yazı/karartma kareleri rengi bozmasın
        k = k[:: max(1, len(k) // 150)]
        parlak = k.mean((1, 2, 3))
        k = k[(parlak > 18) & (parlak < 238)] if ((parlak > 18) & (parlak < 238)).any() else k
    x = k.reshape(-1, 3)
    r["ornek_renk"] = renk.istatistik(x[:: max(1, len(x) // 80000)].astype(np.float32) / 255)
    anla.insert(0, "renkler örnekten alındı" + (" (siyah-beyaz)" if r["ornek_renk"]["kroma"] < 3 else ""))
    return r, anla
