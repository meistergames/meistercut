"""MeisterCut: yerel program. Yalnızca bu bilgisayardan erişilir, internete hiçbir şey göndermez."""
import os, sys
from pathlib import Path

SURUM = "2.0.0"
PAKET = getattr(sys, "frozen", False)
MAC = sys.platform == "darwin"
KOK = Path(getattr(sys, "_MEIPASS", Path(__file__).parent))
MUZIK = KOK / ("muzik" if PAKET else "mobil/muzik")
VERI = (Path.home() / "Library/Application Support" if MAC else Path(os.environ.get("APPDATA") or Path.home() / ".config")) / "MeisterCut"
VERI.mkdir(parents=True, exist_ok=True)
if PAKET:
    os.environ.pop("IMAGEIO_FFMPEG_EXE", None)   # yalnızca paketteki ffmpeg kullanılır
if sys.stderr is None or sys.stdout is None:     # penceresiz sürümde kayıtlar dosyaya
    sys.stdout = sys.stderr = open(VERI / "kayit.txt", "a" if len(sys.argv) > 1 else "w", encoding="utf8", buffering=1)

import base64, io, json, math, re, secrets, shutil, subprocess, tempfile, threading, time, traceback, urllib.parse, urllib.request, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image
from motor import dugun, film, renk, tarif
from motor.ortam import Hata, Iptal, bilgi, ff, iptal, tara

PROJE, ONBELLEK, IZLE = VERI / "dugunler", VERI / "onbellek", VERI / "izle"
for _k in (PROJE, ONBELLEK, IZLE):
    _k.mkdir(exist_ok=True)
STIL, KAPI = VERI / "stil.json", VERI / "kapi.txt"
ANAHTAR, NONCE = secrets.token_urlsafe(24), secrets.token_urlsafe(16)
kilit, var = threading.RLock(), threading.Condition()
kuyruk = []                     # [(proje, iş, ek)] sırayla yapılır
durum = dict(calisiyor=False)   # süren iş: id, is, asama, oran, ayrinti
nabiz = dict(son=time.time())
BASLIK = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
          "Content-Security-Policy": f"default-src 'none'; script-src 'nonce-{NONCE}'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; "
                                     "connect-src 'self'; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}


mac_pencere = None


def mac_secici(tur):
    import webview
    f = {"muzik": ("Müzik (*.mp3;*.wav;*.m4a;*.aac;*.flac;*.ogg)",), "logo": ("Resim (*.png;*.jpg;*.jpeg;*.webp)",),
         "ornek": ("Video veya fotoğraf (*.mp4;*.mov;*.m4v;*.mkv;*.avi;*.webm;*.jpg;*.jpeg;*.png;*.tif;*.tiff;*.heic)",)}
    if tur == "klasor":
        return list(mac_pencere.create_file_dialog(webview.FileDialog.FOLDER) or [])
    return list(mac_pencere.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=tur == "muzik", file_types=f[tur]) or [])


def mac_ana(adres, rapor=None):
    """Mac'te kendi penceresi. İş sürerken kapatılırsa pencere yalnızca küçülür."""
    global mac_pencere
    import webview
    w = mac_pencere = webview.create_window("MeisterCut", adres, width=1180, height=900, min_size=(420, 600), text_select=True)

    def kapanirken():
        if durum["calisiyor"]:
            w.minimize()
            return False
    w.events.closing += kapanirken

    def dene():
        son = "pencere yüklenmedi"
        try:
            for _ in range(40):
                time.sleep(1)
                n = nabiz.get("hazir")
                if n == 1:
                    son = "PENCERE TAMAM"; break
                son = f"ekran: {n}"
        except BaseException:
            son = traceback.format_exc()
        Path(rapor).write_text(son, "utf8"); w.destroy()
    webview.start(dene if rapor else None)


