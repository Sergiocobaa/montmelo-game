import fs from 'node:fs';
import path from 'node:path';

// Montmeló urban core bounding box (covers the entire town center, station, Plaça de la Vila,
// Riu Congost/Besòs, neighborhoods, parks, sports zones, AP-7/C-17 access roads)
// Center roughly at Plaça de la Vila: 41.5546, 2.2495
const BBOX = {
  south: 41.5465,
  west: 2.2400,
  north: 41.5615,
  east: 2.2585,
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const query = `
[out:json][timeout:60];
(
  way["building"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  relation["building"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["highway"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["railway"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["waterway"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["natural"~"water|wood|scrub|grassland|park"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["leisure"~"park|garden|pitch|playground|sports_centre|track"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["landuse"~"grass|forest|recreation_ground|village_green|meadow|cemetery|residential|industrial|commercial"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["place"~"square"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  node["natural"="tree"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  node["amenity"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  node["railway"="station"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  node["place"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  node["highway"~"crossing|traffic_signals|bus_stop"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
);
out body;
>;
out skel qt;
`.trim();

async function fetchOverpass() {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    console.log(`Querying ${endpoint}...`);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'MontmeloGameBuilder/1.0',
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) {
        console.warn(`Endpoint returned HTTP ${res.status}, trying next...`);
        continue;
      }
      const data = await res.json();
      if (data && Array.isArray(data.elements) && data.elements.length > 0) {
        console.log(`Success! Received ${data.elements.length} OSM elements.`);
        return data;
      }
    } catch (err) {
      console.warn(`Failed on ${endpoint}:`, err.message);
    }
  }
  throw new Error('All Overpass endpoints failed.');
}

const outDir = path.resolve('data');
fs.mkdirSync(outDir, { recursive: true });
const osmData = await fetchOverpass();
const outPath = path.join(outDir, 'montmelo-osm-raw.json');
fs.writeFileSync(outPath, JSON.stringify(osmData));
console.log(`Saved raw OSM data to ${outPath} (${(fs.statSync(outPath).size / 1024 / 1024).toFixed(2)} MB)`);
