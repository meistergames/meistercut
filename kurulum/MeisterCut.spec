from PyInstaller.utils.hooks import collect_all, collect_data_files
veri = [("../ekran.html", "."), ("../simge.png", "."), ("../fontlar", "fontlar"), ("../LISANSLAR.txt", "."), ("../OKUBENI.txt", ".")]
veri += collect_data_files("cv2") + collect_data_files("imageio_ffmpeg")
ikili, gizli = [], []
for p in ("rawpy", "pillow_heif"):
    v, i, g = collect_all(p); veri += v; ikili += i; gizli += g
a = Analysis(["../meistercut.py"], pathex=[".."], datas=veri, binaries=ikili, hiddenimports=gizli, excludes=["matplotlib", "scipy", "IPython"])
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, exclude_binaries=True, name="MeisterCut", console=False, icon="simge.ico", upx=False, version="surum.txt")
coll = COLLECT(exe, a.binaries, a.datas, upx=False, name="MeisterCut")