def secici(tur, hedef):
    """Dosya/klasör seçme penceresi; ayrı süreçte açılır, sonucu dosyaya yazar."""
    import tkinter as tk
    from tkinter import filedialog as f
    r = tk.Tk(); r.withdraw(); r.attributes("-topmost", True)
    if tur == "klasor":
        p = f.askdirectory(parent=r, title="Çekim klasörünü seç")
    elif tur == "muzik":
        p = f.askopenfilenames(parent=r, title="Müzik seç", filetypes=[("Müzik", "*.mp3 *.wav *.m4a *.aac *.flac *.ogg")])
    elif tur == "logo":
        p = f.askopenfilename(parent=r, title="Logo seç", filetypes=[("Resim", "*.png *.jpg *.jpeg *.webp")])
    else:
        p = f.askopenfilename(parent=r, title="Örnek seç", filetypes=[("Video veya fotoğraf", "*.mp4 *.mov *.m4v *.mkv *.avi *.webm *.jpg *.jpeg *.png *.tif *.tiff *.heic")])
    Path(hedef).write_text(json.dumps(list(p) if isinstance(p, tuple) else [p] if p else []), "utf8")


def renk_gecerli(o):
    try:
        return (len(o["q"]) == 9 and len(o["ab"]) == len(o["yay"]) == 2 and
                all(isinstance(x, (int, float)) and math.isfinite(x) and abs(x) < 200 for x in [*o["q"], *o["ab"], *o["yay"], o["kroma"]]))
    except (KeyError, TypeError):
        return False


def tam(r):
    """Ekrandan gelen stili bilinen alanlarla sınırlar."""
    t = {**tarif.VARSAYILAN, **{k: v for k, v in (r or {}).items() if k in tarif.VARSAYILAN}}
    t["cikti"] = {k: bool((t["cikti"] or {}).get(k, v)) for k, v in tarif.VARSAYILAN["cikti"].items()}
    if t["gorunum"] not in renk.GORUNUM or t["gecis"] not in tarif.GECIS or t["yazi_stil"] not in tarif.YAZI:
        raise Hata("Stil okunamadı.")
    for k, a, b in (("guc", 0, 1.6), ("sicaklik", -1, 1), ("parlaklik", -.6, .6), ("kontrast", -.6, .8), ("doygunluk", -.6, .6), ("gren", 0, 1), ("sahne", 1, 10), ("klip_sn", 15, 90), ("film_sn", 30, 1800), ("hikaye_sn", 8, 60)):
        t[k] = min(b, max(a, float(t[k])))
    if t["ornek_renk"] and not renk_gecerli(t["ornek_renk"]):
        raise Hata("Örnek renk bilgisi bozuk.")
    for k in ("acilis", "kapanis", "ornek_ad"):
        t[k] = str(t[k])[:80]
    t["logo"] = str(t["logo"])
    return t


def stil_oku():
    try:
        return tam(json.loads(STIL.read_text("utf8")))
    except Exception:
        return tam({})


def json_yaz(yol, v):
    g = yol.with_suffix(".yeni"); g.write_text(json.dumps(v, ensure_ascii=False), "utf8"); os.replace(g, yol)


def proje_yolu(i):
    if not re.fullmatch(r"[a-z0-9]{6,20}", str(i)):
        raise Hata("Düğün bulunamadı.")
    return PROJE / f"{i}.json"


def proje_oku(i):
    try:
        return json.loads(proje_yolu(i).read_text("utf8"))
    except FileNotFoundError:
        raise Hata("Düğün bulunamadı.")


def proje_degis(i, **d):
    with kilit:
        p = proje_oku(i); p.update(d); json_yaz(proje_yolu(i), p)
        return p


def kitaplik():
    ad = {"new-sunrise": ("New Sunrise", "Orkestra, umutlu"), "across-the-stars": ("Across the Stars", "Orkestra, büyük duygu"), "ozel-dugun": ("Canon", "Klasik, zarif"),
          "calm-piano-1-vaporware": ("Vaporware", "Piyano, sakin"), "letter": ("Letter", "Piyano, romantik"), "daydream": ("Daydream", "Yumuşak, hayalci"),
          "etirwer": ("Etirwer", "Gitar, sıcak"), "summer-walk": ("Summer Walk", "Gitar, neşeli"), "happy-ukelele-island": ("Happy Ukelele", "Ukulele, eğlenceli"), "funky-disco-beats": ("Funky Disco", "Disko, hareketli")}
    return [dict(yol=str(MUZIK / f"{k}.m4a"), ad=a, alt=b, no=k) for k, (a, b) in ad.items() if (MUZIK / f"{k}.m4a").is_file()]


