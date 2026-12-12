"""Package the static dashboard and its runtime data for Vercel."""
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "dist"
ASSETS = (
    "PanganWatch_3D.html", "pixel.css", "assets/pixelify.ttf", "assets/Pixelify-OFL.txt", "assets/Jersey10.ttf", "assets/Jersey10-OFL.txt", "assets/sawah.png", "assets/chart.umd.js", "assets/Chart-LICENSE.md", "dashboard.css", "dashboard.js", "scene.js", "terrain_gl.js",
    "relief_idn.js", "analysis.js", "data/points.js", "data/land.js", "data/prices.js",
    "data/map_prices.js", "data/analysis_data.js", "data/analysis.json",
)

if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    for asset in ASSETS:
        (OUTPUT / asset).parent.mkdir(parents=True, exist_ok=True)
        copyfile(ROOT / asset, OUTPUT / asset)
    copyfile(ROOT / "PanganWatch_3D.html", OUTPUT / "index.html")
