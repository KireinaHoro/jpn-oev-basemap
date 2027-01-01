# Using the style

The default output contains a standard MapLibre style document. Applications
can load it by URL or pass the parsed object to MapLibre GL JS 6. The style
has no dependency on a journey archive, application script or custom renderer.

## Browser setup

Copy `result/style.json` from `nix build` to your site. If you need the browser
runtime, build `nix build .#maplibre --out-link runtime` and serve the entire
output under `/maplibre/`. Keep the worker alongside the main module, serve
both as JavaScript and include the licence. See [the demo](../demo.html).

```html
<link rel="stylesheet" href="/maplibre/maplibre-gl.css">
<div id="map" style="height: 60vh"></div>
<script type="module">
  import {Map} from '/maplibre/maplibre-gl.mjs';
  const map = new Map({
    container: 'map', style: '/style.json', center: [135.32, 34.69], zoom: 8
  });
</script>
```

The runtime needs WebGL 2. Without a glyph endpoint MapLibre GL JS 6
rasterises text locally. Install a Japanese font on the viewing device.
The browser must be allowed to start the module worker and fetch vector tiles.

## Sources and overlays

To change providers, fetch the JSON first and replace
`style.sources.shortbread.tiles`, `maxzoom` and `attribution` before constructing
the map. The source must provide the same Shortbread v1 fields. Use absolute
asset URLs when passing a parsed style object.

Add application sources and layers after `style.load`. Use unique IDs.
Symbol layers participate in MapLibre collision detection. HTML annotations
require their own placement rules. Keep itinerary geometry, selection state
and any fallback policy in the application.

## Station overlays

The `stations` circle layer and `station-names` symbol layer use the same
Shortbread `public_transport` points. Change the text independently of the
marker. For example, after the style loads, use

```js
map.setPaintProperty('station-names', 'text-color', '#34495e');
```

For selective replacement, match a local name and a nearby location.
Names repeat across Japan. Keep the original station filter when narrowing
the layer. If an overlay label cannot fit, allow the original label to appear.
During camera flights, synchronise both labels in the same placement pass.
MapLibre feature state can switch opacity without rebuilding tile layouts
when the source has usable feature IDs. The application owns this behaviour.

## Data and service policy

The style embeds a filtered, reformatted extract of [GeoNames](https://www.geonames.org/)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retain
the attribution on the `geography` source alongside the OSM credit.
The extract contains Japanese coastal names, points and derived display
thresholds. No GeoNames request is made at runtime.

The demo uses [OSM Shortbread](https://vector.openstreetmap.org/shortbread_v1/tilejson.json).
The [OSMF vector tile policy](https://operations.osmfoundation.org/policies/vector/)
requires visible attribution, a valid browser referrer and normal HTTP caching.
Use the service for interactive views only. Bulk downloads and offline
prefetching are prohibited. The service has no availability guarantee.
Keep the URL configurable and check the provider’s policy before deployment.

The browser connects to the provider directly. For a different source, check
its schema, CORS headers, zoom coverage and attribution requirements. Retain
the [OpenStreetMap credit](https://www.openstreetmap.org/copyright) for OSM
data.
