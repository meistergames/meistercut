"""ffmpeg çağrıları, dosya tarama ve medya bilgisi. Orijinaller yalnızca okunur."""
import os, re, subprocess, threading, time
from pathlib import Path
import numpy as np
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
VIDEO = {".mp4", ".mov", ".m4v", ".mts", ".m2ts", ".avi", ".mkv", ".mxf", ".webm"}
RAW = {".cr2", ".cr3", ".nef", ".arw", ".raf", ".rw2", ".orf", ".dng"}
FOTO = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".heic", ".heif", ".webp"} | RAW
MUZIK = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
_GIZLI = {"creationflags": 0x08000000} if os.name == "nt" else {}
iptal = threading.Event()


class Iptal(Exception):
    pass


class Hata(Exception):
    pass


def _guvenli(args):
    """Bozuk/kötü niyetli bir medya dosyası internete bağlanamasın: girişler yalnızca yerel dosya okuyabilir."""
    y = []
    for a in map(str, args):
        if a == "-i":
            y += ["-protocol_whitelist", "file,pipe,fd"]
        y.append(a)
    return y


def ff(args, cwd=None, girdi=None):
    """ffmpeg çalıştırır, stdout'u döndürür. İptal edilirse süreci kapatır."""
    p = subprocess.Popen([FF, "-hide_banner", "-loglevel", "error", "-y", *_guvenli(args)], cwd=cwd,
                         stdin=subprocess.PIPE if girdi is not None else subprocess.DEVNULL,
                         stdout=subprocess.PIPE, stderr=subprocess.PIPE, **_GIZLI)
    while True:
        try:
            out, err = p.communicate(input=girdi, timeout=0.5)
            break
        except subprocess.TimeoutExpired:
            girdi = None
            if iptal.is_set():
                p.kill()
                p.communicate()
                raise Iptal()
    if p.returncode:
        raise Hata(err.decode("utf8", "replace").strip()[:500] or "ffmpeg hatası")
    return out


def bilgi(yol):
    """Video/ses bilgisi (ffprobe gerekmeden)."""
    r = subprocess.run([FF, "-hide_banner", *_guvenli(["-i", yol])], capture_output=True, stdin=subprocess.DEVNULL, **_GIZLI)
    t = r.stderr.decode("utf8", "replace")
    d = {"yol": str(yol), "sure": 0.0, "ses": bool(re.search(r"Stream #.*Audio:", t)), "video": False}
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", t)
    if m:
        d["sure"] = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])
    for s in re.findall(r"Stream #.*Video:.*", t):
        if "attached pic" in s:
            continue
        b = re.search(r"[ ,](\d{2,5})x(\d{2,5})", s)
        if not b:
            continue
        w, h = int(b[1]), int(b[2])
        f = re.search(r"([\d.]+)(k?) fps", s) or re.search(r"([\d.]+)(k?) tbr", s)
        rot = re.search(r"rotation of (-?[\d.]+)", t)
        if rot and abs(round(float(rot[1]))) % 180 == 90:
            w, h = h, w
        sar = re.search(r"SAR (\d+):(\d+)", s)
        if sar and int(sar[1]) and int(sar[2]) and sar[1] != sar[2]:
            w = int(w * int(sar[1]) / int(sar[2]))
        d.update(video=True, w=w, h=h, fps=float(f[1]) if f else 25.0,
                 hdr=bool(re.search(r"arib-std-b67|smpte2084", s)),
                 matris="bt2020" if "bt2020" in s else "bt601" if re.search(r"smpte170m|bt470bg", s) or h < 700 and "bt709" not in s else "bt709",
                 gecmeli=bool(re.search(r"top first|bottom first", s)))
        break
    m = re.search(r"creation_time\s*:\s*(\S+)", t)
    # Kamerada saat yazmıyorsa dosyanın değişme zamanı kullanılır
    d["zaman"] = m[1][:19] if m and m[1] > "1990" else time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(os.path.getmtime(yol)))
    return d


def tara(klasor):
    """Klasördeki (alt klasörler dahil) foto, video ve müzikleri bulur."""
    kok = Path(klasor)
    if not kok.is_dir():
        raise Hata(f"Klasör bulunamadı: {klasor}")
    s = {"foto": [], "video": [], "muzik": []}
    for k, alt, dosyalar in os.walk(kok):
        alt[:] = sorted(a for a in alt if not a.startswith(".") and "TESLIM" not in a)
        for a in sorted(dosyalar, key=lambda x: [int(p) if p.isdigit() else p.lower() for p in re.split(r"(\d+)", x)]):
            if a.startswith("."):
                continue
            u = Path(a).suffix.lower()
            for tur, kume in (("foto", FOTO), ("video", VIDEO), ("muzik", MUZIK)):
                if u in kume:
                    s[tur].append(str(Path(k) / a))
    # Aynı fotoğrafın hem RAW hem JPG'si varsa JPG kullanılır
    hazir = {str(Path(f).with_suffix("")).lower() for f in s["foto"] if Path(f).suffix.lower() not in RAW}
    s["foto"] = [f for f in s["foto"] if Path(f).suffix.lower() not in RAW or str(Path(f).with_suffix("")).lower() not in hazir]
    return s


def rgb_giris(b, olcek):
    """Kaynağı doğru renk matrisiyle 16 bit RGB'ye çeviren süzgeç zinciri."""
    on = "bwdif=mode=send_frame," if b.get("gecmeli") else ""
    if b.get("hdr"):
        return (on + "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:desat=0,"
                f"zscale=t=bt709:r=full,format=gbrp16le,scale={olcek}:flags=lanczos,setsar=1")
    return on + f"scale={olcek}:flags=lanczos+accurate_rnd+full_chroma_int:in_color_matrix={b['matris']},format=gbrp16le,setsar=1"


def kareler(b, fps, gen=320, bas=0.0, sure=None, yalniz_anahtar=False):
    """Videodan küçük RGB kareler okur -> (n,h,w,3) uint8"""
    yuk = max(2, round(b["h"] * gen / b["w"] / 2) * 2)
    a = (["-skip_frame", "nokey"] if yalniz_anahtar else []) + ["-ss", f"{bas:.3f}"]
    if sure:
        a += ["-t", f"{sure:.3f}"]
    a += ["-i", b["yol"], "-an", "-vf", f"fps={fps}," + rgb_giris(b, f"{gen}:{yuk}") + ",format=rgb24", "-f", "rawvideo", "-"]
    v = np.frombuffer(ff(a), np.uint8)
    n = len(v) // (gen * yuk * 3)
    return v[: n * gen * yuk * 3].reshape(n, yuk, gen, 3)


def pcm(yol, hz=48000, kanal=2, bas=0.0, sure=None, hiz=1.0, suz=""):
    a = ["-ss", f"{bas:.4f}"] + (["-t", f"{sure:.4f}"] if sure else []) + ["-i", yol, "-vn"]
    af = [x for x in (suz, f"atempo={max(0.5, hiz):.4f}" if abs(hiz - 1) > 0.01 else "") if x]
    if af:
        a += ["-af", ",".join(af)]
    return np.frombuffer(ff(a + ["-ac", kanal, "-ar", hz, "-f", "f32le", "-"]), np.float32).reshape(-1, kanal)
