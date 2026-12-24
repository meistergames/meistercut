"""MeisterCut: yerel program. Yalnızca bu bilgisayardan erişilir, internete hiçbir şey göndermez."""
import os, sys
from pathlib import Path

SURUM = "1.0.0"
PAKET = getattr(sys, "frozen", False)
MAC = sys.platform == "darwin"
KOK = Path(getattr(sys, "_MEIPASS", Path(__file__).parent))
VERI = (Path.home() / "Library/Application Support" if MAC else Path(os.environ.get("APPDATA") or Path.home() / ".config")) / "MeisterCut"
VERI.mkdir(parents=True, exist_ok=True)
if PAKET:
    os.environ.pop("IMAGEIO_FFMPEG_EXE", None)   # yalnızca paketteki ffmpeg kullanılır
if sys.stderr is None or sys.stdout is None:     # penceresiz sürümde kayıtlar dosyaya
    sys.stdout = sys.stderr = open(VERI / "kayit.txt", "a" if len(sys.argv) > 1 else "w", encoding="utf8", buffering=1)

import base64, io, json, math, re, secrets, subprocess, tempfile, threading, time, traceback, urllib.request, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image
from motor import film, renk, tarif
from motor.ortam import Hata, Iptal, iptal, tara

TARIF = VERI / "tarifler"; TARIF.mkdir(exist_ok=True)
KAPI = VERI / "kapi.txt"
ANAHTAR, NONCE = secrets.token_urlsafe(24), secrets.token_urlsafe(16)
kilit = threading.Lock()
durum = dict(calisiyor=False, asama="", oran=0, ayrinti="", isler=[], hata="")
nabiz = dict(son=time.time())
BASLIK = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
          "Content-Security-Policy": f"default-src 'none'; script-src 'nonce-{NONCE}'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; "
                                     "connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}


mac_pencere = None


