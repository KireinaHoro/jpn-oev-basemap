# Using the layer

Build with `nix build`. Copy `result/renderer.js` and `result/licenses.txt`
to the same public directory. The application supplies Leaflet and its CSS.
The [demo](../demo.html) uses Leaflet 1.9.4 and the default Web Mercator CRS.

```html
<link rel="stylesheet" href="/leaflet/leaflet.css">
<div id="map" lang="ja" style="height: 60vh"></div>
<script src="/leaflet/leaflet.js"></script>
<script src="/basemap/renderer.js"></script>
<script>
  const map = L.map('map').setView([35.011, 135.768], 13);
  const url = 'https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt';
  const base = L.jpnOevBasemap(url).addTo(map);
</script>
```

## Leaflet interface

`L.jpnOevBasemap(url, options)` returns a fresh `L.GridLayer`. Supply a
Shortbread v1 XYZ template with all three placeholders. The layer uses
512 CSS pixel tiles, supports Leaflet zooms 2–19 and enlarges source tiles
past source zoom 14. Add, remove and re-add it like other Leaflet layers.
Removal releases pending requests, viewport labels and event listeners.

Both options are optional.

| Option | Behaviour |
| --- | --- |
| `attribution` | Trusted HTML for the Leaflet control. Defaults to a linked OpenStreetMap credit. Preserve the required credits when overriding it. |
| `labelFilter(box, label)` | Return true to allow a candidate name at this position. The renderer may try another position if the function returns false. |

The box has `left`, `top`, `right` and `bottom` in CSS pixels relative to
the map container. The label includes `name` and `kind`. Keep the callback
cheap as it runs during movement. For example, reserve room for a custom
control in the top right.

```js
const base = L.jpnOevBasemap(url, {
    labelFilter: box => box.top > 60 || box.right < map.getSize().x - 140
}).addTo(map);
```

Call `base.redrawLabels()` after moving your own overlays. The layer schedules
one label pass on the next frame. It never reads your markers or paths.
The host controls the response to load errors. Leaflet emits `tileerror`
for individual failures. The layer emits `sourceerror` when loading finishes
with no successfully loaded tiles remaining. A host can remove the layer and
offer a different provider or show a notice.

## Data and service policy

The demo uses [OSM Shortbread](https://vector.openstreetmap.org/shortbread_v1/tilejson.json).
The [OSMF vector tile policy](https://operations.osmfoundation.org/policies/vector/)
requires visible attribution, a valid browser referrer and normal HTTP caching.
Use the service for interactive views only. Bulk downloads and offline
prefetching are prohibited. The service has no availability guarantee.
Keep the URL configurable and check the provider’s policy before deployment.

The browser connects to the provider directly. For a different source, check
its schema, CORS headers, zoom coverage and attribution requirements. Retain
the [OpenStreetMap credit](https://www.openstreetmap.org/copyright) for OSM
data and distribute the included decoder notices with the bundle.
