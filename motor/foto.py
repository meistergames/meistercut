"""Fotoğraf: tam çözünürlük, yüksek kaliteli JPEG, EXIF korunur."""
import io, threading
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageOps, ImageCms
from . import renk
from .ortam import ff, RAW

Image.MAX_IMAGE_PIXELS = None
try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass
SRGB = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))
MODEL = Path(__file__).parent.parent / "model" / "yuz.onnx"
_yerel = threading.local()


def yuzler(rgb):
    """0-1 arası (merkez x, merkez y, genişlik) listesi. Yan dönmüş yüzleri de bulur."""
    h, w = rgb.shape[:2]
    o = min(1, 480 / max(h, w))
    k = cv2.resize(rgb, (max(32, round(w * o)), max(32, round(h * o))), interpolation=cv2.INTER_AREA)
    if not hasattr(_yerel, "y"):
        _yerel.y = cv2.FaceDetectorYN.create("onnx", np.frombuffer(MODEL.read_bytes(), np.uint8), np.empty(0, np.uint8), (320, 320), .72, .3, 200)
    _yerel.y.setInputSize((k.shape[1], k.shape[0]))
    _, b = _yerel.y.detect(cv2.cvtColor(k, cv2.COLOR_RGB2BGR))
    return [] if b is None else [(float((f[0] + f[2] / 2) / k.shape[1]), float((f[1] + f[3] / 2) / k.shape[0]), float(f[2] / k.shape[1])) for f in b if f[2] > 9]


def oku(yol):
    """(rgb dizi uint8|uint16, exif)"""
    if Path(yol).suffix.lower() in RAW:
        import rawpy
        with rawpy.imread(str(yol)) as f:
            return f.postprocess(use_camera_wb=True, output_bps=16, no_auto_bright=False, auto_bright_thr=.002), None
    im = Image.open(yol)
    exif = im.getexif()
    icc = im.info.get("icc_profile")
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        z = Image.new("RGBA", im.size, "white"); z.alpha_composite(im); im = z
    if icc and im.mode in ("RGB", "CMYK", "L"):
        try:
            im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), SRGB, outputMode="RGB", renderingIntent=1)
        except ImageCms.PyCMSError:
            pass
    if 0x0112 in exif:
        exif[0x0112] = 1
    return np.asarray(im.convert("RGB")), exif


def isle(a, r, tmp, havuz=None, d=None):
    """Tek fotoğrafa tarifi uygular -> uint8 rgb. Boyut değişmez."""
    h, w = a.shape[:2]
    kucuk = cv2.resize(a, (320, max(2, 320 * h // w)), interpolation=cv2.INTER_AREA)
    if kucuk.dtype != np.uint8:
        kucuk = (kucuk >> 8).astype(np.uint8)
    renk.cube_yaz(Path(tmp) / "foto.cube", d or renk.dengele(kucuk), r, havuz)
    vf = "format=gbrp16le,lut3d=file=foto.cube:interp=tetrahedral,format=rgb24" + (",vignette=a=PI/7" if r["vinyet"] else "")
    pf = "rgb24" if a.dtype == np.uint8 else "rgb48le"
    c = np.frombuffer(ff(["-f", "rawvideo", "-pix_fmt", pf, "-s", f"{w}x{h}", "-i", "-", "-vf", vf + ",format=rgb24", "-f", "rawvideo", "-"],
                         cwd=tmp, girdi=np.ascontiguousarray(a).tobytes()), np.uint8).reshape(h, w, 3)
    if r["keskin"]:
        c = cv2.addWeighted(c, 1.35, cv2.GaussianBlur(c, (0, 0), max(1, max(h, w) / 4000)), -.35, 0)
    g = renk.gren_miktari(r)
    if g:
        o = max(1, max(h, w) / 3000)
        n = np.random.default_rng(1).normal(128, 13 * g, (int(h / o), int(w / o))).clip(0, 255).astype(np.uint8)
        n = cv2.cvtColor(cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC), cv2.COLOR_GRAY2RGB)
        c = cv2.addWeighted(c, 1, n, 1, -128)
    return c


def kaydet(a, yol, exif=None, kalite=97):
    k = dict(quality=kalite, subsampling=0, icc_profile=SRGB.tobytes())
    if exif:
        try:
            k["exif"] = exif.tobytes()
        except Exception:
            pass
    Image.fromarray(a).save(yol, "JPEG", **k)


def instagram(a):
    """Instagram boyutu: genişlik 1080, oran 4:5 ile 1.91:1 arasında; kırpma gerekiyorsa yüzlere göre."""
    h, w = a.shape[:2]
    hedef = float(np.clip(w / h, .8, 1.91))
    y = yuzler(a)
    if w / h < hedef:
        nh = round(w / hedef)
        m = np.mean([f[1] for f in y]) if y else .45
        ust = int(np.clip(m * h - nh * .42, 0, h - nh)); a = a[ust:ust + nh]
    elif w / h > hedef:
        nw = round(h * hedef)
        m = np.mean([f[0] for f in y]) if y else .5
        sol = int(np.clip(m * w - nw / 2, 0, w - nw)); a = a[:, sol:sol + nw]
    h, w = a.shape[:2]
    if w > 1080:
        a = cv2.resize(a, (1080, round(h * 1080 / w)), interpolation=cv2.INTER_AREA)
    return a
