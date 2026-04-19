import csv
import json
from collections import defaultdict
import pandas as pd
import pyreadr

BASE = 'tmp'


def read_tsv(path):
    with open(path, encoding='utf-8') as f:
        reader = csv.DictReader(f, delimiter='\t')
        return list(reader)


def to_float(v):
    if v is None or v == '':
        return None
    try:
        return float(v)
    except Exception:
        return None

# Input files from wpp2024 (UN WPP 2024 based)
locations = read_tsv(f'{BASE}/UNlocations.txt')
tfr_rows = read_tsv(f'{BASE}/tfr.txt')
gr_rows = read_tsv(f'{BASE}/growthrate.txt')
popproj_rows = read_tsv(f'{BASE}/popprojMed.txt')

country_rows = [r for r in locations if r['location_type'] == '4']

# Fetch country translations from REST Countries by numeric code
with open(f'{BASE}/restcountries.json', encoding='utf-8') as f:
    rc = json.load(f)

trans_by_num = {}
for c in rc:
    ccn3 = c.get('ccn3')
    if not ccn3:
        continue
    trans_by_num[ccn3.zfill(3)] = c

# Load projected age data (2024+) to compute aged 65+ share for 2024
age_proj = list(pyreadr.read_r(f'{BASE}/popprojAge1dt.rda').values())[0]
age_2024 = age_proj[age_proj['year'] == '2024'].copy()
for col in ['country_code', 'age', 'popM', 'popF']:
    age_2024[col] = pd.to_numeric(age_2024[col], errors='coerce')
aged_group = age_2024.groupby('country_code')
aged_share = {}
age_dist_2024 = {}

age_bins = [(0, 4), (5, 9), (10, 14), (15, 19), (20, 24), (25, 29), (30, 34),
            (35, 39), (40, 44), (45, 49), (50, 54), (55, 59), (60, 64),
            (65, 69), (70, 74), (75, 79), (80, 200)]
age_labels = [f"{a}-{b}" if b < 80 else "80+" for a, b in age_bins]

for code, grp in aged_group:
    grp = grp.copy()
    grp['popT'] = grp['popM'].fillna(0) + grp['popF'].fillna(0)
    total = grp['popT'].sum()
    over65 = grp.loc[grp['age'] >= 65, 'popT'].sum()
    if total > 0:
        aged_share[int(code)] = float(over65 / total * 100.0)

        dist = []
        for a, b in age_bins:
            v = grp.loc[(grp['age'] >= a) & (grp['age'] <= b), 'popT'].sum()
            dist.append(float(v / total * 100.0))
        age_dist_2024[int(code)] = {
            'labels': age_labels,
            'values': dist,
        }

# Build lookup tables
regions_ja = {
    'Africa': 'アフリカ',
    'Asia': 'アジア',
    'Europe': 'ヨーロッパ',
    'Americas': 'アメリカ大陸',
    'Oceania': 'オセアニア',
}

tfr_by_code = {int(r['country_code']): to_float(r.get('2023')) for r in tfr_rows}
pgr_by_code = {int(r['country_code']): to_float(r.get('2023')) for r in gr_rows}
pop2024_by_code = {int(r['country_code']): to_float(r.get('2024')) for r in popproj_rows}
pop2050_by_code = {int(r['country_code']): to_float(r.get('2050')) for r in popproj_rows}
pop2100_by_code = {int(r['country_code']): to_float(r.get('2100')) for r in popproj_rows}


def localized_name(un_name, code3):
    c = trans_by_num.get(code3)
    fallback = un_name
    if not c:
        return {k: fallback for k in ['ja','en','zh','es','hi','ar','fr','ru','pt','de']}

    tr = c.get('translations', {})
    common = c.get('name', {}).get('common', fallback)
    return {
        'ja': tr.get('jpn', {}).get('common', common),
        'en': c.get('name', {}).get('common', common),
        'zh': tr.get('zho', {}).get('common', common),
        'es': tr.get('spa', {}).get('common', common),
        'hi': tr.get('hin', {}).get('common', common),
        'ar': tr.get('ara', {}).get('common', common),
        'fr': tr.get('fra', {}).get('common', common),
        'ru': tr.get('rus', {}).get('common', common),
        'pt': tr.get('por', {}).get('common', common),
        'de': tr.get('deu', {}).get('common', common),
    }

def iso3(code3):
    c = trans_by_num.get(code3)
    if not c:
        return None
    return c.get('cca3')

countries = []
for r in sorted(country_rows, key=lambda x: int(x['SortOrder'])):
    code = int(r['country_code'])
    code3 = str(code).zfill(3)

    tfr = tfr_by_code.get(code)
    pgr = pgr_by_code.get(code)
    pop = pop2024_by_code.get(code)
    aged = aged_share.get(code)
    pop2050 = pop2050_by_code.get(code)
    pop2100 = pop2100_by_code.get(code)

    # Guard against missing values with neutral defaults
    if tfr is None:
        tfr = 2.1
    if pgr is None:
        pgr = 0.0
    if pop is None:
        pop = 0.0
    if aged is None:
        aged = 0.0
    if pop2050 is None:
        pop2050 = pop
    if pop2100 is None:
        pop2100 = pop2050

    reg_en = r.get('reg_name') or 'Unknown'
    reg_ja = regions_ja.get(reg_en, reg_en)

    countries.append({
        'country_code': code,
        'iso3': iso3(code3),
        'name': localized_name(r['name'], code3),
        'region': {'ja': reg_ja, 'en': reg_en},
        'tfr': round(tfr, 2),
        'pop': round(pop / 1000.0, 2),
        'aged': round(aged, 2),
        'pgr': round(pgr, 2),
        'pop2050': round(pop2050 / 1000.0, 2),
        'pop2100': round(pop2100 / 1000.0, 2),
        'age_dist_2024': {
            'labels': age_dist_2024.get(code, {}).get('labels', age_labels),
            'values': [round(x, 4) for x in age_dist_2024.get(code, {}).get('values', [0.0] * len(age_labels))],
        },
    })

if len(countries) != 237:
    raise SystemExit(f'Expected 237 countries, got {len(countries)}')

with open('data/countries.json', 'w', encoding='utf-8') as f:
    json.dump(countries, f, ensure_ascii=False, indent=2)
    f.write('\n')

print('generated', len(countries), 'countries')
print('sample', countries[0]['name']['en'])
