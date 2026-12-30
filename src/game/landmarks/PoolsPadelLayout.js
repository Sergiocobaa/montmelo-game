// Metres in the existing OSM world frame. The fifth court is inferred from the aerial reference.
export const POOLS = [
  { name: 'infantil', x: 148.96, z: 357.3, width: 4.7, length: 8.65, depth: 0.3 },
  { name: 'principal', x: 180.97, z: 362.07, width: 24.44, length: 16.46, depth: 1.65 },
  { name: 'natació', x: 214.1, z: 371.37, width: 9.54, length: 19.5, depth: 1.4 },
];

export const PADEL_COURTS = [
  [171.99, 420.38], [183.94, 418.28], [194.72, 414.04],
  [205.59, 412.12], [217.05, 410.02],
];

export const POOL_TERRACE_Y = -8.15;
export const COURT_TERRACE_Y = -10.8;
export const POOL_ANGLE = Math.atan2(0.566, 0.824);
export const COURT_ANGLE = Math.atan2(0.18, 0.984);
export const FACILITY_BOUNDARY = [
  [142.13, 402.05], [127.82, 321.47], [141.91, 309.67],
  [165.6, 300.64], [248.11, 351.74], [236.0, 400.0],
  [224.0, 423.0], [214.0, 433.0], [191.0, 441.0], [168.0, 445.0], [151.0, 415.0],
];

export function poolTerraceWeight(x, z) {
  const dx = x - 181;
  const dz = z - 362;
  const u = dx * 0.824 - dz * 0.566;
  const v = dx * 0.566 + dz * 0.824;
  return terraceWeight(u, v, -39, 44, -18, 32, 5);
}

export function courtTerraceWeight(x, z) {
  const dx = x - PADEL_COURTS[0][0];
  const dz = z - PADEL_COURTS[0][1];
  return terraceWeight(dx * 0.984 - dz * 0.18, dx * 0.18 + dz * 0.984,
    -6.2, 51.8, -10.6, 10.6, 3.5);
}

// Approximate road profile, descending from the roundabout towards the sports facilities.
export function roadProfile(x, z) {
  const points = [[145, 456, -7.1], [158.59, 455.83, -7.35], [196.17, 448.04, -8.25],
    [221.87, 433.77, -9.05], [231.47, 427.31, -9.35], [248.44, 409.42, -9.7],
    [271.19, 362.21, -9.4]];
  let nearest = Infinity;
  let height = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az, ay] = points[i - 1];
    const [bx, bz, by] = points[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const distance = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (distance < nearest) {
      nearest = distance;
      height = ay + (by - ay) * t;
    }
  }
  const roundaboutDistance = Math.hypot(x - 145, z - 456);
  if (roundaboutDistance < nearest) {
    nearest = roundaboutDistance;
    height = -7.1;
  }
  const t = Math.max(0, Math.min(1, (10 - nearest) / 4));
  return { height, weight: t * t * (3 - 2 * t) };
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
