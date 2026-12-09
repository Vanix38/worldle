// Mode « Rire » One Piece : scripts/one-piece/rires.tsv -> data/laughs/one-piece-{manga,anime}.json
// Usage : node scripts/one-piece/build-laughs.mjs [--csv chemin.csv]
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const rows = fs
  .readFileSync(path.join(ROOT, "scripts/one-piece/rires.tsv"), "utf-8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => {
    const [name, laugh] = l.split("\t").map((s) => s.trim());
    return { name, laugh };
  });

const csv = [["version", "id", "nom", "rire"].join(";")];
for (const version of ["manga", "anime"]) {
  const id = `one-piece-${version}`;
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, `data/${id}.json`), "utf-8"));
  const index = new Map();
  for (const c of data.characters) {
    for (const k of [c.name, ...(c.aliases ?? [])]) {
      const key = norm(k);
      if (!index.has(key)) index.set(key, c);
    }
  }
  const laughs = {};
  for (const { name, laugh } of rows) {
    const c = index.get(norm(name));
    if (!c) continue;
    laughs[c.id] = laugh;
    csv.push([version, c.id, c.name, laugh].join(";"));
  }
  const out = {
    universeId: id,
    source: "Wiki One Piece (Laughter Style / Style de Rire), rires génériques exclus",
    laughs,
  };
  fs.mkdirSync(path.join(ROOT, "data/laughs"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `data/laughs/${id}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`${id}: ${Object.keys(laughs).length} rires`);
}

const csvIdx = process.argv.indexOf("--csv");
if (csvIdx > 0) fs.writeFileSync(process.argv[csvIdx + 1], "﻿" + csv.join("\n") + "\n");
