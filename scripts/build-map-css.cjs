/** Leaflet's unused raster layer/default-marker URLs are unsupported by Expo CSS; our map uses circle markers. */
const fs = require("node:fs"),
  path = require("node:path");
const css = fs.readFileSync(
  require.resolve("leaflet/dist/leaflet.css"),
  "utf8",
);
const license = fs.readFileSync(
  path.join(path.dirname(require.resolve("leaflet/package.json")), "LICENSE"),
  "utf8",
);
const output =
  `/* Generated from Leaflet 1.9.4. Regenerate with npm run assets:map-css.\n${license}\n*/\n` +
  css.replace(
    /background-image:\s*url\(images\/[^)]+\);/g,
    "/* Unused default raster icon omitted: Craftly uses circle markers. */",
  );
fs.writeFileSync(
  path.join(__dirname, "../src/features/location/leaflet.css"),
  output,
);
