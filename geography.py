"""Extract Japanese coastal labels from the GeoNames country dumps."""
import csv
import io
import re
import sys
from zipfile import ZipFile


def rows(path):
    with ZipFile(path) as archive, archive.open('JP.txt') as data:
        for line in io.TextIOWrapper(data, encoding='utf-8'):
            yield line.rstrip('\n').split('\t')


def extract(places, aliases):
    kinds = {'ISL', 'ISLS', 'BAY', 'SEA', 'STRT', 'CHN'}
    points = {r[0]: r for r in rows(places) if r[7] in kinds}
    names = {}
    bilingual = set()
    for row in rows(aliases):
        _, key, language, label, preferred, _, colloquial, historic = row[:8]
        if key not in points or colloquial or historic:
            continue
        if language == 'en':
            bilingual.add(key)
        if language != 'ja':
            continue
        if not re.search('[ぁ-ヿ一-龯]', label):
            continue
        # Prefer Japanese orthography over phonetic readings and romanisation.
        rank = (bool(re.search('[一-龯]', label)), bool(preferred))
        if key not in names or rank > names[key][0]:
            names[key] = rank, label
    for key in sorted(names, key=int):
        r = points[key]
        name = names[key][1]
        kind = r[7]
        if kind == 'CHN' and not name.endswith(('海峡', '水道', '瀬戸')):
            continue
        if kind in ('ISL', 'ISLS'):
            population = int(r[14] or 0)
            zoom = 5 if population >= 1000000 else 6 if population >= 10000 else 10
        else:
            # Bays have no size field. Use multilingual coverage as a
            # prominence hint and defer the remaining inlets to local views.
            zoom = 6 if kind == 'SEA' or (kind == 'BAY' and key in bilingual) else 9
        yield key, kind, name, r[5], r[4], zoom


if __name__ == '__main__':
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['id', 'kind', 'name', 'lon', 'lat', 'zoom'])
    writer.writerows(extract(*sys.argv[1:]))
