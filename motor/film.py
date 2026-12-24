"""Film: iyi anları seçer, müziğe dizer, renk/yazı/geçiş ekler. Görüntü tek kez, kaynaktan doğrudan kodlanır."""
import math, shutil, tempfile, time, re, os
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from . import renk, foto, muzik as ritim
from .ortam import ff, bilgi, tara, kareler, rgb_giris, pcm, iptal, Iptal, Hata, RAW
from .tarif import sade

YAZI = Path(__file__).parent.parent / "fontlar"
KOD = ["-c:v", "libx264", "-preset", "medium", "-crf", "16", "-profile:v", "high", "-pix_fmt", "yuv420p",
       "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
CIKIS = "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p"


def incele(b):
    """Videonun küçük halini izler: netlik, titreme, ışık, yüz -> saniye başına puan."""
    uzun = b["sure"] > 150
    fps = 1 if uzun else 4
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
    yv = np.array([min(1, len(y)) + min(.6, sum(f[2] for f in y) * 2) for y in yuz])
    puan = .8 * net / (np.percentile(net, 90) + 1e-3) + .35 * np.log1p(net) / 6 + .8 * yv + .25 * np.minimum(har, 8) / 8 - .5 * np.minimum(titre, 12) / 12
    puan -= 1.5 * ((ort < 14) | (ort > 243))
    # İlk/son yarım saniyede kamera genelde oynar
    m = max(1, int(fps * .5))
    if len(puan) > 6 * m:
        puan[:m] -= .5; puan[-m:] -= .5
    b.update(puan=puan, pfps=fps, yuz=yuz, ornek=k[:: max(1, len(k) // 6)][:8], duz=renk.dengele(k[:: max(1, len(k) // 12)]))
    return b


def _pencereler(b, W, azami):
    """Bir videodan üst üste binmeyen en iyi anlar: (puan, başlangıç)"""
    f, n = b["pfps"], len(b["puan"])
    w = max(1, min(n, round(W * f)))
    c = np.convolve(b["puan"], np.ones(w) / w, "valid")
    son = []
    while len(son) < azami and len(c) and c.max() > -1e8:
        i = int(np.argmax(c)); son.append((float(c[i]), i / f))
        c[max(0, i - w):i + w] = -1e9
    return son


def _akis_sira(yol, kok, akis):
    s = sade(str(Path(yol).relative_to(kok)))
    for i, a in enumerate(akis):
        a = sade(a)
        if any(len(p) > 2 and p[:6] in s for p in a.split()) or a in s:
            return i
    return len(akis)


def planla(klipler, fotolar, r, hedef, sahne, vurus, fps, dikey, yazi_var):
    """Sahne listesi üretir: her biri kaynak, başlangıç, kare sayısı, hız."""
    W = sahne * 1.5 + 1
    n = max(2, round(hedef / sahne))
    kay = list(klipler)
    aday = []
    grup = [kay[round(i * len(kay) / n):round((i + 1) * len(kay) / n)] for i in range(n)] if len(kay) > n else [[k] for k in kay]
    if len(kay) > n:
        for g in grup:
            e = max(((*_pencereler(k, W, 1)[0], k) for k in g), key=lambda x: x[0])
            aday.append((e[0], e[1], e[2]))
    else:
        yedek = []
        for k in kay:
            p = _pencereler(k, W, max(1, int(k["sure"] / W)))
            aday.append((*p[0], k)); yedek += [(q - .15 * i, s, k) for i, (q, s) in enumerate(p[1:], 1)]
        yedek.sort(key=lambda x: -x[0]); aday += yedek[:max(0, n - len(aday))]
    if fotolar and (r["filmde_foto"] or len(aday) < n):
        yer = min(len(fotolar), max(n - len(aday), n // 5 if r["filmde_foto"] else 0))
        if len(aday) + yer > n and aday:
            aday = sorted(aday, key=lambda x: -x[0])[:max(1, n - yer)]
        for i in range(yer):
            aday.append((0, 0.0, fotolar[int(i * len(fotolar) / yer)]))
    aday.sort(key=lambda x: (x[2]["sira"], x[1]))
    # Süreler: her kesme en yakın müzik vuruşuna
    T = {"kesme": 0, "yumusak": .5 if not dikey else .3, "siyah": .8, "beyaz": .5}[r["gecis"]]
    T = round(min(T, sahne / 4) * fps)
    plan, t = [], 0.0
    v = np.array(vurus) if len(vurus) else None
    for i, (_, s, k) in enumerate(aday):
        if t >= hedef - sahne * .3 and i > 0:
            break
        son = i == len(aday) - 1 or t + sahne >= hedef - sahne * .3
        hiz = 1.0
        if r["agir"] and k["tur"] == "video" and k["fps"] >= fps * 1.6:
            hiz = max(.5, fps / k["fps"])
        dolu = 1e9 if k["tur"] == "foto" else k["sure"] / hiz - .1
        ist = max(sahne, (3.8 if dikey else 5.0) if yazi_var and i == 0 else 0, 3.0 if son and yazi_var else 0)
        bit = t + min(ist, dolu - T / fps)
        if v is not None and not son:
            u = v[(v > t + max(.7, 2 * T / fps)) & (v < t + dolu - T / fps)]
            if len(u):
                bit = float(u[np.argmin(np.abs(u - bit))])
        N = max(round(bit * fps) - round(t * fps), 2 * T + 2, 6) + (0 if son else T)
        if k["tur"] == "video":
            s = float(np.clip(s, 0, max(0, k["sure"] - N / fps * hiz - .05)))
        plan.append(dict(k=k, bas=s, N=N, hiz=hiz)); t += (N - (0 if son else T)) / fps
        if son:
            break
    # Aynı videodan art arda gelen sahneler çakışmasın
    for a, b in zip(plan, plan[1:]):
        if a["k"] is b["k"] and a["k"]["tur"] == "video":
            b["bas"] = float(np.clip(a["bas"] + a["N"] / fps * a["hiz"], b["bas"], max(b["bas"], b["k"]["sure"] - b["N"] / fps * b["hiz"] - .05)))
    return plan, T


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
    kare = []
    cikis = Path(tmp) / f"{ad}.mkv"
    import subprocess
    from .ortam import FF, _GIZLI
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


def _yazi_png(metin, alt, W, H, yol):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    b = min(W * .13, H * .17)
    while True:
        f = ImageFont.truetype(str(YAZI / "greatvibes_GreatVibes-Regular.ttf"), int(b))
        if d.textlength(metin, font=f) <= W * .82 or b < 24:
            break
        b *= .94
    cy = H * .6
    if metin:
        d.text((W / 2, cy), metin, font=f, fill=(255, 252, 246, 255), anchor="mm")
    if alt:
        g = ImageFont.truetype(str(YAZI / "cormorantgaramond_CormorantGaramond.ttf"), int(min(W * .042, H * .055)))
        g.set_variation_by_axes([500])
        alt = alt.replace("i", "İ").upper() if re.search("[ığşçİ]|ocak|mart|nisan|haziran|temmuz|eylül|ekim|kasım|aralık|mayıs|ağustos|şubat", alt.lower()) else alt.upper()
        ara = g.size * .22
        en = sum(d.textlength(c, font=g) + ara for c in alt) - ara
        x, y = W / 2 - en / 2, cy + (b * .78 if metin else 0)
        for c in alt:
            d.text((x, y), c, font=g, fill=(255, 252, 246, 235), anchor="lm"); x += d.textlength(c, font=g) + ara
    a = im.getchannel("A").resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(H / 300)).resize((W, H)).point(lambda v: int(min(255, v * 1.1) * .55))
    z = Image.new("RGBA", (W, H), (0, 0, 0, 0)); z.putalpha(a.point(lambda v: min(255, v + 42)))   # görüntü hafif kararır, yazı okunur
    Image.alpha_composite(z, im).save(yol)


def filmi_yap(plan, T, r, W, H, fps, muz, isim, tarih, hedef_dosya, tmp, havuz, adim):
    tmp = Path(tempfile.mkdtemp(dir=tmp)); n = len(plan)
    fs = f"{fps:.6f}"
    for i, s in enumerate(plan):
        s["no"] = i
        d = s["k"]["duz"]
        renk.cube_yaz(tmp / f"r{i}.cube", d, r, havuz)
        if s["k"]["tur"] == "foto":
            s["ara"] = _foto_klip(s, W, H, fps, tmp, f"f{i}")
        elif r["sabitle"]:
            k = s["k"]; sur = s["N"] / fps * s["hiz"] + .1
            gir = ["-ss", f"{s['bas']:.4f}", "-t", f"{sur:.4f}", "-i", k["yol"], "-an"]
            hz = f"setpts=(PTS-STARTPTS)/{s['hiz']:.5f},fps={fs},"
            ff(gir + ["-vf", hz + f"vidstabdetect=shakiness=6:accuracy=12:fileformat=ascii:result=s{i}.trf", "-f", "null", "-"], cwd=tmp)
            ff(gir + ["-vf", hz + f"vidstabtransform=input=s{i}.trf:smoothing=18:optzoom=1:interpol=bicubic,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", f"s{i}.mkv"], cwd=tmp)
            s["ara"] = tmp / f"s{i}.mkv"
    yz = r["yazi"]
    ust = r["acilis"] or isim
    acilis, kapanis = yz and bool(ust or tarih), yz and bool(r["kapanis"] or isim)
    if acilis:
        _yazi_png(ust, tarih, W, H, tmp / "a.png")
    if kapanis:
        _yazi_png(r["kapanis"] or isim, isim if r["kapanis"] else "", W, H, tmp / "k.png")
    gren = renk.gren_miktari(r)

    def giris(s, a, b, j):
        """[a,b) karelerinin girişi ve süzgeci"""
        k = s["k"]
        m = b - a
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

    def son_suz(boy, no):
        e = [CIKIS]
        if r["vinyet"]:
            e.append("vignette=a=PI/7")
        if r["keskin"]:
            e.append("unsharp=5:5:0.45:5:5:0")
        if gren:
            e.append(f"noise=c0s={max(1, round(gren * 9))}:c0f=t")
        return ",".join(e)

    parca = []
    toplam = 2 * n - 1 if T else n
    for i, s in enumerate(plan):
        bas, bit = (T if i else 0), s["N"] - (T if i < n - 1 else 0)
        m = bit - bas
        g, z = giris(s, bas, bit, 0)
        z += "," + son_suz(m, i)
        ek = []
        sn = m / fps
        if i == 0 and acilis:
            ek = ["-loop", "1", "-framerate", fs, "-t", f"{sn + .2:.3f}", "-i", "a.png"]
            z += f"[v];[1:v]format=rgba,fade=in:st=0.5:d=0.8:alpha=1,fade=out:st={max(1.6, sn - .9):.3f}:d=0.7:alpha=1[t];[v][t]overlay=0:0:format=yuv420:eof_action=repeat"
        if i == n - 1 and kapanis and n > 1:
            ek = ["-loop", "1", "-framerate", fs, "-t", f"{sn + .2:.3f}", "-i", "k.png"]
            z += f"[v];[1:v]format=rgba,fade=in:st={max(.1, sn * .2):.3f}:d=0.7:alpha=1[t];[v][t]overlay=0:0:format=yuv420:eof_action=repeat"
        if i == 0:
            z += ",fade=in:st=0:d=0.6"
        if i == n - 1:
            z += f",fade=out:st={max(0, sn - 1):.3f}:d=1"
        z += ",format=yuv420p[o]"
        ff([*g, *ek, "-filter_complex", z, "-map", "[o]", "-frames:v", m, "-r", fs, *KOD, "-video_track_timescale", "90000", f"p{len(parca)}.mp4"], cwd=tmp)
        parca.append(m); adim(len(parca) / (toplam + 1))
        if T and i < n - 1:
            g1, z1 = giris(s, s["N"] - T, s["N"], 0)
            g2, z2 = giris(plan[i + 1], 0, T, 1)
            tur = {"yumusak": "fade", "siyah": "fadeblack", "beyaz": "fadewhite"}[r["gecis"]]
            # xfade son karede tam B'ye varır; süreyi bir kare uzun tutmak ek yerini pürüzsüz yapar
            z = f"{z1},{CIKIS}[a];{z2},{CIKIS}[b];[a]settb=1/90000[a1];[b]settb=1/90000[b1];[a1][b1]xfade=transition={tur}:duration={T / fps:.5f}:offset=0,{son_suz(T, i)},format=yuv420p[o]"
            ff([*g1, *g2, "-filter_complex", z, "-map", "[o]", "-frames:v", T, "-r", fs, *KOD, "-video_track_timescale", "90000", f"p{len(parca)}.mp4"], cwd=tmp)
            parca.append(T); adim(len(parca) / (toplam + 1))
    (tmp / "liste.txt").write_text("".join(f"file 'p{i}.mp4'\nduration {m / fps:.7f}\n" for i, m in enumerate(parca)))
    sesler(plan, T, r, fps, muz, sum(parca) / fps, tmp)
    ff(["-f", "concat", "-safe", "0", "-i", "liste.txt", "-i", "ses.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k",
        "-movflags", "+faststart", hedef_dosya], cwd=tmp)
    shutil.rmtree(tmp, ignore_errors=True)
    return sum(parca) / fps


def _rampa(n, a, b):
    z = np.ones(n, np.float32)
    a, b = min(a, n // 2), min(b, n // 2)
    if a: z[:a] = np.sin(np.linspace(0, np.pi / 2, a))
    if b: z[-b:] = np.minimum(z[-b:], np.cos(np.linspace(0, np.pi / 2, b)))
    return z[:, None]


def sesler(plan, T, r, fps, muz, sure, tmp):
    hz = 48000; n = int(sure * hz)
    ort, mz = np.zeros((n, 2), np.float32), np.zeros((n, 2), np.float32)
    ses = r["ses"] if muz else "acik"
    if ses != "yok":
        t = 0
        for s in plan:
            k = s["k"]
            if k.get("ses") and (s["hiz"] > .99 or ses == "kisik"):
                a = pcm(k["yol"], hz, 2, s["bas"], s["N"] / fps * s["hiz"], s["hiz"])
                p = int(t / fps * hz); a = a[: n - p]
                e = max(int(T / fps * hz), int(.04 * hz))
                ort[p:p + len(a)] += a * _rampa(len(a), e, e)
            t += s["N"] - T
        sv = np.sqrt((ort ** 2).mean()) + 1e-6
        ort *= min(4, .09 / sv)
    if muz:
        p = 0; i = 0
        while p < n:
            a = pcm(muz[i % len(muz)], hz, 2); i += 1
            if len(a) < hz:
                break
            g = int(2 * hz)
            a = a[: n - p]
            mz[p:p + len(a)] += a * _rampa(len(a), 0 if p == 0 else g, g if p + len(a) < n else 0)
            p += max(len(a) - g, hz)
            if p + g >= n:
                break
        mz *= .12 / (np.sqrt((mz ** 2).mean()) + 1e-6)
        if ses == "acik":   # konuşma varken müzik geri çekilir
            b = hz // 10
            e = np.sqrt(np.add.reduceat((ort ** 2).mean(1), np.arange(0, n, b)) / b)
            e = np.convolve(np.clip(e / .05, 0, 1), np.ones(9) / 9, "same")
            mz *= np.interp(np.arange(n), np.arange(len(e)) * b, 1 - .78 * e).astype(np.float32)[:, None]
        elif ses == "kisik":
            ort *= .22
    x = (ort + mz) * _rampa(n, int(.05 * hz), int(1.6 * hz))
    if np.abs(x).max() < 1e-4:
        af = "anull"
    else:
        af = "loudnorm=I=-14:TP=-1.5:LRA=11"
    ff(["-f", "f32le", "-ar", hz, "-ac", 2, "-i", "-", "-af", af, "-ar", hz, "-c:a", "pcm_s24le", "ses.wav"], cwd=tmp, girdi=x.astype(np.float32).tobytes())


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


def teslim(klasor, isim, tarih, muzikler, r, bildir):
    """Tek tuş: klasör -> düzenlenmiş fotoğraflar, uzun film, Instagram klibi."""
    kok = Path(klasor).resolve(); s = tara(kok); notlar = []
    muz = [m for m in (muzikler or s["muzik"]) if m]
    if not s["foto"] and not s["video"]:
        raise Hata("Bu klasörde fotoğraf veya video bulunamadı.")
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
    c = r["cikti"]
    tmp = Path(tempfile.mkdtemp(prefix="meistercut_"))
    ozet = dict(klasor=str(cik), foto=0, dosyalar=[])
    try:
        klip = []
        film = (c["film"] or c["klip"] or c["tek"]) and s["video"]
        for j, y in enumerate(s["video"] if film else []):
            bildir("Videolar inceleniyor", (j + 1) / len(s["video"]) * .15, f"{j + 1}/{len(s['video'])}  {Path(y).name}")
            try:
                b = bilgi(y)
                if not b["video"] or b["sure"] < .6:
                    raise Hata("çok kısa ya da okunamıyor")
                b["tur"] = "video"; klip.append(incele(b))
            except Hata as e:
                notlar.append(f"{Path(y).name} atlandı: {str(e)[:120]}")
        bildir("Renkler hazırlanıyor", .15, "")
        ornek = foto_ornekleri(s["foto"]) if r.get("ornek_renk") else []
        havuz = _havuz(r, ornek + [(k["ornek"], k["duz"]) for k in klip])
        p0, p1 = .16, (.45 if klip else .8 if (c["film"] or c["klip"]) and s["foto"] else 1.0)
        if c["foto"] and s["foto"]:
            (cik / "Fotoğraflar").mkdir(); (cik / "Instagram" / "Fotoğraflar").mkdir(parents=True)
            for j, y in enumerate(s["foto"]):
                bildir("Fotoğraflar düzenleniyor", p0 + (p1 - p0) * j / len(s["foto"]), f"{j + 1}/{len(s['foto'])}  {Path(y).name}")
                if iptal.is_set():
                    raise Iptal()
                try:
                    a, ex = foto.oku(y); a = foto.isle(a, r, tmp, havuz)
                    g = Path(y).relative_to(kok).with_suffix(".jpg")
                    hd = cik / "Fotoğraflar" / g; n = 2
                    while hd.exists():
                        hd = hd.with_name(f"{g.stem}_{n}.jpg"); n += 1
                    hd.parent.mkdir(parents=True, exist_ok=True)
                    foto.kaydet(a, hd, ex)
                    foto.kaydet(foto.instagram(a), cik / "Instagram" / "Fotoğraflar" / ("_".join(hd.relative_to(cik / "Fotoğraflar").parts)), kalite=95)
                    ozet["foto"] += 1
                except Iptal:
                    raise
                except Exception as e:
                    notlar.append(f"{Path(y).name} atlandı: {str(e)[:120]}")
        isler = [x for x in ("film", "klip") if c[x]]
        if isler and (klip or len(s["foto"]) >= 3):
            sozluk = {}
            for k in klip:
                sozluk[k["yol"]] = k
            fotolar = []
            if r["filmde_foto"] or len(klip) < 8:
                for y in s["foto"][:: max(1, math.ceil(len(s["foto"]) / 40))]:
                    try:
                        a, _ = foto.oku(y)
                    except Exception:
                        continue
                    q = cv2.resize(a, None, fx=(z := min(1, 640 / max(a.shape))), fy=z, interpolation=cv2.INTER_AREA)
                    q = q if q.dtype == np.uint8 else (q >> 8).astype(np.uint8)
                    fotolar.append(dict(tur="foto", yol=y, w=a.shape[1], h=a.shape[0], yuz=foto.yuzler(q), duz=renk.dengele(q), zaman=""))
            # Sıra: önce yazılan akış, sonra çekim saati (hepsinde varsa), sonra dosya adı
            hep = klip + fotolar
            zv = klip and all(k["zaman"] for k in klip) and len({k["zaman"] for k in klip}) > len(klip) * .6 and not fotolar
            hep.sort(key=lambda k: (_akis_sira(k["yol"], kok, r["akis"]), k["zaman"] if zv else "", [int(p) if p.isdigit() else sade(p) for p in re.split(r"(\d+)", str(Path(k["yol"]).relative_to(kok)))]))
            for j, k in enumerate(hep):
                k["sira"] = j
            if r["akis"]:
                yok = [a for j, a in enumerate(r["akis"]) if not any(_akis_sira(k["yol"], kok, r["akis"]) == j for k in hep)]
                if yok:
                    notlar.append("Akışta yazılan şu bölümler için aynı adlı klasör/dosya bulunamadı: " + ", ".join(yok))
            klip = [k for k in hep if k["tur"] == "video"]; fotolar = [k for k in hep if k["tur"] == "foto"]
            bildir("Müziğin ritmi bulunuyor", p1, "")
            vur = ritim.vuruslar(muz[0]) if muz else []
            if not muz:
                notlar.append("Müzik seçilmedi; filmde yalnızca çekimin kendi sesi var.")
            fpsler = [round(k["fps"], 3) for k in klip] or [25.0]
            fps = max(set(fpsler), key=fpsler.count)
            while fps > 31:   # 50/60 kare çekim, akıcı ağır çekim için 25/30'a iner
                fps /= 2
            fps = {23.98: 24000 / 1001, 23.976: 24000 / 1001, 29.97: 30000 / 1001}.get(round(fps, 3), fps)
            if r["agir"] and klip and not any(k["fps"] >= fps * 1.6 for k in klip):
                notlar.append("Ağır çekim uygulanmadı: görüntüler 50/60 kare çekilmemiş, yavaşlatmak takılma yapardı.")
            top = sum(k["sure"] for k in klip)
            for j, x in enumerate(isler):
                dikey = x == "klip"
                if dikey:
                    W, H = 1080, 1920
                    hedef, sahne = r["klip_sn"], float(np.clip(r["sahne"] * .6, 1.1, 3))
                    if any(k["h"] < 1600 and k["w"] > k["h"] for k in klip):
                        notlar.append("Dikey klip: 4K olmayan yatay videolar dikeye kırpılırken büyütülür, bu yüzden biraz yumuşar. 4K çekim en iyi sonucu verir.")
                else:
                    ya = [(k["w"], k["h"]) for k in klip if k["w"] > k["h"]]
                    hh = max(set(b for _, b in ya), key=[b for _, b in ya].count) if ya else 1080
                    H = 2160 if hh >= 2000 else 1440 if hh >= 1440 else 1080; W = H * 16 // 9
                    sahne = r["sahne"]
                    hedef = r["film_sn"] or min(240, max(30, top * .6 if klip else len(fotolar) * sahne))
                yv = r["yazi"] and bool(isim or tarih or r["acilis"] or r["kapanis"])
                plan, T = planla(klip, fotolar, r, hedef, sahne, vur, fps, dikey, yv)
                ad = "Instagram klibi" if dikey else "Uzun film"
                hd = (cik / "Instagram" / "Klip (dikey).mp4") if dikey else cik / "Film (yatay).mp4"
                hd.parent.mkdir(exist_ok=True)
                u0 = p1 + (1 - p1) * (.85 if c["tek"] else 1) * (0 if j == 0 else .7); u1 = p1 + (1 - p1) * (.85 if c["tek"] else 1) * (1 if j == len(isler) - 1 else .7)
                bildir(f"{ad} hazırlanıyor", u0, f"{len(plan)} sahne")
                sn = filmi_yap(plan, T, r, W, H, fps, muz, isim, tarih, hd, tmp, havuz, lambda q, ad=ad, n=len(plan): bildir(f"{ad} hazırlanıyor", u0 + (u1 - u0) * q, f"{n} sahne, %{int(q * 100)}"))
                ozet["dosyalar"].append(f"{hd.relative_to(cik)} ({int(sn // 60)}:{int(sn % 60):02d}, {W}×{H})")
                if sn < hedef * .8:
                    notlar.append(f"{ad} istenenden kısa oldu ({int(sn)} sn): klasörde daha fazlası için yeterli görüntü yok, aynı anlar tekrar edilmedi.")
        elif isler:
            notlar.append("Film yapılmadı: video yok ve en az 3 fotoğraf gerekiyor.")
        if c["tek"] and klip:
            (cik / "Videolar").mkdir()
            for j, k in enumerate(klip):
                bildir("Videolar tek tek düzenleniyor", .92 + .07 * j / len(klip), f"{j + 1}/{len(klip)}  {Path(k['yol']).name}")
                hd = cik / "Videolar" / ("_".join(Path(k["yol"]).relative_to(kok).with_suffix(".mp4").parts))
                tek_video(k, r, hd, tmp, havuz)
            ozet["dosyalar"].append(f"Videolar ({len(klip)} adet)")
        if any((os.path.getsize(f), os.path.getmtime(f)) != v for f, v in iz.items()):
            notlar.append("DİKKAT: Çalışma sırasında kaynak klasördeki bazı dosyalar değişti.")
        ozet["notlar"] = list(dict.fromkeys(notlar))
        return ozet
    except BaseException:
        if not any(cik.rglob("*.*")):
            shutil.rmtree(cik, ignore_errors=True)
        raise
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def onizleme(klasor, r, adet=3):
    """Klasörden birkaç kare: önce / sonra (tam dosya yazılmaz)."""
    s = tara(klasor); son = []; tmp = tempfile.mkdtemp(prefix="meistercut_")
    try:
        fv = s["foto"]; vv = s["video"]
        nv = min(len(vv), adet - min(len(fv), 2)); nf = min(len(fv), adet - nv)
        kaynak = [(fv[int((i + .5) * len(fv) / nf)], None) for i in range(nf)]
        for i in range(nv):
            b = bilgi(vv[int((i + .5) * len(vv) / nv)])
            if b["video"]:
                kaynak.append((b["yol"], b))
        kare = []
        for y, b in kaynak:
            if b:
                a = kareler(b, 1, min(960, b["w"] // 2 * 2), b["sure"] * .4, 1.5)
                if not len(a): continue
                a = a[0]
            else:
                a, _ = foto.oku(y); o = min(1, 960 / max(a.shape))
                a = cv2.resize(a, None, fx=o, fy=o, interpolation=cv2.INTER_AREA)
                a = a if a.dtype == np.uint8 else (a >> 8).astype(np.uint8)
            kare.append((y, a, renk.dengele(a)))
        havuz = _havuz(r, foto_ornekleri(fv, 8) + [(a, d) for y, a, d in kare if y in vv]) if r.get("ornek_renk") else None
        for y, a, d in kare:
            son.append((Path(y).name, a, foto.isle(a, r, tmp, havuz, d)))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return son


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
