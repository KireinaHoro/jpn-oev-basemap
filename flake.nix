{
  description = "Rail-oriented Shortbread vector basemap for Leaflet";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  outputs = { self, nixpkgs }:
    let
      eachSystem = nixpkgs.lib.genAttrs [
        "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin"
      ];
    in {
      packages = eachSystem (system: let
        pkgs = nixpkgs.legacyPackages.${system};
        leaflet = pkgs.fetchurl {
          url = "https://registry.npmjs.org/leaflet/-/leaflet-1.9.4.tgz";
          hash = "sha256-hMZaJW5QZXiW9UwzvYV7aEnr6UyBeAO+gYvzKj3eC3c=";
        };
        decoder = pkgs.fetchurl {
          url = "https://registry.npmjs.org/@mapbox/vector-tile/-/vector-tile-3.0.0.tgz";
          hash = "sha256-CPAeOdFDytWxBqdWE5RmOwoCDWoGisrG+nTeRlc57bY=";
        };
        points = pkgs.fetchurl {
          url = "https://registry.npmjs.org/@mapbox/point-geometry/-/point-geometry-1.1.0.tgz";
          hash = "sha256-m/ICCCukFO+Z2CykZkRb/t3/NjGSLPp0+bTOXKr94Dg=";
        };
        pbf = pkgs.fetchurl {
          url = "https://registry.npmjs.org/pbf/-/pbf-5.2.1.tgz";
          hash = "sha256-V4mbxcTOFaHkH9kFW+RiG06rPneX2V1fhcd0VmayPyo=";
        };
      in {
        demo = pkgs.runCommand "jpn-oev-demo" {} ''
          mkdir -p "$out/leaflet"
          tar -xf ${leaflet} --strip-components=2 -C "$out/leaflet" \
            package/dist/leaflet.js package/dist/leaflet.css package/dist/images
          tar -xOf ${leaflet} package/LICENSE > "$out/leaflet/LICENSE"
          cp ${self.packages.${system}.default}/* "$out/"
          cp ${./demo.html} "$out/index.html"
        '';
        default = pkgs.runCommand "jpn-oev-basemap" {
          nativeBuildInputs = [ pkgs.esbuild pkgs.nodejs ];
        } ''
          mkdir -p node_modules/@mapbox/{vector-tile,point-geometry} node_modules/pbf "$out"
          tar -xf ${decoder} --strip-components=1 -C node_modules/@mapbox/vector-tile
          tar -xf ${points} --strip-components=1 -C node_modules/@mapbox/point-geometry
          tar -xf ${pbf} --strip-components=1 -C node_modules/pbf
          cp -r ${./src} src
          cp -r ${./tests} tests
          node --test tests/*.mjs
          esbuild src/leaflet.mjs --bundle --minify --target=es2022 --outfile="$out/renderer.js"
          for dep in node_modules/@mapbox/* node_modules/pbf; do
            echo "''${dep#node_modules/}"
            cat "$dep"/LICENSE*
            echo
          done > "$out/licenses.txt"
          sed -i '1i/*! Vector decoder licenses: ./licenses.txt */' "$out/renderer.js"
        '';
      });
      checks = eachSystem (system: { inherit (self.packages.${system}) default demo; });
      apps = eachSystem (system: let
        pkgs = nixpkgs.legacyPackages.${system};
        serve = pkgs.writeShellApplication {
          name = "jpn-oev-preview";
          text = ''
            exec ${pkgs.python3}/bin/python -m http.server --bind 127.0.0.1 \
              --directory ${self.packages.${system}.demo} "''${1:-8080}"
          '';
        };
      in { default = { type = "app"; program = "${serve}/bin/jpn-oev-preview"; }; });
    };
}
