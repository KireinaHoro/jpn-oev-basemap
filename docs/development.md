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
Shared helpers generate casings and tracks at matching zoom levels. Keep
labels above linework and place high-priority symbols last. Use the
[style specification](https://maplibre.org/maplibre-style-spec/) for expressions
and the [cartography guide](cartography.md) for the intended hierarchy.

The browser runtime and style validator are pinned independently in
[flake.nix](../flake.nix). When upgrading, check the distribution filenames,
worker imports, licence and compatibility of the validator with the runtime.
Nix builds use tracked files and require no live tile access.

## Visual checks

Use the demo presets to compare regional coverage, dense stations in Osaka,
Kyoto’s street grid and the waterfront in Kobe. Pan across tile boundaries
and verify that the attribution, Japanese names and tunnel strokes remain
legible. Test a narrow viewport. Check the browser console for style and
worker errors. For performance comparisons record viewport, device pixel
ratio, cache state and whether WebGL is hardware accelerated.
