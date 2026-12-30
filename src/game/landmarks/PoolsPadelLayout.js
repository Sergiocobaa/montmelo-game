// Metres in the existing OSM world frame. The fifth court is inferred from the aerial reference.
export const POOLS = [
  { name: 'infantil', x: 148.96, z: 357.3, width: 4.7, length: 8.65, depth: 0.3 },
  { name: 'principal', x: 180.97, z: 362.07, width: 24.44, length: 16.46, depth: 1.65 },
  { name: 'natació', x: 214.1, z: 371.37, width: 9.54, length: 19.5, depth: 1.4 },
];

export const PADEL_COURTS = [
  [177.99, 426.38], [189.94, 424.28], [200.72, 420.04],
  [211.59, 418.12], [223.05, 416.02],
];

export const POOL_TERRACE_Y = -8.15;
export const COURT_TERRACE_Y = -9.1;
export const POOL_ANGLE = Math.atan2(0.566, 0.824);
export const COURT_ANGLE = Math.atan2(0.18, 0.984);
export const FACILITY_BOUNDARY = [
  [142.13, 402.05], [127.82, 321.47], [141.91, 309.67],
  [165.6, 300.64], [248.11, 351.74], [237.12, 406.68],
  [218.59, 427.44], [192.39, 436.32], [172.71, 438.1], [158.0, 414.4],
];

export function poolTerraceWeight(x, z) {
  const dx = x - 181;
  const dz = z - 362;
  const u = dx * 0.824 - dz * 0.566;
  const v = dx * 0.566 + dz * 0.824;
  return terraceWeight(u, v, -39, 44, -18, 32, 5);
}

export function courtTerraceWeight(x, z) {
  const dx = x - 177.99;
  const dz = z - 426.38;
  return terraceWeight(dx * 0.984 - dz * 0.18, dx * 0.18 + dz * 0.984,
    -6.2, 51.8, -10.6, 10.6, 2.5);
}

function terraceWeight(u, v, u0, u1, v0, v1, blend) {
  const distance = Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(v0 - v, 0, v - v1));
  const t = Math.max(0, 1 - distance / blend);
  return t * t * (3 - 2 * t);
}

export function insideFacility(x, z) {
  let inside = false;
  for (let i = 0, j = FACILITY_BOUNDARY.length - 1; i < FACILITY_BOUNDARY.length; j = i++) {
    const [ax, az] = FACILITY_BOUNDARY[i];
    const [bx, bz] = FACILITY_BOUNDARY[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
