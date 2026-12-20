// Pure map geometry for Explore > World: projections, dateline splitting, point-in-ring and the hex lattice.
// DOM-free so node --test can exercise it. Ported from the analysis project's prototype (docs/explore_world_template.html).

const DEG = Math.PI / 180;
const SQRT3 = Math.sqrt(3);

export const HEX_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

const EE_A1 = 1.340264;
const EE_A2 = -0.081106;
const EE_A3 = 0.000893;
const EE_A4 = 0.003796;
export const EE_MAX_X = (2 * SQRT3 * Math.PI) / (3 * EE_A1);
export const EE_MAX_Y = (() => {
  const th = Math.PI / 3;
  return th * (EE_A1 + EE_A2 * th * th + EE_A3 * Math.pow(th, 6) + EE_A4 * Math.pow(th, 8));
})();

export function smootherstep(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

// Equal Earth, unscaled: [x, y] with y up.
export function eeNorm(lon, lat) {
  const lam = lon * DEG;
  const phi = lat * DEG;
  const th = Math.asin(Math.max(-1, Math.min(1, (SQRT3 / 2) * Math.sin(phi))));
  const cosTh = Math.cos(th);
  const t2 = th * th, t6 = t2 * t2 * t2, t8 = t6 * t2;
  const x = (2 * SQRT3 * lam * cosTh) / (3 * (EE_A1 + 3 * EE_A2 * t2 + 7 * EE_A3 * t6 + 9 * EE_A4 * t8));
  const y = th * (EE_A1 + EE_A2 * t2 + EE_A3 * t6 + EE_A4 * t8);
  return [x, y];
}

// Screen position on the flat map (y grows downward).
export function projectEqualEarth(lon, lat, cx, cy, scale) {
  const [x, y] = eeNorm(lon, lat);
  return [cx + x * scale, cy - y * scale];
}

// Orthographic globe centred on (rLon, rLat): a point on the unit sphere's view plane; z > 0 faces the viewer.
export function projectGlobe(lon, lat, rLon, rLat) {
  const lam = (lon - rLon) * DEG;
  const phi = lat * DEG;
  const phi0 = rLat * DEG;
  const sinP = Math.sin(phi), cosP = Math.cos(phi);
  const sinP0 = Math.sin(phi0), cosP0 = Math.cos(phi0);
  const cosL = Math.cos(lam), sinL = Math.sin(lam);
  return {
    x: cosP * sinL,
    y: cosP0 * sinP - sinP0 * cosP * cosL,
    z: sinP0 * sinP + cosP0 * cosP * cosL,
  };
}

// Cuts a ring wherever it jumps across the dateline (a longitude step above 180 degrees); rings under 3 points drop.
export function splitRingDateline(ring) {
  if (!ring || ring.length < 3) return [];
  const out = [[]];
  for (let i = 0; i < ring.length; i++) {
    const pt = ring[i];
    const cur = out[out.length - 1];
    if (cur.length > 0 && Math.abs(pt[0] - cur[cur.length - 1][0]) > 180) {
      out.push([pt]);
    } else {
      cur.push(pt);
    }
  }
  if (out.length > 1 && Math.abs(ring[0][0] - ring[ring.length - 1][0]) <= 180) {
    out[0] = out.pop().concat(out[0]);
  }
  return out.filter(r => r.length >= 3);
}

export function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Pointy-top axial hex centre in units of the hex radius.
export function hexCenter(q, r) {
  return [SQRT3 * (q + r * 0.5), 1.5 * r];
}

// The axial cell containing a point given in units of the hex radius (cube rounding).
export function pixelToAxial(x, y) {
  const qf = (SQRT3 / 3) * x - y / 3;
  const rf = (2 / 3) * y;
  const sf = -qf - rf;
  let rq = Math.round(qf), rr = Math.round(rf), rs = Math.round(sf);
  const dq = Math.abs(rq - qf), dr = Math.abs(rr - rf), ds = Math.abs(rs - sf);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq + 0, rr + 0]; // + 0 turns a -0 into 0
}

// Lookup tables for one hex pack ({active:{id:{hexes}}, ghosts:{id:[[q,r]]}}): who owns each cell, a 6-bit mask per
// active hex of the sides that do NOT touch the same country, and the ghost tiles with their own masks.
export function hexTables(pack) {
  const owner = new Map();
  const active = (pack && pack.active) || {};
  const ghosts = (pack && pack.ghosts) || {};
  for (const [cid, info] of Object.entries(active)) for (const [q, r] of info.hexes) owner.set(`${q},${r}`, cid);
  for (const [cid, hexes] of Object.entries(ghosts)) for (const [q, r] of hexes) owner.set(`${q},${r}`, cid);
  const maskOf = (cid, q, r) => {
    let mask = 0;
    for (let d = 0; d < 6; d++) {
      if (owner.get(`${q + HEX_DIRS[d][0]},${r + HEX_DIRS[d][1]}`) !== cid) mask |= (1 << d);
    }
    return mask;
  };
  const activeBorders = {};
  for (const [cid, info] of Object.entries(active)) activeBorders[cid] = info.hexes.map(([q, r]) => maskOf(cid, q, r));
  const ghostTiles = [];
  for (const [cid, hexes] of Object.entries(ghosts)) {
    for (const [q, r] of hexes) {
      const [x, y] = hexCenter(q, r);
      ghostTiles.push({ cid, q, r, x, y, borderMask: maskOf(cid, q, r) });
    }
  }
  return { owner, activeBorders, ghostTiles };
}

export function borderMasks(pack) {
  return hexTables(pack).activeBorders;
}
