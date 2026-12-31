# Development

## Build and preview

| Command | Output |
| --- | --- |
| `nix build` | Browser bundle and third-party notices in `result/` |
| `nix build .#demo` | Complete demo including Leaflet and a static HTML entry point |
| `nix run` | Local preview at [127.0.0.1:8080](http://127.0.0.1:8080/) |
| `nix flake check` | Build checks and Node tests for the current system |

Nix uses tracked files. Stage new source files before testing. The flake
pins the decoder dependencies by hash. Update their licence collection and
tests alongside version changes. The production bundle expects the host’s
Leaflet instance. Only the demo packages Leaflet itself.

## Rendering pipeline

1. [The Leaflet adapter](../src/leaflet.mjs) owns requests, cancellation and
   the visible tile cache. Overzoomed tiles share a decoder result until
   the last referencing canvas is unloaded.
2. [The decoder](../src/tiles.mjs) converts Shortbread features to local
   paths and point labels. Skip unpainted features before decoding geometry.
   Batch paths between features to keep canvas operations bounded and
   polygon holes intact.
3. [The style](../src/style.mjs) selects features and sets stroke widths,
   colours and label priorities. Keep related zoom thresholds here.
4. [The label pass](../src/labels.mjs) draws names in a shared viewport
   canvas to avoid collisions across tile boundaries. Applications can
   [reserve space](integration.md#leaflet-interface) for custom overlays.

## Verification

Keep automated tests in [tests/](../tests/) independent of live services.
Exercise classification, overzoom addressing, path batching, label layout
and host exclusions with small fixtures. For changes to map behaviour,
open the standalone demo, zoom from the region to a station, pan across a
tile boundary and resize the window. Remove and re-add the layer using
`base.remove()` and `base.addTo(map)` in the demo console. Check that a
single label canvas remains and attribution is still visible.

Use the browser profiler when changing the decoder. Compare main-thread
work at the same location and zoom, including a dense city and a regional
view. Check the [cartography guide](cartography.md) before changing the style.
