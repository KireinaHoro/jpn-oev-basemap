# Japan ÖV basemap

An independent Leaflet layer for exploring public transport in Japan. Railways
and station names take priority over roads. The browser draws Shortbread v1
vector tiles on canvas using local fonts. A plain Leaflet map is enough.

## Preview

Run `nix run` and open [the local demo](http://127.0.0.1:8080/). Use
`nix run -- 9000` for another port. The demo includes Leaflet and offers
regional, Osaka, Kobe, Kyoto and Tokyo views. It fetches tiles as you explore.

## Embed

Serve the two files from `nix build` alongside your application. Load
`renderer.js` after Leaflet, then add the layer to your map.

```js
const map = L.map('map').setView([34.703, 135.497], 14);
L.jpnOevBasemap(
    'https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt'
).addTo(map);
```

- [Integration](docs/integration.md) covers the API, tile providers, attribution and overlays.
- [Cartography](docs/cartography.md) explains the Japanese rail hierarchy and the influence of Swiss public transport maps.
- [Development](docs/development.md) describes the source layout, tests and preview workflow.
