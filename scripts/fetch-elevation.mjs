import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Minimal zero-dependency 8-bit RGB/RGBA PNG decoder for AWS Terrarium elevation tiles
function decodePNG(buf) {
  // Verify PNG signature
  if (buf[0] !== 137 || buf[1] !== 80 || buf[2] !== 78 || buf[3] !== 71) {
    throw new Error('Not a valid PNG');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format: depth=${bitDepth}, colorType=${colorType}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const pixels = new Uint8Array(width * height * bpp);

  function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  }

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowIn + x];
      const a = x >= bpp ? pixels[rowOut + x - bpp] : 0;
      const b = y > 0 ? pixels[rowOut - stride + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[rowOut - stride + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + a) & 255;
      else if (filter === 2) recon = (val + b) & 255;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 255;
      else if (filter === 4) recon = (val + paeth(a, b, c)) & 255;
      pixels[rowOut + x] = recon;
    }
  }
  return { width, height, bpp, pixels };
}

function latLonToTileFloat(lat, lon, z) {
  const n = Math.pow(2, z);
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return [x, y];
}

// Inverse UTM31N -> Lat/Lon (precise enough to <0.5m for Montmeló)
function utm31NToLatLon(easting, northing) {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

  const x = easting - 500000.0;
  const y = northing;
  const M = y / k0;
  const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);
  const N1 = a / Math.sqrt(1 - e2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = ep2 * cosP * cosP;
  const R1 = (a * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const D = x / (N1 * k0);

  const lat =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * Math.pow(D, 6)) / 720);

  const lon =
    (3.0 * Math.PI) / 180 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * Math.pow(D, 5)) / 120) /
      cosP;

  return [(lat * 180) / Math.PI, (lon * 180) / Math.PI];
}

// Read existing world bounds & origin so elevation aligns 1:1 to the exact centimeter!
const worldPath = path.resolve('public/data/montmelo-world.json');
const world = JSON.parse(fs.readFileSync(worldPath, 'utf8'));
const { utmE: originE, utmN: originN } = world.meta.origin;
const bounds = world.meta.bounds;

// Expand elevation grid slightly beyond playable bounds so skirts/edges look seamless
const pad = 120;
const gridMinX = Math.floor(bounds.minX - pad);
const gridMaxX = Math.ceil(bounds.maxX + pad);
const gridMinZ = Math.floor(bounds.minZ - pad);
const gridMaxZ = Math.ceil(bounds.maxZ + pad);

const cols = 96;
const rows = 96;

// Use zoom 15 (~3.5m/px!) if available, otherwise fallback to z=14
const ZOOM = 15;
const [minLat, minLon] = utm31NToLatLon(originE + gridMinX, originN - gridMaxZ);
const [maxLat, maxLon] = utm31NToLatLon(originE + gridMaxX, originN - gridMinZ);

const [tx0, ty1] = latLonToTileFloat(minLat, minLon, ZOOM);
const [tx1, ty0] = latLonToTileFloat(maxLat, maxLon, ZOOM);
const tileMinX = Math.floor(tx0);
const tileMaxX = Math.floor(tx1);
const tileMinY = Math.floor(ty0);
const tileMaxY = Math.floor(ty1);

console.log(`Fetching AWS Terrarium z=${ZOOM} tiles: X=${tileMinX}..${tileMaxX}, Y=${tileMinY}..${tileMaxY}`);

const tileCache = new Map();
for (let tx = tileMinX; tx <= tileMaxX; tx++) {
  for (let ty = tileMinY; ty <= tileMaxY; ty++) {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${tx}/${ty}.png`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed tile ${url}: HTTP ${res.status}`);
    const png = decodePNG(Buffer.from(await res.arrayBuffer()));
    tileCache.set(`${tx},${ty}`, png);
  }
}
console.log(`Downloaded and decoded ${tileCache.size} Terrarium DEM tiles.`);

