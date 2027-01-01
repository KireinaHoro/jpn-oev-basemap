"""Build a MapLibre style for Shortbread v1. Zoom levels use 512 px tiles."""
import csv
import json
from pathlib import Path

layers = []
land = '#f8f6ef'
water = '#b7d8e6'


def layer(name, kind, source, paint, minimum=0, where=None, layout=None):
    item = dict(id=name, type=kind, paint=paint, minzoom=minimum)
    if source == 'geography':
        item.update(source=source, maxzoom=13)
    elif source:
        item.update(source='shortbread', **{'source-layer': source})
    if where:
        item['filter'] = where
    if layout:
        item['layout'] = layout
    layers.append(item)


def kinds(words):
    return ['in', ['get', 'kind'], ['literal', words.split()]]


def width(start, end):
    return ['interpolate', ['linear'], ['zoom'], 11, start, 18, end]


def line(name, source, color, size, minimum=0, where=None, dash=None):
    paint = {'line-color': color, 'line-width': size}
    if dash:
        paint['line-dasharray'] = dash
    layer(name, 'line', source, paint, minimum, where,
          {'line-join': 'round', 'line-cap': 'butt' if dash else 'round'})


layer('paper', 'background', None, {'background-color': land})
for group, color, values in [
    ('urban', '#efede7', 'residential commercial industrial retail'),
    ('forest', '#dce8d3', 'forest wood scrub nature_reserve'),
    ('park', '#e2edd9', 'park garden grass recreation_ground cemetery golf_course meadow'),
]:
    for source in ['land', 'sites']:
        layer(group + '-' + source, 'fill', source, {'fill-color': color}, where=kinds(values))
for source in ['ocean', 'water_polygons']:
    layer(source, 'fill', source, {'fill-color': water})
line('rivers', 'water_lines', water, width(1.2, 3), where=kinds('river'))
line('streams', 'water_lines', water, 1.5, 13, ['!', kinds('river')])
for source in ['pier_polygons', 'bridges', 'buildings']:
    building = source == 'buildings'
    layer(source, 'fill', source, {'fill-color': '#e5e1d9' if building else land},
          14 if building else 0)

for casing in [True, False]:
    for name, values, minimum, start, end in [
        ('street', 'residential living_street service', 12, .7, 5),
        ('road', 'tertiary unclassified', 10, 1, 7),
        ('major', 'primary secondary', 9, 1.45, 9),
        ('express', 'motorway trunk', 0, 1.8, 10.5),
    ]:
        extra = .95 if casing else 0
        color = '#fffbea' if name == 'express' else '#fff'
        line(name + ('-edge' if casing else ''), 'streets', '#dbd8d0' if casing else color,
             width(start + extra, end + extra), minimum, kinds(values))
line('paths', 'streets', '#ccc5b9', 1, 14, kinds('footway path pedestrian steps'), [2, 2])

rail = kinds('rail light_rail subway monorail tram funicular narrow_gauge')
# Shortbread describes each track separately. Keep the stroke below the
# spacing of a typical parallel pair as the tracks become distinguishable.
service = ['to-boolean', ['get', 'service']]
line('service-rail', 'streets', '#a6acaf',
     ['interpolate', ['linear'], ['zoom'], 16, .8, 18, 1.5],
     16, ['all', rail, service])
line('rail', 'streets', '#92999d',
     ['interpolate', ['linear'], ['zoom'], 9, .9, 12, .65, 14, .7, 16, 1.4, 18, 2.4],
     where=['all', rail, ['!', service]])

stations = ['all', ['==', ['geometry-type'], 'Point'],
            kinds('railway_station station halt tram_stop subway_station')]
layer('stations', 'circle', 'public_transport', {
    'circle-radius': 2.5, 'circle-color': '#fff', 'circle-stroke-width': 1.3,
    'circle-stroke-color': '#536677'}, 11, stations)


def caption(name, where, minimum, size, color, station=False):
    layer(name, 'symbol', 'public_transport' if station else 'place_labels',
          {'text-color': color, 'text-halo-color': land, 'text-halo-width': 1.6},
          minimum, ['all', ['has', 'name'], where], {
              'text-field': ['get', 'name'], 'text-font': ['sans-serif'],
              'text-size': size, 'text-padding': 4,
              'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
              'text-radial-offset': .55 if station else .2,
          })


def geography():
    with Path(__file__).with_name('geography.csv').open(encoding='utf-8') as data:
        for row in csv.DictReader(data):
            yield dict(type='Feature', id=int(row['id']),
                       geometry=dict(type='Point', coordinates=[float(row['lon']), float(row['lat'])]),
                       properties=dict(name=row['name'], kind=row['kind'], zoom=int(row['zoom'])))


def area_labels(name, minimum, where, island=False, source='geography'):
    size = ['interpolate', ['linear'], ['zoom'], 6, 11, 8, 14] if minimum < 9 else 12
    layout = {'text-field': ['get', 'name'], 'text-font': ['sans-serif'],
              'text-letter-spacing': .12, 'text-padding': 2, 'text-max-width': 16,
              'text-size': size}
    paint = {'text-color': '#596e4e' if island else '#336f8b',
             'text-halo-color': land if island else '#d9ecf3', 'text-halo-width': 1.5}
    layer(name, 'symbol', source, paint, minimum, where, layout)


# Later symbol layers have priority during placement.
for zoom, island in [(10, True), (9, False), (6, False), (6, True), (5, True)]:
    family = 'islands' if island else 'coast'
    area_labels(f'{family}-{zoom}', zoom,
                ['all', ['==', ['get', 'zoom'], zoom],
                 ['==', kinds('ISL ISLS'), island]], island)
area_labels('lakes', 7, ['all', kinds('water reservoir'), ['has', 'name'],
                         ['in', '湖', ['get', 'name']],
                         ['>=', ['get', 'way_area'], 10000000]], source='water_polygons_labels')
caption('districts', kinds('quarter neighbourhood'), 13, 11, '#868581')
caption('towns', kinds('town village suburb borough'), 10, 12, '#707775')
caption('station-names', stations, 11, 11, '#536677', True)
city = kinds('city state_capital capital')
population = ['to-number', ['get', 'population'], 0]
for minimum, low, high, size in [(10, 0, 120000, 12), (9, 120000, 350000, 13),
                                  (0, 350000, 100000000, 15)]:
    caption(f'cities-{minimum}', ['all', city, ['>=', population, low],
                                  ['<', population, high]], minimum, size, '#53616a')

assert len({item['id'] for item in layers}) == len(layers)
print(json.dumps(dict(version=8, name='Japan ÖV', sources={'geography': {
    'type': 'geojson', 'data': dict(type='FeatureCollection', features=list(geography())),
    'attribution': '<a href="https://www.geonames.org/">GeoNames</a> adapted '
                   '(<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
}, 'shortbread': {
    'type': 'vector', 'maxzoom': 14,
    'tiles': ['https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt'],
    'attribution': '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors · ODbL</a>',
}}, layers=layers), ensure_ascii=False, separators=(',', ':')))
