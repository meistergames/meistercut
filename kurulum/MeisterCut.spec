import sys
MAC = sys.platform == "darwin"
from PyInstaller.utils.hooks import collect_all, collect_data_files
veri = [("../ekran.html", "."), ("../simge.png", "."), ("../fontlar", "fontlar"), ("../model", "model"), ("../mobil/muzik/KAYNAKLAR.txt", "muzik"), ("../LISANSLAR.txt", "."), ("../OKUBENI.txt", ".")]
veri += [(f"../mobil/muzik/{m}.m4a", "muzik") for m in "new-sunrise across-the-stars ozel-dugun calm-piano-1-vaporware letter daydream etirwer summer-walk happy-ukelele-island funky-disco-beats".split()]
veri += collect_data_files("cv2") + collect_data_files("imageio_ffmpeg")
ikili, gizli = [], []
for p in ("rawpy", "pillow_heif") + (("webview",) if MAC else ()):
    v, i, g = collect_all(p); veri += v; ikili += i; gizli += g
a = Analysis(["../meistercut.py"], pathex=[".."], datas=veri, binaries=ikili, hiddenimports=gizli, excludes=(["tkinter"] if MAC else []) + ["matplotlib", "scipy", "IPython"])
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, exclude_binaries=True, name="MeisterCut", console=False, icon="simge.icns" if MAC else "simge.ico", upx=False, version=None if MAC else "surum.txt")
coll = COLLECT(exe, a.binaries, a.datas, upx=False, name="MeisterCut")
if MAC:
    izin = "Seçtiğin çekimleri okumak ve sonucu yanına kaydetmek için."
    app = BUNDLE(coll, name="MeisterCut.app", icon="simge.icns", bundle_identifier="com.meistergames.meistercut", version="2.0.0", info_plist={
        "LSMinimumSystemVersion": "14.0", "NSHighResolutionCapable": True, "CFBundleDevelopmentRegion": "tr", "LSApplicationCategoryType": "public.app-category.video",
        "NSAppTransportSecurity": {"NSAllowsLocalNetworking": True},
        **{k: izin for k in ("NSDesktopFolderUsageDescription", "NSDocumentsFolderUsageDescription", "NSDownloadsFolderUsageDescription",
                             "NSRemovableVolumesUsageDescription", "NSNetworkVolumesUsageDescription")}})
