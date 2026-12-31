export const DECK_Z_MIN = -34;
export const DECK_Z_MAX = 43;
export const DECK_ROWS = 36;

// Landing north of the diagonal stair's cheek wall.
export const northLanding = [
  [46.49, -34], [48.35, -38], [54.6, -36], [54.6, -25.2], [47.32, -29.33],
];

export function onNorthLanding(x, z) {
  let inside = false;
  for (let i = 0, j = northLanding.length - 1; i < northLanding.length; j = i++) {
    const [ax, az] = northLanding[i], [bx, bz] = northLanding[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

function pompeuAxisX(z) {
  if (z < -20.54) return 36.64 + (-20.54 - z) * (58.27 - 36.64) / (67.54 - 20.54);
  if (z < -6.27) return 30.07 + (-6.27 - z) * (36.64 - 30.07) / (20.54 - 6.27);
  if (z < 12.03) return 27.79 + (12.03 - z) * (30.07 - 27.79) / (12.03 + 6.27);
  return 27.79 + (z - 12.03) * (36.52 - 27.79) / (42.2 - 12.03);
}

export function deckWest(z) {
  return pompeuAxisX(z) + 3.65;
}

export function deckEast(z) {
  if (z < -28) return 46.8 + (z + 28) * 0.04;
  if (z < 12) return 50 - (12 - z) * 0.08;
  if (z <= 24) return 50;
  if (z <= 36) return 50 + (z - 24) * 1.05;
  return 62.6 - (z - 36) * 2.1;
}

export function deckHeight(terrain, z) {
  const step = (DECK_Z_MAX - DECK_Z_MIN) / DECK_ROWS;
  const row = Math.max(0, Math.min(DECK_ROWS, (z - DECK_Z_MIN) / step));
  const z0 = DECK_Z_MIN + Math.floor(row) * step;
  const z1 = Math.min(DECK_Z_MAX, z0 + step);
  const y0 = terrain.getHeightAt(pompeuAxisX(z0) + 1.8, z0);
  const y1 = terrain.getHeightAt(pompeuAxisX(z1) + 1.8, z1);
  return y0 + (y1 - y0) * (row % 1) + 0.22;
}