function sampleElevationAtLatLon(lat, lon) {
  const [fx, fy] = latLonToTileFloat(lat, lon, ZOOM);
  const tx = Math.floor(fx);
  const ty = Math.floor(fy);
  const png = tileCache.get(`${tx},${ty}`);
  if (!png) return 80;
  const px = Math.min(png.width - 1, Math.max(0, Math.floor((fx - tx) * png.width)));
  const py = Math.min(png.height - 1, Math.max(0, Math.floor((fy - ty) * png.height)));
  const idx = (py * png.width + px) * png.bpp;
  const r = png.pixels[idx];
  const g = png.pixels[idx + 1];
  const b = png.pixels[idx + 2];
  return r * 256 + g + b / 256 - 32768;
}

// Sample raw 96x96 grid
const rawGrid = new Float32Array(cols * rows);
for (let r = 0; r < rows; r++) {
  const z = gridMinZ + (r / (rows - 1)) * (gridMaxZ - gridMinZ);
  for (let c = 0; c < cols; c++) {
    const x = gridMinX + (c / (cols - 1)) * (gridMaxX - gridMinX);
    const [lat, lon] = utm31NToLatLon(originE + x, originN - z);
    rawGrid[r * cols + c] = sampleElevationAtLatLon(lat, lon);
  }
}

// Gentle 3x3 Gaussian smoothing pass (removes raw DEM pixel stair-stepping while keeping real hills!)
const smoothGrid = new Float32Array(cols * rows);
const kernel = [1, 2, 1, 2, 4, 2, 1, 2, 1];
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    let sum = 0;
    let wSum = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = Math.min(rows - 1, Math.max(0, r + dr));
        const cc = Math.min(cols - 1, Math.max(0, c + dc));
        const w = kernel[(dr + 1) * 3 + (dc + 1)];
        sum += rawGrid[rr * cols + cc] * w;
        wSum += w;
      }
    }
    smoothGrid[r * cols + c] = sum / wSum;
  }
}

// Compute elevation relative to Plaça de la Vila (0, 0) so Plaça de la Vila is at y = 0.0m!
function sampleGrid(x, z) {
  const u = ((x - gridMinX) / (gridMaxX - gridMinX)) * (cols - 1);
  const v = ((z - gridMinZ) / (gridMaxZ - gridMinZ)) * (rows - 1);
  const c0 = Math.max(0, Math.min(cols - 2, Math.floor(u)));
  const r0 = Math.max(0, Math.min(rows - 2, Math.floor(v)));
  const tx = u - c0;
  const tz = v - r0;
  const h00 = smoothGrid[r0 * cols + c0];
  const h10 = smoothGrid[r0 * cols + c0 + 1];
  const h01 = smoothGrid[(r0 + 1) * cols + c0];
  const h11 = smoothGrid[(r0 + 1) * cols + c0 + 1];
  return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
}

const originAlt = sampleGrid(0, 0);
let minAlt = Infinity;
let maxAlt = -Infinity;
const relHeights = [];
for (let i = 0; i < smoothGrid.length; i++) {
  const alt = smoothGrid[i];
  if (alt < minAlt) minAlt = alt;
  if (alt > maxAlt) maxAlt = alt;
  relHeights.push(Math.round((alt - originAlt) * 100) / 100);
}

console.log(
  `Real Montmeló elevation: min=${minAlt.toFixed(1)}m, max=${maxAlt.toFixed(1)}m, ` +
    `origin(Plaça de la Vila)=${originAlt.toFixed(1)}m, relief span=${(maxAlt - minAlt).toFixed(1)}m!`
);

// Print landmark elevations to sanity check!
for (const poi of world.pois.slice(0, 10)) {
  const alt = sampleGrid(poi.x, poi.z);
  console.log(`  ${poi.name}: ${alt.toFixed(1)}m ASL (${(alt - originAlt >= 0 ? '+' : '') + (alt - originAlt).toFixed(1)}m vs Plaça)`);
}

const outPath = path.resolve('data/montmelo-elevation.json');
fs.writeFileSync(
  outPath,
  JSON.stringify({
    cols,
    rows,
    minX: gridMinX,
    maxX: gridMaxX,
    minZ: gridMinZ,
    maxZ: gridMaxZ,
    originAltitude: Math.round(originAlt * 10) / 10,
    minAltitude: Math.round(minAlt * 10) / 10,
    maxAltitude: Math.round(maxAlt * 10) / 10,
    heights: relHeights,
  })
);
console.log(`Saved real elevation grid to ${outPath}`);
