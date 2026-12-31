# Cartographic direction

The map should help someone following Japanese public transport answer two
questions at a glance. Which rail corridor connects these cities? Where is
the station relative to nearby streets, rivers and other stations?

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

## Inspiration and independence

SBB’s Trafimage maps inspire the emphasis on public transport, restrained
backgrounds and clear station hierarchy. The specific design choices here
come from Japanese geography, route density, writing systems and the
[Shortbread fields](https://vector.openstreetmap.org/shortbread_v1/tilejson.json)
available to the renderer. Compare changes against real Japanese locations,
especially Osaka’s parallel tracks, Kyoto’s street grid and Kobe’s waterfront.

Choose colours, widths, label rules and symbols independently. Do not trace
screenshots or import SBB tiles, style definitions, fonts, sprites, marks
or logos. The [SBB client repository](https://github.com/SchweizerischeBundesbahnen/journey-maps-client-flutter)
and the hosted map resources are separate works. This project has no
affiliation with SBB. See [integration](integration.md#data-and-service-policy)
for the data actually used by the demo.
