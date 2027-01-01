# Japan ÖV basemap

A standalone MapLibre style for exploring public transport in Japan. Railways
and station names take priority over roads. The browser draws Shortbread v1
vector tiles using WebGL and local fonts. Island and coastal labels are
adapted from [GeoNames](https://www.geonames.org/) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Preview

Run `nix run` and open [the local demo](http://127.0.0.1:8080/). Use
`nix run -- 9000` for another port. The demo includes MapLibre GL JS and offers
regional, Osaka, Kobe, Kyoto and Tokyo views. It fetches tiles as you explore.

## Embed

Run `nix build` and serve `result/style.json`. In a MapLibre GL JS 6 application
with a sized map container, pass the style URL to the map constructor.

```js
import {Map} from 'maplibre-gl';

new Map({container: 'map', style: '/style.json', center: [135.497, 34.703], zoom: 13});
```

- [Integration](docs/integration.md) covers the API, tile providers, attribution and overlays.
- [Design principles](docs/cartography.md) cover rail hierarchy, station overlays, geographic context and data source choices.
- [Development](docs/development.md) describes the source layout, tests and preview workflow.