# ---------- Sıradaki işler ----------
def bildir(asama, oran, ayrinti=""):
    if iptal.is_set():
        raise Iptal()
    durum.update(asama=asama, oran=round(oran, 4), ayrinti=ayrinti)


def oku_is(p):
    """Bütün çekimleri inceler ve ilk hikâyeyi önerir."""
    kok = Path(p["klasor"]); s = tara(kok); l, atla = [], []
    for i, y in enumerate(s["video"]):
        bildir("Çekimler inceleniyor", i / max(1, len(s["video"])), f"{i + 1}/{len(s['video'])}  {Path(y).name}")
        try:
            l.append(dugun.incele(y, ONBELLEK))
        except (Hata, OSError) as e:
            atla.append(f"{Path(y).name}: {str(e)[:120]}")
    if not l and not s["foto"]:
        raise Hata("Bu klasörde okunabilen video veya fotoğraf yok.")
    b, nasil = dugun.bolumle(l, kok) if l else ([dict(ad="Fotoğraflar", klip=[])], "tek")
    k = {}
    for x in l:
        an, puan = dugun.konusma_ani(x)
        k[x["yol"]] = dict(an=x["an"], sure=round(x["sure"], 2), w=x["w"], h=x["h"], fps=x["fps"], ses=x["ses"], zaman=x["zaman"], kon=round(puan, 2), kon_an=round(an, 1), yuz=any(x["yuz"]))
    fl = []
    if len(l) < 3 and s["foto"]:   # yalnız fotoğraf varsa film fotoğraflardan yapılır
        fl = s["foto"][:: max(1, math.ceil(len(s["foto"]) / 40))]; b[0]["klip"] += fl
    return dict(bolumler=b, klipler=k, atlanan=atla, oneri=nasil, foto=len(s["foto"]), fotolar_filmde=fl, klasor_muzik=s["muzik"], ayar={}, okundu=True)


def isci():
    while True:
        with var:
            while not kuyruk:
                durum.update(calisiyor=False); var.wait()
            i, tur, ek = kuyruk.pop(0); iptal.clear()
            durum.update(calisiyor=True, id=i, **{"is": tur}, asama="Başlıyor", oran=0, ayrinti="")
        try:
            p = proje_oku(i); r = tam(p.get("stil")); d = {}
            if tur == "oku":
                d = oku_is(p)
            elif tur == "onizle":
                for f in IZLE.glob(f"{i}_{ek}_*.mp4"):
                    f.unlink(missing_ok=True)
                h = IZLE / f"{i}_{ek}_{secrets.token_hex(4)}.mp4"
                o = film.onizle(p, r, ek, ONBELLEK, h, bildir); d = dict(onizleme={**p.get("onizleme", {}), ek: dict(o, dosya=h.name)})
            else:
                d = dict(sonuc=film.teslim(p, r, ONBELLEK, bildir))
            proje_degis(i, hata="", **d)
        except Iptal:
            with kilit:
                if proje_yolu(i).exists():
                    proje_degis(i, hata="Durduruldu." if tur != "teslim" else "Durduruldu. O ana kadar biten dosyalar TESLIM klasöründe.")
        except Exception as e:
            traceback.print_exc()
            with kilit:
                if proje_yolu(i).exists():
                    proje_degis(i, hata=str(e)[:400] or type(e).__name__)
        durum["bitti"] = durum.get("bitti", 0) + 1


def sirala(i, tur, ek=None):
    proje_oku(i)
    with var:
        if any(k[0] == i and k[1] == tur for k in kuyruk) or durum["calisiyor"] and durum.get("id") == i and durum.get("is") == tur:
            raise Hata("Bu iş zaten sırada.")
        kuyruk.append((i, tur, ek)); durum["calisiyor"] = True; var.notify_all()
    return {}


