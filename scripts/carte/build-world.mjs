#!/usr/bin/env node
/**
 * Carte du monde du mode « Sur la carte » → data/carte/monde.json
 *
 * Usage : node scripts/carte/build-world.mjs <ne_10m_admin_0_countries_fra.geojson> <ne_10m_admin_0_disputed_areas.geojson> <dossier node_modules>
 *   - Source : github.com/nvkelso/natural-earth-vector (domaine public), dossier geojson,
 *     version « point de vue français » (Crimée = Ukraine, Palestine à part).
 *     Le Golan, laissé vide dans cette version, est rattaché à la Syrie (position de l'ONU et de la France).
 *   - Paquets (hors du dépôt) : npm i topojson-server topojson-simplify
 *
 * Les contours sont simplifiés en gardant les frontières communes (topologie), puis chaque pays est
 * écrit en anneaux de points entiers (centièmes de degré), en différences successives.
 * L'outre-mer lointain de la France et des Pays-Bas est séparé (« FRA+ », « NLD+ ») : cliquer sur la
 * Guyane n'est pas cliquer sur la France.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const [, , source, disputedSource, modulesDir] = process.argv;
if (!source || !disputedSource || !modulesDir) {
  throw new Error("Usage : build-world.mjs <pays.geojson> <zones disputées.geojson> <node_modules>");
}
const require = createRequire(path.join(path.resolve(modulesDir), "_.cjs"));
const { topology } = require("topojson-server");
const { presimplify, planarTriangleArea } = require("topojson-simplify");

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "data/carte/monde.json");

/** Détail gardé : aire (degrés²) sous laquelle un point disparaît. */
const DETAIL = 0.012;
/** Petits pays (aire en degrés²) : plus de détail. */
const SMALL_AREA = 2;
const SMALL_DETAIL = 0.0002;
/** Îles plus petites que ça (degrés²) retirées, sauf si c'est le plus gros morceau du pays. */
const MIN_ISLAND = 0.03;
/** Micro-États dessinés avec un point (degrés²). */
const MICRO_AREA = 0.12;
/** Antarctique, bases, récifs et bouts de désert sans intérêt sur la carte. */
const DROP = new Set(["ATA", "USG", "BRI", "ESB", "WSB", "SCR", "CSI", "PGA", "UMI", "CLP", "ATC", "HMD", "IOA"]);
/** Noms plus courts ou plus courants que ceux de Natural Earth. */
const NAMES = {
  CHN: "Chine", COD: "RD Congo", COG: "Congo", CAF: "Centrafrique", VAT: "Vatican",
  FSM: "Micronésie", SGS: "Géorgie du Sud", ATF: "Terres australes françaises",
};
/** Métropole : [ouest, sud, est, nord] ; le reste devient « <code>+ ». */
const HOMELAND = { FRA: [-10, 40, 15, 55], NLD: [0, 48, 10, 56] };

const ringArea = (r) => Math.abs(r.reduce((s, [x, y], i) => {
  const [x2, y2] = r[(i + 1) % r.length];
  return s + (x * y2 - x2 * y) / 2;
}, 0));

const geo = JSON.parse(fs.readFileSync(source, "utf-8"));
const golan = JSON.parse(fs.readFileSync(disputedSource, "utf-8"))
  .features.filter((f) => f.properties.BRK_NAME === "Golan Heights")
  .flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates));
if (golan.length === 0) throw new Error("Golan introuvable");
const objects = {};
const names = {};
const areas = {};
for (const f of geo.features) {
  const code = f.properties.ADM0_A3;
  if (DROP.has(code)) continue;
  const label = NAMES[code] ?? f.properties.NAME_FR;
  const polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  if (code === "SYR") polygons.push(...golan);
  const groups = { [code]: polygons };
  const box = HOMELAND[code];
  if (box) {
    const home = ([[[x, y]]]) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
    groups[code] = polygons.filter(home);
    groups[`${code}+`] = polygons.filter((p) => !home(p));
  }
  for (const [id, list] of Object.entries(groups)) {
    const biggest = Math.max(...list.map((p) => ringArea(p[0])));
    const kept = list.filter((p) => ringArea(p[0]) >= Math.min(MIN_ISLAND, biggest));
    objects[id] = { type: "MultiPolygon", coordinates: kept };
    names[id] = id.endsWith("+") ? `${label} (outre-mer)` : label.charAt(0).toUpperCase() + label.slice(1);
    areas[id] = list.reduce((s, p) => s + ringArea(p[0]), 0);
  }
}

const topo = presimplify(topology(objects), planarTriangleArea);
const detail = topo.arcs.map(() => DETAIL);
for (const [id, o] of Object.entries(topo.objects)) {
  if (areas[id] >= SMALL_AREA) continue;
  for (const a of o.arcs.flat(2)) detail[a < 0 ? ~a : a] = SMALL_DETAIL;
}
const arcs = topo.arcs.map((arc, i) =>
  arc.filter((p, k) => k === 0 || k === arc.length - 1 || p[2] >= detail[i]).map(([x, y]) => [Math.round(x * 100), Math.round(y * 100)])
);

function ring(refs) {
  const points = [];
  for (const ref of refs) {
    const arc = ref < 0 ? [...arcs[~ref]].reverse() : arcs[ref];
    for (const p of arc) {
      const last = points[points.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) points.push(p);
    }
  }
  if (points.length > 1 && points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1]) points.pop();
  return points;
}

const countries = Object.entries(topo.objects)
  .map(([id, o]) => {
    const rings = o.arcs.flatMap((polygon) => {
      const rs = polygon.map(ring);
      return rs[0].length >= 3 ? rs.filter((r) => r.length >= 3) : [];
    });
    const country = { id, name: names[id] };
    if (areas[id] < MICRO_AREA) {
      const first = objects[id].coordinates.reduce((a, b) => (ringArea(b[0]) > ringArea(a[0]) ? b : a))[0];
      const mean = (k) => Math.round((first.reduce((s, p) => s + p[k], 0) / first.length) * 100);
      country.dot = [mean(0), mean(1)];
    }
    country.rings = rings.map((r) => r.flatMap((p, i) => (i === 0 ? p : [p[0] - r[i - 1][0], p[1] - r[i - 1][1]])));
    return country;
  })
  .filter((c) => c.rings.length > 0 || c.dot)
  .sort((a, b) => (a.id < b.id ? -1 : 1));

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `{"countries":[\n${countries.map((c) => JSON.stringify(c)).join(",\n")}\n]}\n`);
const count = countries.reduce((s, c) => s + c.rings.reduce((n, r) => n + r.length / 2, 0), 0);
console.log(`${countries.length} pays, ${count} points, ${Math.round(fs.statSync(OUT).size / 1024)} Ko, ${countries.filter((c) => c.dot).length} micro-États`);
