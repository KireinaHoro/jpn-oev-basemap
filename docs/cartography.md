# Basemap design principles

The map should help a traveller in Japan answer three questions at a glance.
Which rail corridor connects these places? What landmarks orient me along
the route? How do I reach the station on foot?

## Priorities

1. **Make rail easy to follow.** Take inspiration from the visual hierarchy
   of SBB’s Trafimage maps. Keep roads, land cover and buildings quiet enough
   to trace a railway across a city. Reveal individual tracks, service lines
   and walking connections as the reader zooms in.
2. **Work alone and with overlays.** A plain MapLibre map should be useful
   without a journey selected. Keep station points and names in separate
   [style layers](integration.md#station-overlays). An application should be
   able to replace one station name with its own badge while preserving the
   rest of the network. Leave strong route colours to the application.
3. **Give the reader geographic context.** Use local Japanese names. At a
   regional scale, a large island, bay or lake can explain the shape of a
   route as well as a city name. Show significant features while the reader
   can still see their extent. Give stations priority in crowded local views.
4. **Minimise data dependencies.** Prefer a single upstream dataset and
   one tile service where coverage allows. Count the work of refreshing,
   licensing, attributing and adapting each source. A small reproducible
   supplement can be justified by a visible gap. Keep it independent of
   individual journeys and document when it can be retired.

## Choosing a tile source

Test actual tiles at the zooms readers use. A field in a schema says little
about which features survive generalisation. For Kansai, check whether
淡路島 and 大阪湾 fit beside the cities at zooms 6–7 on a phone and 8 on a
desktop. Then check parallel lines at Osaka, distinct stations at Umeda and
the approach to 稲荷. Keep the style portable and the build offline.

The current style uses [Shortbread](https://shortbread-tiles.org/schema/1.0/)
and an embedded GeoNames extract. This means one live tile service and two
data sources. Shortbread starts island labels at zoom 10 and lacks a bay
class. Retire the extract when a provider supplies equivalent regional
labels, or when an OSM-only build can derive them with less maintenance.
A second live tile service solely for labels would add requests and another
point of failure.

[OpenMapTiles](https://openmaptiles.org/docs/schema/) supports islands in
`place` and bays in `water_name`. The [OpenFreeMap planet tiles](https://tiles.openfreemap.org/planet)
provide a useful comparison. These are observations from the
`20261227_080001_pt` build (tileset version 3.16.0). Coverage can vary by provider and build.

| Check | Observed data | Consequence |
| --- | --- | --- |
| 淡路島 near 134.829° E, 34.388° N | Absent at z6–7, present as an island point at z8 | Covers the desktop overview only |
| 大阪湾 near 135.162° E, 34.516° N | Absent at z6–12, present as a bay point at z13–14 | Misses both overview scales |
| 琵琶湖 | Named line at z7–9 | Needs line placement instead of the current lake point rule |
| Osaka Station | Seven non-service rail crossings at z9 and eight at z14 along 135.496° E between 34.700° and 34.706° N | Parallel tracks still need visual treatment |
| 梅田, 大阪梅田, 稲荷 and 御陵 | Named railway points in `poi` at z12 | Station overlays are feasible with new filters |

Changing to this provider would require adapting layer names, feature
classes, attribution and label placement while retaining a supplement.
Keep Shortbread until a candidate improves the map or reduces that work.

### Could OSM supply the coastal supplement?

An OSM-only supplement would still be a small static dataset embedded in
the style. It would replace the GeoNames refresh with a geometry extraction
step. Readers would continue to fetch only Shortbread tiles from a live
map service. The rail routing graph lacks coastlines and cannot supply
this data.

A test with the [Geofabrik Kansai extract](https://download.geofabrik.de/asia/japan/kansai.html)
dated 2026-12-29 produced both 淡路島 and 大阪湾 at zoom 6. The following
rules illustrate how to rank features without population or translation
counts.

| Geometry | Candidate placement | Example |
| --- | --- | --- |
| Island polygon | Use the centroid when well inside the largest component. Otherwise use the centre of its largest inscribed circle. Rank by area. | 淡路島 covers approximately 588 km². |
| Bay point | Keep the mapped point. Use distance to the nearest coastline to estimate room for text. | 大阪湾 has roughly 10 km of clearance. |
| Strait line | Use the midpoint along the line. | 明石海峡 fits at a closer scale. |

Coastal clearance estimates available space for text. Bay area remains unknown.
The test used 100 km² of island area or 5 km of water clearance for
regional labels. These thresholds need checking in other regions.

OSM added ポートアイランド and 六甲アイランド in the test, but the regional
output lacked 播磨灘. Some relations extend beyond extract boundaries.
For example, 伊勢湾 lacked member ways needed to assemble its polygon.
A migration needs a [Japan-wide extract](https://download.geofabrik.de/asia/japan.html),
a report of incomplete relations and point-only features, and a comparison
of visible names at phone and desktop scales. Keep source IDs and OSM
attribution with any published extract. The current build continues to
use GeoNames.

## Visual hierarchy

At regional scale, pale blue water and muted woodland make the outline of
Osaka Bay and the surrounding mountains legible. Darker rail lines cross
those backgrounds with a solid stroke. Smaller roads enter as the reader
zooms in. At street scale, buildings and pedestrian paths provide context
for the walk to the station.

| MapLibre zoom | Detail when present in the source |
| --- | --- |
| Regional | Cities, land cover, water, expressways and railways |
| 9–10 | Major and local roads, smaller cities and districts |
| 11–13 | Station dots and names, residential streets and neighbourhoods |
| 14–15 | Buildings and pedestrian paths |
| 16 and above | Sidings, crossovers and other service tracks |

Surface, subway and tunnel tracks share the same solid stroke across operators.
Shortbread supplies separate tracks without a shared corridor identifier.
At zooms 12–14 a narrow stroke keeps close pairs from forming heavy bands.
The stroke widens as the tracks separate on screen. Service tracks appear
at zoom 16 with a lighter stroke. The style preserves every main track,
including branches at junctions.

The map uses local OSM names and browser fonts, so Japanese typeface coverage
depends on the device. City names may shift to avoid other text. Station
dots remain at the mapped point, with the name beside them. At dense
interchanges some labels must wait until the reader zooms in.

The network represents mapped infrastructure. A rail line alone says
nothing about the current timetable, fares or which trains run through.
Applications supply any selected services, routes, operator artwork or
personal annotations in separate layers.

## Geographic names

Muted green identifies islands and blue identifies water. City and station
symbols take precedence in crowded areas. Shortbread supplies lake points
with 湖 in their name and a mapped area of at least 10 million square metres.
[GeoNames](integration.md#data-and-service-policy) supplies regional island
and coastal anchors. The coastal and island labels disappear at zoom 13.

Island population determines the starting zoom. Islands with at least a
million residents appear at zoom 5, those with at least 10,000 at zoom 6
and the rest at zoom 10. Seas appear at zoom 6, as do bays with both
English and Japanese names. Other bays, straits and named sea channels enter at
zoom 9. Language coverage is a rough indicator of prominence because the
gazetteer does not supply bay areas. Small features can still be misplaced
or omitted. Check 淡路島 and 大阪湾 together in the Kansai overview.

## Inspiration and independence

Design choices follow Japanese geography, route density, writing systems and the
[Shortbread fields](https://vector.openstreetmap.org/shortbread_v1/tilejson.json)
available to the renderer. Compare changes against real Japanese locations,
especially Osaka’s parallel tracks, Kyoto’s street grid and Kobe’s waterfront.

Choose colours, widths, label rules and symbols independently. Do not trace
screenshots or import SBB tiles, style definitions, fonts, sprites, marks
or logos. The [SBB client repository](https://github.com/SchweizerischeBundesbahnen/journey-maps-client-flutter)
and the hosted map resources are separate works. This project has no
affiliation with SBB. See [integration](integration.md#data-and-service-policy)
for the data actually used by the demo.
