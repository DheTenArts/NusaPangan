"""Build the offline map price catalog from the three source CSV files."""

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path
from statistics import median

HERE = Path(__file__).resolve().parent
WFP_LABELS = {
    "Rice (medium quality)": "Beras Medium",
    "Rice (high quality)": "Beras Premium",
    "Rice (low quality)": "Beras Kualitas Rendah",
    "Rice": "Beras",
    "Sugar (local)": "Gula Pasir Lokal/Curah",
    "Sugar (premium)": "Gula Premium",
    "Sugar": "Gula",
    "Meat (chicken, broiler)": "Daging Ayam Ras",
    "Meat (chicken)": "Daging Ayam",
    "Meat (beef, first quality)": "Daging Sapi Kualitas I",
    "Meat (beef, second quality)": "Daging Sapi Kualitas II",
    "Meat (beef)": "Daging Sapi",
    "Eggs (broiler)": "Telur Ayam Ras",
    "Eggs": "Telur",
    "Chili (red, large)": "Cabai Merah Besar",
    "Chili (red, curly)": "Cabai Merah Keriting",
    "Chili (red)": "Cabai Merah",
    "Chili (bird's eye, red)": "Cabai Rawit Merah",
    "Chili (bird's eye, green)": "Cabai Rawit Hijau",
    "Chili (bird's eye)": "Cabai Rawit",
    "Garlic (medium)": "Bawang Putih Ukuran Sedang",
    "Garlic": "Bawang Putih",
    "Onions (shallot, medium)": "Bawang Merah Ukuran Sedang",
    "Onions (shallot)": "Bawang Merah",
    "Oil (vegetable, packaged)": "Minyak Goreng Kemasan",
    "Oil (vegetable, bulk)": "Minyak Goreng Curah",
    "Oil (vegetable)": "Minyak Goreng",
}
PAPUA_CURRENT = [
    ("91", "Papua", 140.3, -2.6),
    ("92", "Papua Barat", 134.0, -2.1),
    ("93", "Papua Selatan", 139.7, -6.7),
    ("94", "Papua Tengah", 136.1, -3.5),
    ("95", "Papua Pegunungan", 138.6, -4.2),
    ("96", "Papua Barat Daya", 131.2, -1.1),
]


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, default=HERE)
    parser.add_argument("--output", type=Path, default=HERE / "data/map_prices.js")
    args = parser.parse_args()
    point_text = (HERE / "data/points.js").read_text(encoding="utf-8")
    points = json.loads(point_text.split("=", 1)[1].strip().removesuffix(";"))
    codes = {point["name"].upper(): point["code"] for point in points}
    codes.update({"DAERAH ISTIMEWA YOGYAKARTA": "34", "NUSA TENGGARA BARAT": "52",
                  "NUSA TENGGARA TIMUR": "53", "KEPULAUAN BANGKA BELITUNG": "19"})
    for point in points:
        point["name"] = {"52": "Nusa Tenggara Barat", "53": "Nusa Tenggara Timur"}.get(point["code"], point["name"])
    points.extend(dict(code=f"B{code}", name=name, lon=lon, lat=lat)
                  for code, name, lon, lat in PAPUA_CURRENT)
    catalog = {}

    for source in ("WFP", "Bapanas", "PIHPS"):
        catalog[source] = {}
    samples = defaultdict(list)
    for row in read_csv(args.input_dir / "wfp_food_prices_idn.csv"):
        month = row["date"][:7]
        if not ("2020-01" <= month <= "2025-12"):
            continue
        if (row["currency"], row["pricetype"]) != ("IDR", "Retail"):
            continue
        code = codes.get(row["admin1"].strip().upper())
        if not code or not row["price"] or float(row["price"]) <= 0:
            continue
        unit = row["unit"].strip().lower()
        name = WFP_LABELS.get(row["commodity"], row["commodity"])
        samples[name, unit, month, code].append(float(row["price"]))
    for (name, unit, month, code), values in samples.items():
        catalog["WFP"].setdefault(f"{name}|{unit}", {}).setdefault(month, {})[code] = median(values)

    for row in read_csv(args.input_dir / "bapanas_harga_konsumen_provinsi_2021-2025.csv"):
        if not row["harga_rp"] or float(row["harga_rp"]) <= 0:
            continue
        month, code = row["bulan"], row["kode_provinsi"]
        if "Papua" in row["provinsi"]:
            code = f"B{code}" if month >= "2024-01" else codes[row["provinsi"].upper()]
        name = row["komoditas"]
        unit = "liter" if name.startswith("Minyak") else "kg"
        catalog["Bapanas"].setdefault(f"{name}|{unit}", {}).setdefault(month, {})[code] = int(row["harga_rp"])

    for row in read_csv(args.input_dir / "pihps_harga_pangan_provinsi_2020-2025.csv"):
        # PIHPS uses Kemendagri codes, while the historical WFP points use their own Papua identifiers.
        code = {"91": "92", "92": "91"}.get(row["province_code"], row["province_code"])
        name = row["commodity"].replace("_", " ").title()
        catalog["PIHPS"].setdefault(f"{name}|kg", {}).setdefault(row["month"], {})[code] = int(row["price_idr_per_kg"])

    point_codes = {point["code"] for point in points}
    for source, commodities in catalog.items():
        assert all(code in point_codes for months in commodities.values()
                   for values in months.values() for code in values)
        print(source, len(commodities), sum(len(values) for months in commodities.values() for values in months.values()))
    args.output.write_text("const mapCatalog=" + json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
                           + ";\nconst mapPoints=" + json.dumps(points, ensure_ascii=False) + ";\n",
                           encoding="utf-8")


if __name__ == "__main__":
    main()
