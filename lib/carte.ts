import type { LonLat, WorldCountryData } from "@/types/carte";

/**
 * Mode « Sur la carte » : géométrie de la carte, distances et points. Client-safe.
 */

/** Points d'un portrait placé dans le bon pays. */
export const CARTE_MAX_POINTS = 1000;
/** Les points vont de 100 en 100 : le classement (qui trie par « essais ») les garde sans perte. */
const STEP = 100;
/** Micro-États (Vatican, Singapour…) : un clic à moins de cette distance (km) est juste. */
const MICRO_TOLERANCE_KM = 75;
/** Clic en mer juste à côté de la côte (contours simplifiés) : encore juste. */
const COAST_TOLERANCE_KM = 25;

const EARTH_RADIUS_KM = 6371;
const RAD = Math.PI / 180;

export interface WorldCountry {
  id: string;
  name: string;
  dot: LonLat | null;
  rings: LonLat[][];
  /** [ouest, sud, est, nord] de tout le pays. */
  bounds: [number, number, number, number];
  /** Même chose pour son plus gros morceau (cadrage de la réponse). */
  mainBounds: [number, number, number, number];
}

function boundsOf(points: LonLat[]): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    if (x < b[0]) b[0] = x;
    if (y < b[1]) b[1] = y;
    if (x > b[2]) b[2] = x;
    if (y > b[3]) b[3] = y;
  }
  return b;
}

export function decodeWorld(data: { countries: WorldCountryData[] }): WorldCountry[] {
  return data.countries.map((c) => {
    const rings = c.rings.map((flat) => {
      const ring: LonLat[] = [];
      let x = 0;
      let y = 0;
      for (let i = 0; i < flat.length; i += 2) {
        x += flat[i];
        y += flat[i + 1];
        ring.push([x / 100, y / 100]);
      }
      return ring;
    });
    const dot: LonLat | null = c.dot ? [c.dot[0] / 100, c.dot[1] / 100] : null;
    const all = rings.map(boundsOf);
    const size = (b: number[]) => (b[2] - b[0]) * (b[3] - b[1]);
    const mainBounds = all.length > 0 ? all.reduce((a, b) => (size(b) > size(a) ? b : a)) : boundsOf(dot ? [dot] : []);
    return { id: c.id, name: c.name, dot, rings, bounds: boundsOf([...rings.flat(), ...(dot ? [dot] : [])]), mainBounds };
  });
}

/** Projection de Miller (cartes murales : proche de Mercator, pôles moins étirés), en radians. */
export function project([lon, lat]: LonLat): [number, number] {
  return [lon * RAD, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * RAD))];
}

export function unproject(x: number, y: number): LonLat {
  return [x / RAD, (2.5 * (Math.atan(Math.exp(0.8 * y)) - Math.PI / 4)) / RAD];
}

/** Pays sous ce point, ou undefined en mer. */
export function countryAt(world: WorldCountry[], [lon, lat]: LonLat): WorldCountry | undefined {
  return world.find((c) => {
    const [w, s, e, n] = c.bounds;
    if (lon < w || lon > e || lat < s || lat > n) return false;
    let inside = false;
    for (const ring of c.rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    return inside;
  });
}

type Vec = [number, number, number];
const toVec = ([lon, lat]: LonLat): Vec => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];
const toLonLat = ([x, y, z]: Vec): LonLat => [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const angle = (a: Vec, b: Vec) => {
  const c = cross(a, b);
  return Math.atan2(Math.hypot(c[0], c[1], c[2]), dot(a, b));
};

/** Point du segment AB (arc de grand cercle) le plus proche de P. */
function nearestOnArc(p: Vec, a: Vec, b: Vec): Vec {
  const n = cross(a, b);
  const len = Math.hypot(n[0], n[1], n[2]);
  if (len > 1e-9) {
    const u: Vec = [n[0] / len, n[1] / len, n[2] / len];
    const d = dot(p, u);
    const q: Vec = [p[0] - d * u[0], p[1] - d * u[1], p[2] - d * u[2]];
    const ql = Math.hypot(q[0], q[1], q[2]);
    if (ql > 1e-9 && dot(cross(a, q), u) >= 0 && dot(cross(q, b), u) >= 0) {
      return [q[0] / ql, q[1] / ql, q[2] / ql];
    }
  }
  return dot(p, a) >= dot(p, b) ? a : b;
}

export interface CarteResult {
  /** Distance jusqu'à la frontière du bon pays (0 = dedans). */
  km: number;
  /** Point du bon pays le plus proche du clic. */
  nearest: LonLat;
  points: number;
  /** Pays cliqué (undefined = en mer). */
  clicked?: WorldCountry;
}

/** 1000 dans le bon pays, sinon 900 points au plus, de moins en moins avec la distance. */
export function pointsForDistance(km: number, withName: boolean): number {
  const raw = km <= 0 ? CARTE_MAX_POINTS : 900 * Math.exp(-km / 2000);
  return Math.round((withName ? raw / 2 : raw) / STEP) * STEP;
}

/** Résultat d'un clic pour les pays acceptés `codes`. */
export function judgePick(world: WorldCountry[], codes: string[], pick: LonLat, withName: boolean): CarteResult {
  const clicked = countryAt(world, pick);
  if (clicked && codes.includes(clicked.id)) {
    return { km: 0, nearest: pick, points: pointsForDistance(0, withName), clicked };
  }
  const p = toVec(pick);
  let best: Vec = p;
  let bestAngle = Infinity;
  let micro = false;
  const consider = (q: Vec, isMicro: boolean) => {
    const a = angle(p, q);
    if (a < bestAngle) {
      bestAngle = a;
      best = q;
      micro = isMicro;
    }
  };
  for (const c of world) {
    if (!codes.includes(c.id)) continue;
    if (c.dot) consider(toVec(c.dot), true);
    for (const ring of c.rings) {
      const vecs = ring.map(toVec);
      vecs.forEach((b, i) => consider(nearestOnArc(p, vecs[(i || vecs.length) - 1], b), c.dot !== null));
    }
  }
  const distance = bestAngle * EARTH_RADIUS_KM;
  const tolerance = micro ? MICRO_TOLERANCE_KM : clicked ? 0 : COAST_TOLERANCE_KM;
  const km = distance <= tolerance ? 0 : Math.max(1, Math.round(distance));
  return { km, nearest: toLonLat(best), points: pointsForDistance(km, withName), clicked };
}

/** Plus court chemin entre deux points (arc de grand cercle), pour le tracé. */
export function greatCircle(a: LonLat, b: LonLat, steps = 64): LonLat[] {
  const va = toVec(a);
  const vb = toVec(b);
  const w = angle(va, vb);
  if (w < 1e-6 || Math.PI - w < 1e-6) return [a, b];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const s = Math.sin((1 - t) * w) / Math.sin(w);
    const e = Math.sin(t * w) / Math.sin(w);
    return toLonLat([va[0] * s + vb[0] * e, va[1] * s + vb[1] * e, va[2] * s + vb[2] * e]);
  });
}

/**
 * Le classement trie par nombre d'« essais » croissant : on y envoie les points perdus
 * (par 100, + 1 car il faut au moins un essai), et l'affichage refait le calcul inverse.
 */
export function carteAttempts(points: number, rounds: number): number {
  return 1 + Math.round((rounds * CARTE_MAX_POINTS - points) / STEP);
}

/** Points d'une ligne du classement (parties de 5 portraits). */
export function cartePointsFromAttempts(attempts: number, rounds = 5): number {
  return Math.max(0, rounds * CARTE_MAX_POINTS - (attempts - 1) * STEP);
}