def resim(a, en=960):
    im = Image.fromarray(a); im.thumbnail((en, en)); b = io.BytesIO(); im.save(b, "JPEG", quality=90)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()


def kapak(p):
    k = p.get("klipler") or {}; l = [y for b in p.get("bolumler", []) if b["ad"] in ("Çift çekimi", "İlk dans", "Nikâh") for y in b["klip"] if y in k]
    y = next((y for y in l if k[y]["yuz"]), None) or next(iter(k), None)
    return k[y]["an"] if y else ""


def api(yol, g):
    if yol == "sec":
        if mac_pencere:
            return dict(yollar=mac_secici(g["tur"]))
        with tempfile.TemporaryDirectory() as t:
            h = Path(t) / "secim.json"
            subprocess.run([sys.executable, *([] if PAKET else [__file__]), "--sec", g["tur"], str(h)])
            if not h.exists():
                raise Hata("Seçim penceresi açılamadı; yolu kutuya yapıştırabilirsin.")
            return dict(yollar=json.loads(h.read_text("utf8")))
    if yol == "nabiz":
        nabiz.update(g, son=time.time()); return {}
    if yol == "tara":
        k = Path(g["klasor"].strip().strip('"')).resolve(); s = tara(k)
        return dict(klasor=str(k), foto=len(s["foto"]), video=len(s["video"]))
    if yol == "dugunler":
        l = []
        for f in PROJE.glob("*.json"):
            try:
                p = json.loads(f.read_text("utf8"))
            except ValueError:
                continue
            l.append(dict(id=p["id"], isim=p["isim"], tarih=p["tarih"], klasor=p["klasor"], zaman=p["zaman"], okundu=p.get("okundu", False), bitti=bool(p.get("sonuc")), hata=p.get("hata", ""), video=len(p.get("klipler", {})), foto=p.get("foto", 0), kapak=kapak(p)))
        return dict(liste=sorted(l, key=lambda x: -x["zaman"]))
    if yol == "yeni":
        k = Path(g["klasor"].strip().strip('"')).resolve(); s = tara(k)
        if not s["video"] and not s["foto"]:
            raise Hata("Bu klasörde video veya fotoğraf bulunamadı.")
        i = secrets.token_hex(6); son = [p for p in (json.loads(f.read_text("utf8")) for f in PROJE.glob("*.json"))]
        muz = max(son, key=lambda p: p["zaman"])["muzik"] if son else [m["yol"] for m in kitaplik()[:2]]
        json_yaz(proje_yolu(i), dict(id=i, klasor=str(k), isim=str(g.get("isim", "")).strip()[:80], tarih=str(g.get("tarih", "")).strip()[:60], zaman=time.time(),
                                     bolumler=[], klipler={}, ayar={}, muzik=[m for m in (s["muzik"] or muz) if Path(m).is_file()], stil=stil_oku()))
        sirala(i, "oku"); return dict(id=i)
    if yol == "dugun":
        p = proje_oku(g["id"]); p["stil"] = tam(p.get("stil")); p["muzik"] = [m for m in p["muzik"] if Path(m).is_file()]
        return p
    if yol == "degis":
        with kilit:
            p = proje_oku(g["id"]); d = {}
            for a, n in (("isim", 80), ("tarih", 60)):
                if a in g: d[a] = str(g[a])[:n]
            if "bolumler" in g:
                hep = {y for b in p["bolumler"] for y in b["klip"]}
                b = [dict(ad=str(x["ad"]).strip()[:40] or "Bölüm", klip=list(x["klip"])) for x in g["bolumler"][:30]]
                yeni = [y for x in b for y in x["klip"]]
                if len(yeni) != len(set(yeni)) or set(yeni) != hep:
                    raise Hata("Bölümler kaydedilemedi, sayfayı yenile.")
                d["bolumler"] = b
            if "ayar" in g:
                d["ayar"] = {y: dict(d=int(a.get("d") or 0), ses=bool(a.get("ses")), an=None if a.get("an") is None else max(0.0, float(a["an"])), sn=min(30.0, max(3.0, float(a.get("sn") or 8))))
                             for y, a in g["ayar"].items() if y in p["klipler"]}
            if "muzik" in g:
                for m in g["muzik"]:
                    if not Path(m).is_file() or Path(m).suffix.lower() not in (".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"):
                        raise Hata(f"Müzik bulunamadı: {Path(m).name}")
                d["muzik"] = list(g["muzik"])[:12]
            if "stil" in g:
                d["stil"] = tam(g["stil"]); json_yaz(STIL, d["stil"])   # sonraki düğünler aynı stille başlar
            if d and p.get("onizleme"):
                d["onizleme"] = {k: dict(v, eski=True) for k, v in p["onizleme"].items()}
            proje_degis(g["id"], **d)
        return {}
    if yol == "sil":
        i = g["id"]; proje_oku(i)
        if durum["calisiyor"] and durum.get("id") == i:
            raise Hata("Bu düğün üzerinde iş sürüyor. Önce durdur.")
        with var:
            kuyruk[:] = [k for k in kuyruk if k[0] != i]
        proje_yolu(i).unlink(missing_ok=True)
        for f in IZLE.glob(f"{i}_*"):
            f.unlink(missing_ok=True)
        return {}
    if yol == "oku":
        return sirala(g["id"], "oku")
    if yol == "an":   # çekimin seçilen anından kısa, sesli bir parça
        p = proje_oku(g["id"]); y = g["yol"]
        if y not in p["klipler"]:
            raise Hata("Çekim bulunamadı.")
        b = bilgi(y); h = IZLE / f"{g['id']}_an_{secrets.token_hex(4)}.mp4"
        eski = sorted(IZLE.glob("*_an_*.mp4"), key=lambda f: f.stat().st_mtime)
        for f in eski[:-6]:
            f.unlink(missing_ok=True)
        ff(["-ss", f"{max(0, float(g['t'])):.2f}", "-t", f"{min(30, float(g['sn'])):.2f}", "-i", y, "-map", "0:v:0", "-map", "0:a:0?", "-vf", f"scale=-2:'min(480,ih)',fps={min(30, b['fps']):.3f},format=yuv420p",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "25", "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", h])
        return dict(dosya=h.name)
    if yol == "ornek":
        r, a = tarif.ornekten(g["yol"].strip().strip('"'))
        return dict(stil={k: v for k, v in r.items() if k in ("ornek_renk", "ornek_ad") or k != "cikti" and v != tarif.VARSAYILAN[k]}, anlasilan=a)
    if yol == "renkler":
        p = proje_oku(g["id"])
        return dict(kareler={k: resim(v, 560) for k, v in film.renk_ornekleri(p["klasor"], tam(g["stil"]), int(g.get("sira", 0))).items()})
    if yol == "kitaplik":
        return dict(liste=kitaplik())
    if yol == "onizle":
        if g["tur"] not in film.TUR:
            raise Hata("Bilinmeyen tür")
        return sirala(g["id"], "onizle", g["tur"])
    if yol == "teslim":
        p = proje_oku(g["id"])
        if not any(tam(p["stil"])["cikti"].values()):
            raise Hata("En az bir teslim türü seç.")
        tara(p["klasor"]); return sirala(g["id"], "teslim")
    if yol == "durum":
        return dict(durum, sira=[dict(id=a, **{"is": b}) for a, b, _ in kuyruk])
    if yol == "dur":
        with var:
            kuyruk[:] = [k for k in kuyruk if k[0] != g.get("id")]
            if durum["calisiyor"] and durum.get("id") == g.get("id"):
                iptal.set()
        return {}
    if yol == "goster":
        k = proje_oku(g["id"]).get("sonuc", {}).get("klasor")
        if not k or not Path(k).is_dir():
            raise Hata("Teslim klasörü bulunamadı, taşınmış olabilir.")
        if os.name == "nt":
            os.startfile(k)
        else:
            subprocess.Popen(["open" if MAC else "xdg-open", k])
        return {}
    raise Hata("Bilinmeyen istek")