def mac_secici(tur):
    import webview
    f = {"muzik": ("Müzik (*.mp3;*.wav;*.m4a;*.aac;*.flac;*.ogg)",),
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
                n = w.evaluate_js("document.querySelectorAll('input[name=renk]').length")
                if n == 7:
                    son = "PENCERE TAMAM"; break
                son = f"soru sayısı: {n}"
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
    """Ekrandan gelen tarifi bilinen alanlarla sınırlar."""
    t = {**tarif.VARSAYILAN, **{k: v for k, v in (r or {}).items() if k in tarif.VARSAYILAN}}
    t["cikti"] = {**tarif.VARSAYILAN["cikti"], **(t["cikti"] or {})}
    t["akis"] = [str(a).strip()[:60] for a in t["akis"] or [] if str(a).strip()][:20]
    if t["gorunum"] not in renk.GORUNUM or t["gecis"] not in tarif.GECIS or t["ses"] not in tarif.SES:
        raise Hata("Tarif okunamadı.")
    for k, a, b in (("guc", 0, 1.6), ("sicaklik", -1, 1), ("parlaklik", -.6, .6), ("kontrast", -.6, .8), ("doygunluk", -.6, .6), ("gren", 0, 1), ("sahne", 1, 10), ("klip_sn", 8, 90), ("film_sn", 0, 3600)):
        t[k] = min(b, max(a, float(t[k])))
    if t["ornek_renk"] and not renk_gecerli(t["ornek_renk"]):
        raise Hata("Tarifteki örnek renk bilgisi bozuk.")
    t["acilis"], t["kapanis"] = str(t["acilis"])[:80], str(t["kapanis"])[:80]
    return t


def bildir(asama, oran, ayrinti=""):
    if iptal.is_set():
        raise Iptal()
    durum.update(asama=asama, oran=round(oran, 4), ayrinti=ayrinti)


def calis(isler, muzik, r):
    try:
        for i, x in enumerate(isler):
            durum["isler"][i]["durum"] = "calisiyor"; durum["sira"] = i
            try:
                durum["isler"][i].update(durum="bitti", sonuc=film.teslim(x["klasor"], x.get("isim", "").strip(), x.get("tarih", "").strip(), muzik, r, bildir))
            except Iptal:
                durum["isler"][i]["durum"] = "durduruldu"; durum["hata"] = "Durduruldu. O ana kadar biten dosyalar TESLIM klasöründe."
                return
            except Exception as e:
                traceback.print_exc()
                durum["isler"][i].update(durum="hata", hata=str(e)[:400] or type(e).__name__)
    finally:
        durum["calisiyor"] = False


def resim(a, en=960):
    im = Image.fromarray(a); im.thumbnail((en, en)); b = io.BytesIO(); im.save(b, "JPEG", quality=90)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()


def tarif_yolu(ad):
    ad = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", str(ad)).strip(" .")[:60]
    if not ad:
        raise Hata("Tarife bir ad ver.")
    return TARIF / f"{ad}.json"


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
        nabiz["son"] = time.time(); return {}
    if yol == "tara":
        s = tara(Path(g["klasor"].strip().strip('"')).resolve())
        kok = Path(g["klasor"].strip().strip('"')).resolve()
        alt = list(dict.fromkeys(Path(f).relative_to(kok).parts[0] for f in s["video"] + s["foto"] if Path(f).parent != kok)) if s["video"] or s["foto"] else []
        return dict(altlar=alt[:12], foto=len(s["foto"]), video=len(s["video"]), muzik=[Path(m).name for m in s["muzik"]])
    if yol == "yazi":
        r, a, b = tarif.yazidan(g["metin"], tam(g.get("tarif")))
        return dict(tarif=r, anlasilan=a, anlasilmayan=b)
    if yol == "ornek":
        r, a = tarif.ornekten(g["yol"].strip().strip('"'))
        return dict(tarif={k: v for k, v in r.items() if k in ("ornek_renk", "ornek_ad") or k != "cikti" and v != tarif.VARSAYILAN[k]}, anlasilan=a)
    if yol == "varsayilan":
        return dict(tarif=tarif.VARSAYILAN)
    if yol == "renkler":
        return dict(kareler={k: resim(v, 420) for k, v in film.renk_ornekleri(g["klasor"].strip().strip('"'), tam(g["tarif"]), int(g.get("sira", 0))).items()})
    if yol == "onizle":
        return dict(kareler=[dict(ad=n, once=resim(a), sonra=resim(b)) for n, a, b in film.onizleme(g["klasor"].strip().strip('"'), tam(g["tarif"]))])
    if yol == "tarifler":
        return dict(liste=sorted(p.stem for p in TARIF.glob("*.json")))
    if yol == "kaydet":
        tarif_yolu(g["ad"]).write_text(json.dumps(dict(metin=g.get("metin", ""), tarif=tam(g["tarif"])), ensure_ascii=False, indent=1), "utf8")
        return {}
    if yol == "ac":
        k = json.loads(tarif_yolu(g["ad"]).read_text("utf8"))
        return dict(metin=str(k.get("metin", "")), tarif=tam(k["tarif"]))
    if yol == "basla":
        isler = [dict(x, klasor=x["klasor"].strip().strip('"')) for x in g["isler"] if x["klasor"].strip()]
        r = tam(g["tarif"])
        if not isler:
            raise Hata("Önce bir klasör ekle.")
        if not any(r["cikti"].values()):
            raise Hata("En az bir teslim türü seç.")
        for x in isler:
            tara(x["klasor"])
        for m in g["muzik"]:
            if not Path(m).is_file():
                raise Hata(f"Müzik bulunamadı: {m}")
        with kilit:
            if durum["calisiyor"]:
                raise Hata("Zaten bir iş sürüyor.")
            iptal.clear()
            durum.update(calisiyor=True, asama="Başlıyor", oran=0, ayrinti="", hata="", sira=0, isler=[dict(klasor=x["klasor"], isim=x.get("isim", ""), durum="bekliyor") for x in isler])
        threading.Thread(target=calis, args=(isler, g["muzik"], r), daemon=True).start()
        return {}
    if yol == "durum":
        return durum
    if yol == "dur":
        iptal.set(); return {}
    if yol == "goster":
        k = next((x["sonuc"]["klasor"] for x in durum["isler"] if x.get("sonuc", {}).get("klasor") == g["klasor"]), None)
        if k:
            if os.name == "nt":
                os.startfile(k)
            else:
                subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", k])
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
        if self.path == "/baslik.ttf":
            return self.yolla(200, (KOK / "fontlar/greatvibes_GreatVibes-Regular.ttf").read_bytes(), "font/ttf")
        if self.path == "/simge.png":
            return self.yolla(200, (KOK / "simge.png").read_bytes(), "image/png")
        self.yolla(404, b"", "text/plain")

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
    threading.Thread(target=s.serve_forever, daemon=True).start()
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
            bekle = 600 if p is None else 130 if durum["isler"] or time.time() - basladi < 30 else 45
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
            for i, (ad, boy, hz) in enumerate((("hazırlık/a.mp4", "1920x1080", 50), ("hazırlık/b.mp4", "1080x1920", 25), ("nikâh/c ğ.mp4", "1920x1080", 25))):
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
            r, _, bos = tarif.yazidan("Film havası. Ağır çekim. Titremeyi azalt. 15 saniyelik uzun film. 8 saniyelik reels. Önce hazırlık, sonra nikâh. Videoları tek tek düzenle.")
            assert not bos, bos
            o = film.teslim(str(k), "Işıl & Ümit", "3 Mayıs 2026", [str(muz)], r, lambda *a: None)
            c = Path(o["klasor"])
            assert ozet() == once, "orijinaller değişti"
            assert o["foto"] == 2, o
            for f in ("Film (yatay).mp4", "Instagram/Klip (dikey).mp4"):
                assert (c / f).stat().st_size > 50000, f
            assert len(list((c / "Videolar").iterdir())) == 4, o
            assert len(film.renk_ornekleri(str(k), r)) == 7
            son.append(json.dumps(o, ensure_ascii=False))
            s = ThreadingHTTPServer(("127.0.0.1", 0), Istek); threading.Thread(target=s.serve_forever, daemon=True).start()
            a = f"http://127.0.0.1:{s.server_port}/"; ac = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            assert b"MeisterCut" in ac.open(a).read()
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
