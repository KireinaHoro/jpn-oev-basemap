# Development

| Command | Output |
| --- | --- |
| `nix build` | Standalone `result/style.json` |
| `nix build .#maplibre` | Pinned MapLibre GL JS, module worker, CSS and licence |
| `nix build .#demo` | Static site with the style and runtime |
| `nix run` | Local preview at [127.0.0.1:8080](http://127.0.0.1:8080/) |
| `nix flake check` | Build the demo and validate the generated style against the MapLibre style specification |

## Editing the map

[style.py](../style.py) generates the ordered layers with the Python standard
library. Run `python3 style.py > /tmp/style.json` for a quick inspection.
Shared helpers generate road casings and rail strokes. Keep
labels above linework and place high-priority symbols last. Use the
[style specification](https://maplibre.org/maplibre-style-spec/) for expressions
and the [cartography guide](cartography.md) for the intended hierarchy.

The browser runtime and style validator are pinned independently in
[flake.nix](../flake.nix). When upgrading, check the distribution filenames,
worker imports, licence and compatibility of the validator with the runtime.
Nix builds use tracked files and require no live tile access.

## Refreshing coastal names

[geography.csv](../geography.csv) is a derived snapshot of the GeoNames
Japan and Japanese alternate name data from 2027-01-01. The two upstream
files are rolling exports. Keep the generated CSV in Git so builds stay
offline and a data update has a reviewable diff. To refresh from the root
of the checkout, run

```sh
work=$(mktemp -d)
curl -fSL https://download.geonames.org/export/dump/JP.zip -o "$work/places.zip"
curl -fSL https://download.geonames.org/export/dump/alternatenames/JP.zip -o "$work/names.zip"
python3 geography.py "$work/places.zip" "$work/names.zip" > "$work/geography.csv" &&
    cp "$work/geography.csv" geography.csv
git diff -- geography.csv
nix flake check
```

Check changes to IDs, coordinates and Japanese spelling, update the snapshot
date and retain [credit and licence information](integration.md#data-and-service-policy).
The generator joins the files by GeoNames ID and skips historical, colloquial
and romanised variants. Where available, kanji take precedence over readings.

## Visual checks

Use the demo presets to compare regional coverage, dense stations in Osaka,
Kyoto’s street grid and the waterfront in Kobe. Pan across tile boundaries
and verify that the attribution, Japanese names and rail corridors remain
legible. Test a narrow viewport. Check the browser console for style and
worker errors. For performance comparisons record viewport, device pixel
ratio, cache state and whether WebGL is hardware accelerated.