class Istek(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def yolla(self, kod, veri, tur):
        self.send_response(kod); self.send_header("Content-Type", tur); self.send_header("Content-Length", str(len(veri)))
        for a, b in BASLIK.items():
            self.send_header(a, b)
        self.end_headers(); self.wfile.write(veri)

    def ev(self):
        return self.headers.get("Host", "").split(":")[0] in ("127.0.0.1", "localhost")

    def do_GET(self):
        if not self.ev():
            return self.yolla(403, b"", "text/plain")
        if self.path == "/":
            h = (KOK / "ekran.html").read_text("utf8").replace("__ANAHTAR__", ANAHTAR).replace("__NONCE__", NONCE)
            return self.yolla(200, h.encode(), "text/html; charset=utf-8")
        yol = urllib.parse.unquote(self.path.split("?")[0]).strip("/").split("/")
        if self.path == "/simge.png":
            return self.dosya(KOK / "simge.png", "image/png")
        if len(yol) == 2 and yol[0] == "yazi" and re.fullmatch(r"[\w-]+\.ttf", yol[1]):
            return self.dosya(KOK / "fontlar" / yol[1], "font/ttf")
        # Çekimlere ait her şey anahtar ister
        if secrets.compare_digest(urllib.parse.parse_qs(self.path.partition("?")[2]).get("a", [""])[0], ANAHTAR) and len(yol) == 2:
            if yol[0] == "kucuk" and re.fullmatch(r"[0-9a-f]{20}", yol[1]):
                return self.dosya(ONBELLEK / f"{yol[1]}.jpg", "image/jpeg")
            if yol[0] == "izle" and re.fullmatch(r"\w+\.mp4", yol[1]):
                return self.dosya(IZLE / yol[1], "video/mp4")
            if yol[0] == "muzik" and re.fullmatch(r"[\w-]+", yol[1]):
                return self.dosya(MUZIK / f"{yol[1]}.m4a", "audio/mp4")
        self.yolla(404, b"", "text/plain")

    def dosya(self, yol, tur):
        """Dosyayı parça parça da verebilir; video ileri sarma bunu ister."""
        try:
            f = open(yol, "rb")
        except OSError:
            return self.yolla(404, b"", "text/plain")
        with f:
            n = os.fstat(f.fileno()).st_size; a, b = 0, n - 1
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
            if m and (m[1] or m[2]):
                a, b = (int(m[1]), min(n - 1, int(m[2] or n - 1))) if m[1] else (max(0, n - int(m[2])), n - 1)
                if a > b:
                    self.send_response(416); self.send_header("Content-Range", f"bytes */{n}"); self.send_header("Content-Length", "0"); return self.end_headers()
            self.send_response(206 if m else 200); self.send_header("Content-Type", tur); self.send_header("Content-Length", str(b - a + 1)); self.send_header("Accept-Ranges", "bytes")
            if m:
                self.send_header("Content-Range", f"bytes {a}-{b}/{n}")
            for x, y in BASLIK.items():
                self.send_header(x, "private, max-age=86400" if x == "Cache-Control" and tur != "video/mp4" else y)
            self.end_headers(); f.seek(a); kal = b - a + 1
            try:
                while kal > 0 and (v := f.read(min(1 << 18, kal))):
                    self.wfile.write(v); kal -= len(v)
            except (BrokenPipeError, ConnectionError):
                pass

    def do_POST(self):
        if not self.ev() or self.headers.get("X-Anahtar") != ANAHTAR:
            return self.yolla(403, b"{}", "application/json")
        try:
            g = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            kod, c = 200, api(self.path.removeprefix("/api/"), g)
        except Hata as e:
            kod, c = 400, dict(hata=str(e))
        except Exception as e:
            traceback.print_exc(); kod, c = 500, dict(hata=f"Beklenmeyen hata: {e}")
        self.yolla(kod, json.dumps(c, ensure_ascii=False).encode(), "application/json; charset=utf-8")


def pencere(adres):
    """Programı kendi penceresinde açar (Windows'ta hazır gelen Edge, yoksa Chrome). Yoksa varsayılan tarayıcı."""
    if os.name == "nt":
        for k in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
            for y in (r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe"):
                e = Path(os.environ.get(k, "")) / y
                if os.environ.get(k) and e.is_file():
                    return subprocess.Popen([str(e), f"--app={adres}", f"--user-data-dir={VERI / 'pencere'}", "--window-size=1180,920",
                                             "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions"])
    webbrowser.open(adres)
    return None


def acik_olan():
    """Program zaten açıksa adresi (ikinci kopya başlatılmasın)."""
    try:
        a = f"http://127.0.0.1:{int(KAPI.read_text())}/"
        ac = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        return a if b"<title>MeisterCut" in ac.open(a, timeout=2).read(600) else None
    except Exception:
        return None


def ana():
    eski = None if MAC else acik_olan()   # Mac ikinci kopyayı kendisi engeller
    if eski:
        pencere(eski); return
    s = ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", 0))), Istek)
    adres = f"http://127.0.0.1:{s.server_port}/"
    KAPI.write_text(str(s.server_port))
    print(f"MeisterCut {SURUM} açık: {adres}", flush=True)
    threading.Thread(target=s.serve_forever, daemon=True).start(); threading.Thread(target=isci, daemon=True).start()
    if "--sessiz" in sys.argv:
        threading.Event().wait()
    if MAC:
        mac_ana(adres, sys.argv[2] if sys.argv[1:2] == ["--pencere-dene"] else None)
        KAPI.unlink(missing_ok=True); os._exit(0)
    p = pencere(adres)
    nabiz["son"] = time.time()
    try:   # Pencere kapanınca program da kapanır; süren iş varsa önce onu bitirir
        while True:
            time.sleep(2)
            bekle = 600 if p is None else 130
            if (p is None or p.poll() is not None) and not durum["calisiyor"] and time.time() - nabiz["son"] > bekle:
                break
    except KeyboardInterrupt:
        pass
    KAPI.unlink(missing_ok=True)


def deneme(rapor):
    """Kurulu programın bu bilgisayarda gerçekten çalıştığını baştan sona sınar."""
    import hashlib
    import numpy as np
    from motor.ortam import ff
    son = []
    try:
        with tempfile.TemporaryDirectory() as t:
            k = Path(t) / "Işıl & Ümit çekim"; (k / "hazırlık").mkdir(parents=True); (k / "nikâh").mkdir()
            kod = ["-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest"]
            for i, (ad, boy, hz) in enumerate((("hazırlık/a.mp4", "1920x1080", 50), ("hazırlık/b.mp4", "1080x1920", 25), ("nikâh/c ğ.mp4", "1920x1080", 25), ("nikâh/d.mp4", "1920x1080", 25))):
                ff(["-f", "lavfi", "-t", 5, "-i", f"testsrc2=s={boy}:r={hz}", "-f", "lavfi", "-t", 5, "-i", f"sine=f={300 + 90 * i}", "-pix_fmt", "yuv420p", *kod, k / ad])
            ff(["-f", "lavfi", "-t", 3, "-i", "testsrc2=s=1280x720:r=25", "-vf", "zscale=t=arib-std-b67:p=bt2020:m=bt2020nc:tin=bt709:pin=bt709:min=bt709:rin=tv:npl=203,format=yuv420p10le",
                "-c:v", "libx265", "-x265-params", "log-level=error", "-color_trc", "arib-std-b67", "-color_primaries", "bt2020", "-colorspace", "bt2020nc", k / "nikâh/hdr.mov"])
            y, x = np.mgrid[0:1600, 0:2400]
            for ad in ("hazırlık/f1.jpg", "nikâh/f2.heic"):
                Image.fromarray(np.stack([x // 10, y // 7, (x + y) // 17], 2).astype(np.uint8)).save(k / ad)
            muz = Path(t) / "müzik.wav"
            ff(["-f", "lavfi", "-t", 20, "-i", "sine=f=220:beep_factor=4", muz])
            ozet = lambda: {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in k.rglob("*") if p.is_file()}
            once = ozet()
            logo = Path(t) / "logo ğ.png"; Image.new("RGBA", (300, 120), (20, 20, 20, 255)).save(logo)
            threading.Thread(target=isci, daemon=True).start()
            def bekle(i):
                while durum["calisiyor"] or kuyruk:
                    time.sleep(.3)
                p = api("dugun", dict(id=i)); assert not p.get("hata"), p["hata"]
                return p
            i = api("yeni", dict(klasor=str(k), isim="Işıl & Ümit", tarih="3 Mayıs 2026"))["id"]; p = bekle(i)
            assert [b["ad"] for b in p["bolumler"] if b["klip"]] == ["Hazırlık", "Nikâh"], p["bolumler"]
            c = next(y for y in p["klipler"] if y.endswith("c ğ.mp4"))
            api("degis", dict(id=i, muzik=[str(muz)], ayar={c: dict(ses=True, an=1, sn=3)}, stil=dict(p["stil"], film_sn=30, klip_sn=15, hikaye_sn=8, sabitle=True, gorunum="film", logo=str(logo), cikti=dict(film=True, klip=True, hikaye=True, foto=True, tek=True))))
            api("onizle", dict(id=i, tur="film")); p = bekle(i); on = p["onizleme"]["film"]["dosya"]
            an = api("an", dict(id=i, yol=c, t=1, sn=2))["dosya"]
            api("teslim", dict(id=i)); o = bekle(i)["sonuc"]; c = Path(o["klasor"])
            assert ozet() == once, "orijinaller değişti"
            assert o["foto"] == 2 and not any("atlandı" in x for x in o["notlar"]), o
            for f in ("Düğün filmi.mp4", "Instagram/Klip.mp4", "Instagram/Hikâye.mp4"):
                assert (c / f).stat().st_size > 50000, f
            assert len(list((c / "Videolar").iterdir())) == 5, o
            assert len(film.renk_ornekleri(str(k), tarif.VARSAYILAN)) == 7
            son.append(json.dumps(o, ensure_ascii=False))
            s = ThreadingHTTPServer(("127.0.0.1", 0), Istek); threading.Thread(target=s.serve_forever, daemon=True).start()
            a = f"http://127.0.0.1:{s.server_port}/"; ac = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            assert b"MeisterCut" in ac.open(a).read()
            y = ac.open(urllib.request.Request(f"{a}izle/{on}?a={ANAHTAR}", headers={"Range": "bytes=10-19"})); assert y.status == 206 and len(y.read()) == 10
            assert len(ac.open(f"{a}izle/{an}?a={ANAHTAR}").read()) > 5000 and len(kitaplik()) == 10
            try:
                ac.open(f"{a}izle/{on}"); raise AssertionError("anahtarsız video verildi")
            except urllib.error.HTTPError as e:
                assert e.code == 404
            api("sil", dict(id=i)); assert not proje_yolu(i).exists() and c.exists()
            for bas in ({}, {"X-Anahtar": ANAHTAR, "Host": "kotu.example"}):
                try:
                    ac.open(urllib.request.Request(a + "api/durum", b"{}", bas)); raise AssertionError("izinsiz istek kabul edildi")
                except urllib.error.HTTPError as e:
                    assert e.code == 403
            if not MAC:
                import tkinter; tkinter.Tcl()
            import rawpy
            son.append("TAMAM")
    except BaseException:
        son.append(traceback.format_exc())
    Path(rapor).write_text("\n".join(son), "utf8")
    sys.exit(0 if son[-1] == "TAMAM" else 1)


basladi = time.time()
if __name__ == "__main__":
    if sys.argv[1:2] == ["--sec"]:
        secici(sys.argv[2], sys.argv[3])
    elif sys.argv[1:2] == ["--dene"]:
        deneme(sys.argv[2])
    else:
        ana()
