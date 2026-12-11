"""Package the static dashboard and its runtime data for Vercel."""
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "dist"
ASSETS = (
    "PanganWatch_3D.html", "dashboard.css", "dashboard.js", "scene.js", "terrain_gl.js",
    "relief_idn.js", "analysis.js", "data/points.js", "data/land.js", "data/prices.js",
    "data/map_prices.js", "data/analysis_data.js", "data/analysis.json",
)

if __name__ == "__main__":
    (OUTPUT / "data").mkdir(parents=True, exist_ok=True)
    for asset in ASSETS:
        copyfile(ROOT / asset, OUTPUT / asset)
    copyfile(ROOT / "PanganWatch_3D.html", OUTPUT / "index.html")
