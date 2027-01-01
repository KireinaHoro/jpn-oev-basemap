{
  description = "Rail-oriented Shortbread vector basemap for MapLibre";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  outputs = { self, nixpkgs }:
    let
      eachSystem = nixpkgs.lib.genAttrs [
        "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin"
      ];
    in {
      packages = eachSystem (system: let
        pkgs = nixpkgs.legacyPackages.${system};
        runtime = pkgs.fetchurl {
          url = "https://registry.npmjs.org/maplibre-gl/-/maplibre-gl-6.23.1.tgz";
          hash = "sha256-RzdRLhw4pcpIITZp6JXIvyLuGMlnkXkAEX+CnZrvCM0=";
        };
      in rec {
        default = pkgs.runCommand "jpn-oev-style" {} ''
          mkdir -p "$out"
          cp ${./style.py} style.py
          cp ${./geography.csv} geography.csv
          ${pkgs.python3}/bin/python style.py > "$out/style.json"
        '';
        maplibre = pkgs.runCommand "maplibre-gl-6.23.1" {} ''
          mkdir -p "$out"
          cd "$out"
          tar -xf ${runtime} --strip-components=2 package/dist/maplibre-gl{,-worker}.mjs package/dist/maplibre-gl.css
          tar -xOf ${runtime} package/LICENSE.txt > LICENSE.txt
        '';
        demo = pkgs.runCommand "jpn-oev-demo" {} ''
          mkdir -p "$out"
          cp ${default}/style.json "$out"
          cp -r ${maplibre} "$out/maplibre"
          cp ${./demo.html} "$out/index.html"
        '';
      });
      checks = eachSystem (system: let
        pkgs = nixpkgs.legacyPackages.${system};
        inherit (self.packages.${system}) default demo;
        validator = pkgs.fetchurl {
          url = "https://registry.npmjs.org/@maplibre/maplibre-gl-style-spec/-/maplibre-gl-style-spec-27.6.0.tgz";
          hash = "sha256-mXbznG3jXOrTy0UMN1xw/MMPdNiS+OSxRHTsGfBkC2g=";
        };
      in {
        inherit default demo;
        style = pkgs.runCommand "validate-style" {} ''
          tar -xOf ${validator} package/dist/gl-style-validate.cjs > validate.cjs
          ${pkgs.nodejs}/bin/node validate.cjs ${default}/style.json
          touch "$out"
        '';
      });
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
