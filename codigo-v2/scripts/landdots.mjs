// Gera a grade hexagonal de pontos de terra (equiretangular) uma única vez.
import { readFileSync, writeFileSync } from 'fs';
import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';
const topo = JSON.parse(readFileSync(new URL('../node_modules/world-atlas/land-50m.json', import.meta.url)));
const land = feature(topo, topo.objects.land);
const LAT_TOP = 78, LAT_BOT = -56, STEP = 1.6; // graus
const dots = [];
let row = 0;
for (let lat = LAT_TOP; lat >= LAT_BOT; lat -= STEP * 0.866, row++) {
  const off = row % 2 ? STEP / 2 : 0;
  for (let lon = -180 + off; lon < 180; lon += STEP) {
    if (geoContains(land, [lon, lat])) dots.push([Math.round(lon * 10) / 10, Math.round(lat * 10) / 10]);
  }
}
writeFileSync(new URL('../src/landdots.json', import.meta.url), JSON.stringify({ top: LAT_TOP, bot: LAT_BOT, step: STEP, dots }));
console.log('dots', dots.length);
