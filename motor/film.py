"""Film: planlanan sahneleri renk, yazı, geçiş ve sesle birleştirir. Görüntü tek kez, kaynaktan doğrudan kodlanır."""
import json, math, os, shutil, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from . import dugun, foto, renk
from .ortam import FF, _GIZLI, ff, bilgi, tara, kareler, rgb_giris, pcm, iptal, Iptal, Hata

YAZI = Path(__file__).parent.parent / "fontlar"
KOD = ["-c:v", "libx264", "-preset", "medium", "-crf", "16", "-profile:v", "high"]
HIZLI = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24"]
ORTAK = ["-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
CIKIS = "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p"


def _odak(k, bas, sure):
    """Dikey kırpmada merkezin yatay konumu: yüzler, yoksa orta."""
    if k["tur"] == "foto":
        y = k["yuz"]
    else:
        f = k["pfps"]
        y = [q for l in k["yuz"][int(bas * f):int((bas + sure) * f) + 1] for q in l]
    if not y:
        return .5, .42
    a = np.array(y)
    return float(np.average(a[:, 0], weights=a[:, 2])), float(np.average(a[:, 1], weights=a[:, 2]))


def _cerceve(w, h, W, H, ox, oy):
    """Kaynağı hedef kareye oturtan süzgeç. Dikey kaynak yatay filme bulanık zeminle girer."""
    if w / h < W / H * .72:
        return None
    o = max(W / w, H / h)
    sw, sh = max(W, math.ceil(w * o / 2) * 2), max(H, math.ceil(h * o / 2) * 2)
    x, y = int(np.clip(ox * sw - W / 2, 0, sw - W)), int(np.clip(oy * sh - H * .42, 0, sh - H))
    return f"{sw}:{sh}", f"crop={W}:{H}:{x}:{y}"


def _foto_klip(s, W, H, fps, tmp, ad):
    """Fotoğraftan yumuşak yakınlaşmalı ara klip (neredeyse kayıpsız)."""
    k = s["k"]
    a, _ = foto.oku(k["yol"])
    if a.dtype != np.uint8:
        a = (a >> 8).astype(np.uint8)
    h, w = a.shape[:2]
    o = min(1, 2.2 * max(W / w, H / h))
    if o < 1:
        a = cv2.resize(a, None, fx=o, fy=o, interpolation=cv2.INTER_AREA); h, w = a.shape[:2]
    ox, oy = _odak(k, 0, 0)
    dar = w / h < W / H * .72
    if dar:
        z = cv2.resize(a, (W // 8, max(H // 8, h * (W // 8) // w)), interpolation=cv2.INTER_AREA)
        u = (z.shape[0] - H // 8) // 2
        zemin = cv2.resize(cv2.GaussianBlur(z[u:u + H // 8], (0, 0), W / 200), (W, H), interpolation=cv2.INTER_CUBIC)
        zemin = cv2.convertScaleAbs(zemin, alpha=.6)
    taban = (H / h) if dar else max(W / w, H / h)
    yon = 1 if s["no"] % 2 == 0 else -1
    cikis = Path(tmp) / f"{ad}.mkv"
    p = subprocess.Popen([FF, "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                          "-vf", CIKIS.replace("yuv420p", "yuv444p"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", "-colorspace", "bt709", str(cikis)],
                         stdin=subprocess.PIPE, **_GIZLI)
    try:
        for i in range(s["N"]):
            if iptal.is_set():
                raise Iptal()
            q = i / max(1, s["N"] - 1)
            z = taban * (1 + .07 * (q if yon > 0 else 1 - q))
            cx = w / 2 if dar else np.clip(ox * w, W / 2 / z, w - W / 2 / z)
            cy = h / 2 if dar else np.clip(oy * h, H / 2 / z, h - H / 2 / z)
            M = np.float32([[z, 0, W / 2 - cx * z], [0, z, H / 2 - cy * z]])
            if dar:
                f = cv2.warpAffine(a, M, (W, H), dst=zemin.copy(), flags=cv2.INTER_AREA if z < .6 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_TRANSPARENT)
            else:
                f = cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            p.stdin.write(f.tobytes())
    finally:
        p.stdin.close(); p.wait()
    if p.returncode:
        raise Hata("fotoğraf klibi yazılamadı")
    return cikis


# ---------- Yazılar ----------
STIL = {   # isim yazısı, kalınlık, boy; tarih yazısı
    "el": ("greatvibes_GreatVibes-Regular.ttf", None, 1.0), "klasik": ("cormorantgaramond_CormorantGaramond.ttf", 500, .86),
    "modern": ("jost.ttf", 300, .66), "italik": ("playfair-italik.ttf", 500, .74)}


def _font(ad, kal, boy):
    f = ImageFont.truetype(str(YAZI / ad), max(8, int(boy)))
    if kal:
        f.set_variation_by_axes([kal])
    return f


def _golgeli(im, W, H, guc=.5):
    a = im.getchannel("A").resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(H / 260)).resize((W, H)).point(lambda v: int(min(255, v * 1.2) * guc))
    z = Image.new("RGBA", (W, H), (0, 0, 0, 0)); z.putalpha(a)
    return Image.alpha_composite(z, im)


def yazi_katmanlari(stil, metin, alt, W, H, tmp, ad):
    """İsim ve tarih ayrı katman: önce isim, ardından tarih belirir."""
    dosya, kal, oran = STIL[stil]; son = []
    b = min(W * .13, H * .17) * oran; cy = H * (.56 if H > W else .54)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    satir = [metin]
    if H > W and " & " in metin and stil != "el":   # dikeyde isimler alt alta
        x, y = metin.split(" & ", 1); satir = [x, "&", y]
        b *= 1.25
    while b > 14 and max(d.textlength(t, font=_font(dosya, kal, b)) for t in satir) > W * .82:
        b *= .95
    f = _font(dosya, kal, b); ara = b * (1.02 if stil != "modern" else 1.2)
    y0 = cy - ara * (len(satir) - 1) / 2
    for i, t in enumerate(satir):
        d.text((W / 2, y0 + i * ara), t, font=_font(dosya, kal, b * .7) if t == "&" else f, fill=(255, 252, 246, 255), anchor="mm")
    if metin:
        _golgeli(im, W, H).save(Path(tmp) / f"{ad}0.png"); son.append(f"{ad}0.png")
    if alt:
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        g = _font("jost.ttf", 400, W * .046 if H > W else H * .04) if stil == "modern" else _font("cormorantgaramond_CormorantGaramond.ttf", 600, W * .06 if H > W else H * .052)
        ara2 = g.size * .24; en = sum(d.textlength(c, font=g) + ara2 for c in alt) - ara2
        y = y0 + (len(satir) - 1) * ara + (b * .82 if metin else 0); x = W / 2 - en / 2
        if stil in ("klasik", "italik") and metin:
            for s in (-1, 1):
                d.line([(W / 2 + s * (en / 2 + g.size), y), (W / 2 + s * (en / 2 + g.size * 3.4), y)], fill=(255, 252, 246, 190), width=max(1, H // 900))
        for c in alt:
            d.text((x, y), c, font=g, fill=(255, 252, 246, 240), anchor="lm"); x += d.textlength(c, font=g) + ara2
        _golgeli(im, W, H, .7).save(Path(tmp) / f"{ad}1.png"); son.append(f"{ad}1.png")
    return son


def _imza_karti(logo, W, H, yol):
    """Fotoğrafçının logosu: koyu logo açık zemine, açık logo koyu zemine oturur."""
    im = Image.open(logo).convert("RGBA"); a = np.asarray(im)
    if a[..., 3].min() > 250:
        zemin = tuple(int(v) for v in np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), 0)[:3])
    else:
        l = a[..., :3][a[..., 3] > 128]
        zemin = (14, 14, 16) if len(l) == 0 or (l @ renk.LUMA).mean() > 110 else (247, 245, 242)
    k = im.getbbox() if a[..., 3].min() > 250 else im.getchannel("A").getbbox()
    im = im.crop(k); o = min(W * .34 / im.width, H * .26 / im.height) * (1.5 if H > W else 1)
    im = im.resize((max(1, round(im.width * o)), max(1, round(im.height * o))), Image.LANCZOS)
    z = Image.new("RGBA", (W, H), (*zemin, 255)); z.alpha_composite(im, ((W - im.width) // 2, (H - im.height) // 2)); z.convert("RGB").save(yol)


def _isik(W, H, n, yol, no):
    """Işık sızması: sıcak ışık kareyi bir yandan diğerine yalar geçer."""
    w, h = W // 8, H // 8; y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= w; y /= h; kare = []
    yon = 1 if no % 2 else -1
    for i in range(n):
        q = (i + .5) / n; m = q * 1.7 - .35; m = m if yon > 0 else 1 - m; g = np.sin(np.pi * q) ** .8
        a = np.exp(-((x - m + (y - .5) * .35 * yon) / .30) ** 2) + .5 * np.exp(-(((x - m * .8 - .1) / .5) ** 2 + ((y - .25) / .6) ** 2))
        a = np.clip(a * g, 0, 1)[..., None]
        kare.append((np.clip(a ** np.array([.62, 1.15, 2.3], np.float32), 0, 1) * np.array([255, 226, 176], np.float32)).astype(np.uint8))
    ff(["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", 25, "-i", "-", "-c:v", "ffv1", yol], girdi=np.stack(kare).tobytes())


# ---------- Montaj ----------
def filmi_yap(plan, muz, r, W, H, fps, isim, tarih, hedef_dosya, tmp, havuz, adim, hizli=False, logo=""):
    tmp = Path(tempfile.mkdtemp(dir=tmp)); n = len(plan); fs = f"{fps:.6f}"; kod = [*(HIZLI if hizli else KOD), *ORTAK]
    acilis = r["yazi"] and bool(r["acilis"] or isim or tarih) and n > 0
    kapanis = r["yazi"] and bool(r["kapanis"] or isim) and n > 2
    ay = yazi_katmanlari(r["yazi_stil"], r["acilis"] or isim, tarih, W, H, tmp, "a") if acilis else []
    ky = yazi_katmanlari(r["yazi_stil"], r["kapanis"] or isim, isim if r["kapanis"] else "", W, H, tmp, "k") if kapanis else []
    gren = renk.gren_miktari(r)

    def hazirla(i):
        s = plan[i]; s["no"] = i; k = s["k"]
        renk.cube_yaz(tmp / f"r{i}.cube", k.get("duz_e") or k["duz"], r, havuz)
        s.pop("ara", None)
        if k["tur"] == "foto":
            s["ara"] = _foto_klip(s, W, H, fps, tmp, f"f{i}")
        elif r["sabitle"] and not hizli:
            sur = s["N"] / fps * s["hiz"] + .1; gir = ["-ss", f"{s['bas']:.4f}", "-t", f"{sur:.4f}", "-i", k["yol"], "-an"]
            hz = f"setpts=(PTS-STARTPTS)/{s['hiz']:.5f},fps={fs},"
            ff(gir + ["-vf", hz + f"vidstabdetect=shakiness=6:accuracy=12:fileformat=ascii:result=s{i}.trf", "-f", "null", "-"], cwd=tmp)
            ff(gir + ["-vf", hz + f"vidstabtransform=input=s{i}.trf:smoothing=18:optzoom=1:interpol=bicubic,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", f"s{i}.mkv"], cwd=tmp)
            s["ara"] = tmp / f"s{i}.mkv"

    def giris(s, a, b, j):
        """[a,b) karelerinin girişi ve süzgeci"""
        k = s["k"]; m = b - a
        ox, oy = _odak(k, s["bas"], s["N"] / fps * s["hiz"])
        if "ara" in s:
            b2 = dict(yol=str(s["ara"]), matris="bt709" if k["tur"] == "foto" else k["matris"], hdr=k.get("hdr"))
            w, h = (W, H) if k["tur"] == "foto" else (k["w"], k["h"])
            g, hiz = ["-ss", f"{a / fps:.5f}", "-t", f"{m / fps + .3:.5f}", "-i", str(s["ara"])], 1.0
        else:
            b2, w, h, hiz = k, k["w"], k["h"], s["hiz"]
            g = ["-ss", f"{s['bas'] + a / fps * hiz:.5f}", "-t", f"{m / fps * hiz + .3:.5f}", "-i", k["yol"]]
        on = f"[{j}:v:0]setpts=(PTS-STARTPTS)/{hiz:.5f},fps={fs},"
        lut = f"lut3d=file=r{s['no']}.cube:interp=tetrahedral"
        cc = _cerceve(w, h, W, H, ox, oy)
        if cc:
            z = on + rgb_giris(b2, cc[0]) + f",{cc[1]},{lut}"
        else:
            nw = round(w * H / h / 2) * 2
            z = (on + rgb_giris(b2, f"{nw}:{H}") + f",{lut},split[p{j}][q{j}];[p{j}]scale={W // 8}:-2,crop={W // 8}:{H // 8},gblur=sigma={W / 220:.1f},"
                 f"colorchannelmixer=rr=0.6:gg=0.6:bb=0.6,scale={W}:{H}:flags=bicubic,setsar=1[z{j}];[z{j}][q{j}]overlay=(W-w)/2:0:format=gbrp")
        return g, z + f",tpad=stop_mode=clone:stop_duration=3,trim=end_frame={m},setpts=PTS-STARTPTS"

    e = ([CIKIS] + (["vignette=a=PI/7"] if r["vinyet"] else []) + (["unsharp=5:5:0.45:5:5:0"] if r["keskin"] else [])
         + ([f"noise=c0s={max(1, round(gren * 9))}:c0f=t"] if gren else []))
    son_suz = ",".join(e)

    def yaz(no, m, gir, z):
        ff([*gir, "-filter_complex", z, "-map", "[o]", "-frames:v", m, "-r", fs, *kod, "-video_track_timescale", "90000", f"p{no}.mp4"], cwd=tmp)

    def govde(no, i):
        s = plan[i]; bas, bit = (plan[i - 1]["T"] if i else 0), s["N"] - s["T"]; m = bit - bas; sn = m / fps
        g, z = giris(s, bas, bit, 0); z += "," + son_suz; ek, j = [], 1
        for katman, bs in ((ay if i == 0 else [], .5), (ky if i == n - 1 else [], max(.1, sn * .15))):
            for q, png in enumerate(katman):
                st = bs + q * .55; ek += ["-loop", "1", "-framerate", fs, "-t", f"{sn + .2:.3f}", "-i", png]
                cik = f",fade=out:st={max(st + 1, sn - .9):.3f}:d=0.7:alpha=1" if i == 0 else ""
                z += f"[v{j}];[{j}:v]format=rgba,fade=in:st={st:.3f}:d=0.9:alpha=1{cik}[t{j}];[v{j}][t{j}]overlay=0:'{H * .014:.1f}*pow(1-min(1,max(0,(t-{st:.3f})/1.5)),3)':format=yuv420:eof_action=repeat"; j += 1
        if i == 0: z += ",fade=in:st=0:d=0.7"
        if i == n - 1: z += f",fade=out:st={max(0, sn - 1.1):.3f}:d=1.1"
        yaz(no, m, [*g, *ek], z + ",format=yuv420p[o]")

    def gecis(no, i):
        s = plan[i]; T = s["T"]; g1, z1 = giris(s, s["N"] - T, s["N"], 0); g2, z2 = giris(plan[i + 1], 0, T, 1); ek = []
        # xfade son karede tam B'ye varır; süreyi bir kare uzun tutmak ek yerini pürüzsüz yapar
        z = f"{z1},{CIKIS}[a];{z2},{CIKIS}[b];[a]settb=1/90000[a1];[b]settb=1/90000[b1];[a1][b1]xfade=transition={'fade' if s['gec'] == 'isik' else s['gec']}:duration={T / fps:.5f}:offset=0"
        if s["gec"] == "isik":
            _isik(W, H, T, tmp / f"i{i}.mkv", i); ek = ["-i", f"i{i}.mkv"]
            z += f",format=gbrp[x];[2:v]setpts=N/{fs}/TB,fps={fs},scale={W}:{H}:flags=bicubic,format=gbrp[y];[x][y]blend=all_mode=screen:shortest=1"
        yaz(no, T, [*g1, *g2, *ek], z + f",{son_suz},format=yuv420p[o]")

    isler, boy = [], []
    for i, s in enumerate(plan):
        isler.append((govde, i)); boy.append(s["N"] - s["T"] - (plan[i - 1]["T"] if i else 0))
        if s["T"]:
            isler.append((gecis, i)); boy.append(s["T"])
    if logo:
        m = round(2.8 * fps); _imza_karti(logo, W, H, tmp / "logo.png")
        isler.append((lambda no, i: yaz(no, m, ["-loop", "1", "-framerate", fs, "-t", "3.2", "-i", "logo.png"],
                                       f"[0:v]{CIKIS},setsar=1,fade=in:st=0.1:d=0.7,fade=out:st=2.1:d=0.6,format=yuv420p[o]"), 0)); boy.append(m)
    bitti = [0]
    def yap(f, *a):
        if iptal.is_set():
            raise Iptal()
        f(*a); bitti[0] += 1
    with ThreadPoolExecutor(max(1, min(4, (os.cpu_count() or 2) // (2 if hizli else 4)))) as h:
        for liste in ([(hazirla, i) for i in range(n)], [(f, no, i) for no, (f, i) in enumerate(isler)]):
            bek = [h.submit(yap, *x) for x in liste]
            try:
                for b in bek:
                    b.result(); adim(min(1, bitti[0] / (n + len(isler) + 1)))
            except BaseException:
                for b in bek:
                    b.cancel()
                raise
    (tmp / "liste.txt").write_text("".join(f"file 'p{i}.mp4'\nduration {m / fps:.7f}\n" for i, m in enumerate(boy)))
    sesler(plan, muz, r, fps, sum(boy) / fps, 2.8 if logo else 0, tmp)
    ff(["-f", "concat", "-safe", "0", "-i", "liste.txt", "-i", "ses.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k",
        "-movflags", "+faststart", hedef_dosya], cwd=tmp)
    shutil.rmtree(tmp, ignore_errors=True)
    return sum(boy) / fps


# ---------- Ses ----------
def _rampa(n, a, b):
    z = np.ones(n, np.float32); a, b = min(a, n // 2), min(b, n // 2)
    if a: z[:a] = np.sin(np.linspace(0, np.pi / 2, a))
    if b: z[-b:] = np.minimum(z[-b:], np.cos(np.linspace(0, np.pi / 2, b)))
    return z[:, None]


def sesler(plan, muz, r, fps, sure, kart, tmp):
    """Müzik önde; seçilen konuşmalarda müzik geri çekilir, söz temizlenip öne alınır."""
    hz = 48000; n = int(sure * hz); x = np.zeros((n, 2), np.float32)
    t = 0.0
    for i, s in enumerate(plan):
        k, L = s["k"], s["N"] / fps
        if k.get("ses") and k["tur"] == "video" and (s["soz"] or r["ortam"] or not muz):
            a = pcm(k["yol"], hz, 2, s["bas"], L * s["hiz"], s["hiz"], "highpass=f=90,afftdn=nr=10:nf=-32" if s["soz"] else "")
            p = int(t * hz); a = a[: n - p]
            if len(a) > hz // 5:
                g = np.sqrt((a ** 2).mean()) + 1e-6
                if s["soz"]:   # sessiz aralar değil, konuşulan yerler ölçü alınır
                    b = hz // 10; q = np.sqrt((a[: len(a) // b * b] ** 2).mean(1).reshape(-1, b).mean(1)); g = np.percentile(q, 75) + 1e-6
                a = a * min(12 if s["soz"] else 4, (.15 if s["soz"] else .09 if not muz else .02) / g)
                e1 = max(int((plan[i - 1]["T"] if i else 0) / fps * hz), int(.12 * hz)); e2 = max(int(s["T"] / fps * hz), int(.12 * hz))
                x[p:p + len(a)] += np.clip(a, -.95, .95) * _rampa(len(a), e1, e2)
        t += (s["N"] - s["T"]) / fps
    if muz:
        mz = np.zeros((n, 2), np.float32); g = 2 * hz
        for i, (yol, o, p) in enumerate(muz):
            p = int(p * hz)
            if p >= n: break
            a = pcm(yol, hz, 2, o)[: n - p]
            a = a * (.13 / (np.sqrt((a ** 2).mean()) + 1e-6))
            mz[p:p + len(a)] += a * _rampa(len(a), g if i else int(.05 * hz if o < .1 else 1.2 * hz), g if p + len(a) < n else 0)
        zs = np.arange(0, n, 480) / hz; zarf = np.ones(len(zs))
        for s in plan:
            if s["soz"]:
                a, b = s["t"], s["t"] + s["N"] / fps
                zarf = np.minimum(zarf, np.interp(zs, [a - .5, a + .3, b - .5, b + .9], [1, .13, .13, 1]))
        mz *= np.repeat(zarf, 480)[:n, None].astype(np.float32)
        x += mz
    x *= _rampa(n, int(.05 * hz), int((1.8 + kart * .8) * hz))
    ff(["-f", "f32le", "-ar", hz, "-ac", 2, "-i", "-", "-c:a", "pcm_f32le", "ham.wav"], cwd=tmp, girdi=x.tobytes())
    af = "anull"
    if np.abs(x).max() > 1e-3:   # önce ölç, sonra tek kazançla getir: müzikle söz arasındaki denge bozulmaz
        c = subprocess.run([FF, "-hide_banner", "-i", "ham.wav", "-af", "loudnorm=print_format=json", "-f", "null", "-"], cwd=tmp, capture_output=True, stdin=subprocess.DEVNULL, **_GIZLI).stderr.decode("utf8", "replace")
        try:
            i = float(json.loads(c[c.rindex("{"):c.rindex("}") + 1])["input_i"]); af = f"volume={min(20, max(-20, -14.5 - i)):.2f}dB,alimiter=limit=0.84:level=false:attack=4:release=80"
        except (ValueError, KeyError):
            pass
    ff(["-i", "ham.wav", "-af", af, "-ar", hz, "-c:a", "pcm_s24le", "ses.wav"], cwd=tmp)


def tek_video(b, r, hedef, tmp, havuz):
    """Videoyu baştan sona, kendi boyutu ve sesiyle düzenler."""
    renk.cube_yaz(Path(tmp) / "t.cube", b["duz"], r, havuz)
    w, h = b["w"] // 2 * 2, b["h"] // 2 * 2
    vf = ""
    if r["sabitle"]:
        ff(["-i", b["yol"], "-an", "-vf", "vidstabdetect=shakiness=6:accuracy=12:fileformat=ascii:result=t.trf", "-f", "null", "-"], cwd=tmp)
        vf = "vidstabtransform=input=t.trf:smoothing=18:optzoom=1:interpol=bicubic,"
    vf += rgb_giris(b, f"{w}:{h}") + ",lut3d=file=t.cube:interp=tetrahedral," + CIKIS
    if r["vinyet"]: vf += ",vignette=a=PI/7"
    if r["keskin"]: vf += ",unsharp=5:5:0.45:5:5:0"
    if renk.gren_miktari(r): vf += f",noise=c0s={max(1, round(renk.gren_miktari(r) * 9))}:c0f=t"
    ff(["-i", b["yol"], "-map", "0:v:0", "-map", "0:a:0?", "-vf", vf + ",format=yuv420p", *KOD, "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", hedef], cwd=tmp)


def _havuz(r, ornekler):
    return renk.havuz_istatistigi(ornekler) if r.get("ornek_renk") and ornekler else None


def foto_ornekleri(yollar, azami=24):
    o = []
    for y in yollar[:: max(1, math.ceil(len(yollar) / azami))]:
        try:
            a, _ = foto.oku(y)
        except Exception:
            continue
        k = cv2.resize(a, (320, max(2, 320 * a.shape[0] // a.shape[1])), interpolation=cv2.INTER_AREA)
        k = k if k.dtype == np.uint8 else (k >> 8).astype(np.uint8)
        o.append((k, renk.dengele(k)))
    return o


# ---------- Teslim ----------
def kare_hizi(klip):
    f = [round(k["fps"], 3) for k in klip] or [25.0]; fps = max(set(f), key=f.count)
    while fps > 31:   # 50/60 kare çekim, akıcı ağır çekim için 25/30'a iner
        fps /= 2
    return {23.98: 24000 / 1001, 23.976: 24000 / 1001, 29.97: 30000 / 1001}.get(round(fps, 3), fps)


def foto_oku(y):
    """Filmde kullanılacak fotoğrafın bilgisi"""
    a, _ = foto.oku(y); z = min(1, 640 / max(a.shape))
    q = cv2.resize(a, None, fx=z, fy=z, interpolation=cv2.INTER_AREA); q = q if q.dtype == np.uint8 else (q >> 8).astype(np.uint8)
    return dict(tur="foto", yol=y, w=a.shape[1], h=a.shape[0], yuz=foto.yuzler(q), duz=renk.dengele(q), ornek=cv2.resize(q, (160, 107))[None], iz=cv2.resize(q, (12, 8), interpolation=cv2.INTER_AREA), sure=1e9, fps=25, ses=False)


TUR = {"film": ("Düğün filmi", "Düğün filmi.mp4"), "klip": ("Instagram klibi", "Instagram/Klip.mp4"), "hikaye": ("Hikâye", "Instagram/Hikâye.mp4")}


def hazirlik(p, r, onbellek, bildir, u0, u1):
    """Projedeki çekimleri (saklanan incelemeden) okur, bölümlere dizer."""
    hep = [y for b in p["bolumler"] for y in b["klip"]]; nerede, notlar = {}, []
    for i, y in enumerate(hep):
        bildir("Çekimler okunuyor", u0 + (u1 - u0) * i / len(hep), Path(y).name)
        try:
            nerede[y] = foto_oku(y) if y in p.get("fotolar_filmde", []) else dugun.incele(y, onbellek)
        except (Hata, OSError) as e:
            notlar.append(f"{Path(y).name} atlandı: {str(e)[:120]}")
    bl = [(b["ad"], [nerede[y] for y in b["klip"] if y in nerede]) for b in p["bolumler"]]
    dugun.renkleri_esle([l for _, l in bl])
    return bl, notlar


def bir_film(p, bl, r, tur, hedef, tmp, havuz, adim, hizli=False):
    klip = [k for _, l in bl for k in l if k["tur"] == "video"]; fps = kare_hizi(klip)
    if tur == "film":
        ya = [k["h"] for k in klip if k["w"] > k["h"]]; hh = max(set(ya), key=ya.count) if ya else 1080
        H = 2160 if hh >= 2000 else 1440 if hh >= 1440 else 1080; W = H * 16 // 9
    else:
        W, H = 1080, 1920
    if hizli:
        W, H = (960, 540) if tur == "film" else (540, 960)
    baslik = r["yazi"] and bool(p["isim"] or p["tarih"] or r["acilis"])
    plan, muz, notlar = dugun.planla(bl, p["ayar"], r, tur, fps, p["muzik"], baslik)
    if tur != "film" and any(k["h"] < 1600 and k["w"] > k["h"] for k in klip):
        notlar.append("Dikey videolar: 4K olmayan yatay çekimler dikeye kırpılırken büyütülür ve biraz yumuşar.")
    logo = r["logo"] if r["logo"] and tur != "hikaye" and Path(r["logo"]).is_file() else ""
    sn = filmi_yap(plan, muz, r, W, H, fps, p["isim"], p["tarih"], hedef, tmp, havuz, adim, hizli, logo)
    return dict(sn=sn, W=W, H=H, sahne=len(plan), plan=[dict(yol=s["k"]["yol"], bolum=s["bolum"], t=s["t"], soz=s["soz"]) for s in plan]), notlar


def onizle(p, r, tur, onbellek, hedef, bildir):
    tmp = Path(tempfile.mkdtemp(prefix="meistercut_"))
    try:
        bl, n1 = hazirlik(p, r, onbellek, bildir, 0, .1)
        havuz = _havuz(r, [(k["ornek"], k["duz"]) for _, l in bl for k in l])
        o, n2 = bir_film(p, bl, r, tur, hedef, tmp, havuz, lambda q: bildir("Önizleme hazırlanıyor", .1 + .9 * q, f"%{int(q * 100)}"), True)
        return {**o, "notlar": n1 + n2}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def teslim(p, r, onbellek, bildir):
    """Tek tuş: düğün filmi, Instagram klibi, hikâye ve düzenlenmiş fotoğraflar."""
    kok = Path(p["klasor"]).resolve(); s = tara(kok); notlar = []; c = r["cikti"]
    iz = {f: (os.path.getsize(f), os.path.getmtime(f)) for f in s["foto"] + s["video"]}
    i = 1
    while (cik := kok.parent / f"{kok.name} - TESLIM{'' if i == 1 else f' {i}'}").exists():
        i += 1
    if shutil.disk_usage(kok.parent).free < 3 * 1024 ** 3:
        raise Hata("Diskte 3 GB'tan az boş yer var. Biraz yer açıp yeniden dene.")
    try:
        cik.mkdir()
    except OSError:
        raise Hata(f"Buraya yazma izni yok: {kok.parent}. Çekim klasörünü başka bir yere taşıyıp yeniden dene.")
    tmp = Path(tempfile.mkdtemp(prefix="meistercut_")); ozet = dict(klasor=str(cik), foto=0, dosyalar=[])
    try:
        bl, n1 = hazirlik(p, r, onbellek, bildir, 0, .05); notlar += n1
        klip = [k for _, l in bl for k in l if k["tur"] == "video"]; turler = [t for t in TUR if c[t] and any(l for _, l in bl)]
        ornek = foto_ornekleri(s["foto"]) if r.get("ornek_renk") else []
        havuz = _havuz(r, ornek + [(k["ornek"], k["duz"]) for k in klip])
        agir = {"film": 6, "klip": 2, "hikaye": 1}; pay = {t: agir[t] for t in turler}
        if c["foto"] and s["foto"]: pay["foto"] = max(1, min(6, len(s["foto"]) / 60))
        if c["tek"] and klip: pay["tek"] = 4
        u, birim = .05, .95 / max(1, sum(pay.values()))
        for t in turler:
            ad, dosya = TUR[t]; hd = cik / dosya; hd.parent.mkdir(exist_ok=True)
            o, n2 = bir_film(p, bl, r, t, hd, tmp, havuz, lambda q, u=u, t=t, ad=ad: bildir(f"{ad} hazırlanıyor", u + birim * pay[t] * q, f"%{int(q * 100)}"))
            notlar += n2; u += birim * pay[t]
            ozet["dosyalar"].append(f"{ad}: {int(o['sn'] // 60)}:{int(o['sn'] % 60):02d}, {o['W']}×{o['H']}, {o['sahne']} sahne")
        if "foto" in pay:
            (cik / "Fotoğraflar").mkdir(); (cik / "Instagram" / "Fotoğraflar").mkdir(parents=True, exist_ok=True)
            for j, y in enumerate(s["foto"]):
                bildir("Fotoğraflar düzenleniyor", u + birim * pay["foto"] * j / len(s["foto"]), f"{j + 1}/{len(s['foto'])}  {Path(y).name}")
                try:
                    a, ex = foto.oku(y); a = foto.isle(a, r, tmp, havuz)
                    g = Path(y).relative_to(kok).with_suffix(".jpg"); hd = cik / "Fotoğraflar" / g; n = 2
                    while hd.exists():
                        hd = hd.with_name(f"{g.stem}_{n}.jpg"); n += 1
                    hd.parent.mkdir(parents=True, exist_ok=True); foto.kaydet(a, hd, ex)
                    foto.kaydet(foto.instagram(a), cik / "Instagram" / "Fotoğraflar" / ("_".join(hd.relative_to(cik / "Fotoğraflar").parts)), kalite=95)
                    ozet["foto"] += 1
                except Iptal:
                    raise
                except Exception as e:
                    notlar.append(f"{Path(y).name} atlandı: {str(e)[:120]}")
            u += birim * pay["foto"]
        if "tek" in pay:
            (cik / "Videolar").mkdir()
            for j, k in enumerate(klip):
                bildir("Videolar tek tek düzenleniyor", u + birim * pay["tek"] * j / len(klip), f"{j + 1}/{len(klip)}  {Path(k['yol']).name}")
                tek_video({**k, "duz": k.get("duz_e") or k["duz"]}, r, cik / "Videolar" / ("_".join(Path(k["yol"]).relative_to(kok).with_suffix(".mp4").parts)), tmp, havuz)
            ozet["dosyalar"].append(f"Tek tek videolar: {len(klip)} adet")
        if any(not os.path.exists(f) or (os.path.getsize(f), os.path.getmtime(f)) != v for f, v in iz.items()):
            notlar.append("DİKKAT: Çalışma sırasında kaynak klasördeki bazı dosyalar değişti.")
        ozet["notlar"] = list(dict.fromkeys(notlar))
        return ozet
    except BaseException:
        if not any(x.is_file() for x in cik.rglob("*")):
            shutil.rmtree(cik, ignore_errors=True)
        raise
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def renk_ornekleri(klasor, r, sira=0):
    """Çekimden tek kare, bütün renk görünümleriyle: seçim kelimeyle değil gözle yapılır."""
    s = tara(klasor); tmp = tempfile.mkdtemp(prefix="meistercut_")
    hep = s["foto"] or s["video"]
    if not hep:
        raise Hata("Bu klasörde fotoğraf veya video bulunamadı.")
    adim = max(1, len(hep) // 6); hep = hep[adim // 2::adim][:6]
    def kare(y):
        if y in s["video"]:
            b = bilgi(y)
            if not b["video"]:
                raise Hata(f"{Path(y).name} okunamadı.")
            a = kareler(b, 1, min(720, b["w"] // 2 * 2), b["sure"] * .4, 1.5)
            if not len(a):
                raise Hata(f"{Path(y).name} okunamadı.")
            return a[0]
        a, _ = foto.oku(y); o = min(1, 720 / max(a.shape))
        a = cv2.resize(a, None, fx=o, fy=o, interpolation=cv2.INTER_AREA)
        return a if a.dtype == np.uint8 else (a >> 8).astype(np.uint8)
    try:
        a = kare(hep[sira % len(hep)]); d = renk.dengele(a)
        son = {g: foto.isle(a, {**r, "gorunum": g, "guc": 1.0, "ornek_renk": None}, tmp, None, d) for g in renk.GORUNUM}
        if r.get("ornek_renk"):
            son["ornek"] = foto.isle(a, r, tmp, _havuz(r, foto_ornekleri(s["foto"], 8) + [(a, d)]), d)
        return son
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
