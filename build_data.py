import csv
import json
from pathlib import Path
from collections import Counter, defaultdict
from statistics import median, mean
from itertools import product

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "data"
W = ROOT / "wfp_food_prices_idn.csv"
B = ROOT / "bapanas_harga_konsumen_provinsi_2021-2025.csv"
CODES={'ACEH':'11','SUMATERA UTARA':'12','SUMATERA BARAT':'13','RIAU':'14','JAMBI':'15','SUMATERA SELATAN':'16','BENGKULU':'17','LAMPUNG':'18','KEPULAUAN BANGKA BELITUNG':'19','KEPULAUAN RIAU':'21','DKI JAKARTA':'31','JAWA BARAT':'32','JAWA TENGAH':'33','DAERAH ISTIMEWA YOGYAKARTA':'34','JAWA TIMUR':'35','BANTEN':'36','BALI':'51','NUSA TENGGARA BARAT':'52','NUSA TENGGARA TIMUR':'53','KALIMANTAN BARAT':'61','KALIMANTAN TENGAH':'62','KALIMANTAN SELATAN':'63','KALIMANTAN TIMUR':'64','KALIMANTAN UTARA':'65','SULAWESI UTARA':'71','SULAWESI TENGAH':'72','SULAWESI SELATAN':'73','SULAWESI TENGGARA':'74','GORONTALO':'75','SULAWESI BARAT':'76','MALUKU':'81','MALUKU UTARA':'82','PAPUA BARAT':'91','PAPUA':'92'}
# Internal map codes follow the 34 historical WFP point labels.
CROPS = {
    'Rice (medium quality)': 'Beras Medium',
    'Sugar (local)': 'Gula Pasir Lokal/Curah',
    'Meat (chicken, broiler)': 'Daging Ayam Ras',
    'Eggs (broiler)': 'Telur Ayam Ras',
    'Chili (red, large)': 'Cabai Merah Besar',
    "Chili (bird's eye, red)": 'Cabai Rawit Merah',
}
months = [f'{year}-{month:02}' for year in range(2020, 2026) for month in range(1, 13)]
counts = Counter()
wfp = defaultdict(list)
bapanas = {}
seen = set()
with W.open() as stream:
    for row in csv.DictReader(stream):
        counts['wfp_rows'] += 1
        month = row['date'][:7]
        if month not in months or row['commodity'] not in CROPS:
            continue
        if (row['unit'], row['currency'], row['pricetype']) != ('KG', 'IDR', 'Retail'):
            continue
        signature = tuple(row.values())
        if signature in seen:
            counts['wfp_duplicates'] += 1
            continue
        seen.add(signature)
        if row['market'] == 'National Average':
            counts['national_excluded'] += 1
            continue
        code = CODES.get(row['admin1'].strip().upper())
        if not code:
            counts['wfp_unknown_province'] += 1
            continue
        if row['price']:
            wfp[month,code,CROPS[row['commodity']]].append(float(row['price']))
        else:
            counts['wfp_missing'] += 1

seen.clear()
with B.open() as stream:
    for row in csv.DictReader(stream):
        counts['bapanas_rows'] += 1
        if not row['harga_rp']:
            counts['bapanas_missing_all'] += 1
        if row['komoditas'] not in CROPS.values() or row['bulan'] not in months[12:]:
            continue
        signature = tuple(row.values())
        if signature in seen:
            counts['bapanas_duplicates'] += 1
            continue
        seen.add(signature)
        name = row['provinsi'].upper().replace('D.I YOGYAKARTA','DAERAH ISTIMEWA YOGYAKARTA').replace('DI YOGYAKARTA','DAERAH ISTIMEWA YOGYAKARTA')
        if 'PAPUA' in name:
            counts['bapanas_papua_excluded'] += 1
            continue
        if CODES.get(name) != row['kode_provinsi']:
            counts['bapanas_unknown_province'] += 1
            continue
        key = row['bulan'],row['kode_provinsi'],row['komoditas']
        if key in bapanas:
            raise ValueError(f'Conflicting Bapanas key {key}')
        bapanas[key] = float(row['harga_rp']) if row['harga_rp'] else None

rows = []
diffs = []
for month,(name,code),crop in product(months,CODES.items(),CROPS.values()):
    key = month,code,crop
    samples = wfp.get(key, [])
    price = median(samples) if samples else None
    comparison = bapanas.get(key)
    delta = price-comparison if price is not None and comparison is not None else None
    if delta is not None:
        diffs.append(delta)
    rows.append(dict(month=month,province_code=code,province=name,commodity=crop,unit='IDR/kg',
                     wfp_price=price,wfp_observations=len(samples),bapanas_price=comparison,
                     difference=delta,wfp_source='WFP',bapanas_source='Bapanas'))
report = {k:counts[k] for k in ('wfp_rows','wfp_duplicates','national_excluded','wfp_unknown_province','wfp_missing','bapanas_rows','bapanas_duplicates','bapanas_missing_all','bapanas_papua_excluded','bapanas_unknown_province')}
report.update(pairs=len(diffs),mean_difference=round(mean(diffs),2),median_difference=median(diffs),
              mean_absolute_difference=round(mean(map(abs,diffs)),2),
              wfp_unpaired_2021_2025=sum(r['month']>='2021' and r['wfp_price'] is not None and r['difference'] is None for r in rows),
              bapanas_unpaired=sum(r['bapanas_price'] is not None and r['difference'] is None for r in rows))
with (OUT/'monthly_comparison.csv').open('w',newline='') as stream:
    writer=csv.DictWriter(stream,fieldnames=rows[0])
    writer.writeheader()
    writer.writerows(rows)
payload=dict(months=months,commodities=list(CROPS.values()),rows=rows,report=report)
(OUT/'monthly_comparison.json').write_text(json.dumps(payload))
# Classic script lets the dashboard open directly from disk.
(OUT/'prices.js').write_text('const prices='+json.dumps([[r[k] for k in ('month','province_code','commodity','wfp_price','bapanas_price')] for r in rows])+';\nconst summary='+json.dumps(report)+';')
(OUT/'report.json').write_text(json.dumps(report,indent=2))
print(report)
