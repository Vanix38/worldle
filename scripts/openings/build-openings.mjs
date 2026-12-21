#!/usr/bin/env node
/**
 * Mode « Opening » : construit data/openings/<univers>.json (+ les extraits mp3) depuis source.json.
 *
 *   node scripts/openings/build-openings.mjs [dossier-des-wav]
 *
 * `exclude` (facultatif) : réponses à ne pas proposer (OVA, films dont le nom ne contient pas « film »…).
 *
 * Le dossier contient <audio sans .ogg>.opus (ou .wav) : les 18 premières secondes de chaque
 * générique (silence du début retiré), découpées dans le navigateur depuis a.animethemes.moe. Sans dossier, seul le JSON est refait
 * (les mp3 déjà présents sont gardés).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const source = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/openings/source.json"), "utf8"));
const wavDir = process.argv[2] ? path.resolve(process.argv[2]) : null;

const isFilm = (s) => /film/i.test(s);

function parseRange(r) {
  const [a, b] = r.split("-").map(Number);
  return [a, b ?? a];
}

/** Réponses possibles (ordre chronologique) + épisodes de chaque réponse. */
function answersFor(universeId, field, exclude = []) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", `${universeId}.json`), "utf8"));
  const fm = data.fieldMapping;
  const answers = []; // { label, group }
  const episodes = new Map(); // label -> Set<number>
  const add = (label, group, eps = []) => {
    if (!label || label === "Inconnu" || isFilm(label) || (group && isFilm(group)) || exclude.includes(label)) return;
    if (!episodes.has(label)) {
      episodes.set(label, new Set());
      answers.push(group ? { label, group } : { label });
    }
    for (const e of eps) episodes.get(label).add(e);
  };
  const epNum = (s) => Number(/(\d+)\s*$/.exec(s)?.[1]);

  if (field === "season") {
    for (const [season, eps] of Object.entries(fm.firstAppearance.order)) add(season, null, []);
  } else if (field === "firstAppearance") {
    for (const [season, arcs] of Object.entries(fm.firstAppearance.order)) {
      if (Array.isArray(arcs)) continue;
      for (const [arc, eps] of Object.entries(arcs)) add(arc, season, eps.map(epNum));
    }
  } else if (field === "arc") {
    const order = fm.arc.order;
    if (Array.isArray(order)) for (const arc of order) add(arc, null);
    else for (const [saga, arcs] of Object.entries(order)) for (const arc of arcs) add(arc, saga.replace(/^Saga /, ""));
    // Épisodes : One Piece (firstAppearance groupé saga → arc → épisodes) ou HxH (bornes d'arcs).
    const fa = fm.firstAppearance?.order;
    if (fa && !Array.isArray(fa)) {
      for (const arcs of Object.values(fa)) {
        if (Array.isArray(arcs)) continue;
        for (const [arc, eps] of Object.entries(arcs)) if (episodes.has(arc)) for (const e of eps) episodes.get(arc).add(epNum(e));
      }
    }
    const bounds = path.join(ROOT, "data", `${universeId}-chapitres-arcs.json`);
    if (fs.existsSync(bounds)) {
      for (const a of JSON.parse(fs.readFileSync(bounds, "utf8")).arcs ?? []) {
        if (!episodes.has(a.label) || a.episodeFrom == null) continue;
        for (let e = a.episodeFrom; e <= a.episodeTo; e++) episodes.get(a.label).add(e);
      }
    }
  }
  return { answers, episodes };
}

const OUT_DATA = path.join(ROOT, "data/openings");
fs.mkdirSync(OUT_DATA, { recursive: true });
const csv = [["univers", "morceau", "titre", "épisodes", "réponses acceptées"].join(";")];

for (const [universeId, cfg] of Object.entries(source)) {
  if (universeId.startsWith("_")) continue;
  const { answers, episodes } = answersFor(universeId, cfg.answerField, cfg.exclude);
  const known = new Set(answers.map((a) => a.label));
  const outAudio = path.join(ROOT, "public/universes", universeId, "openings");
  fs.mkdirSync(outAudio, { recursive: true });
  const tracks = [];
  for (const [num, title, where, audio] of cfg.tracks) {
    let accepted;
    if (Array.isArray(where)) accepted = where;
    else {
      const [a, b] = parseRange(where);
      accepted = answers.map((x) => x.label).filter((l) => [...episodes.get(l)].some((e) => e >= a && e <= b));
    }
    for (const l of accepted) if (!known.has(l)) throw new Error(`${universeId} ${num}: réponse inconnue « ${l} »`);
    if (accepted.length === 0) throw new Error(`${universeId} ${num}: aucune réponse`);
    const id = `${num.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const file = crypto.createHash("sha1").update(`${universeId}/${audio}`).digest("hex").slice(0, 12) + ".mp3";
    const input = wavDir
      ? [".opus", ".wav"].map((ext) => path.join(wavDir, audio.replace(/\.ogg$/, ext))).find((f) => fs.existsSync(f))
      : null;
    if (input) {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", input, "-t", "17", "-ac", "1", "-ar", "32000", "-b:a", "64k", "-af", "afade=t=out:st=16.5:d=0.5", path.join(outAudio, file)]);
    }
    if (!fs.existsSync(path.join(outAudio, file))) {
      console.warn(`  pas d'extrait pour ${universeId} ${num} (${audio})`);
      continue;
    }
    const kind = /ED/.test(num) ? "Ending" : "Opening";
    const label = num.replace(/OP(\d+)/, "Opening $1").replace(/ED(\d+)/, "Ending $1");
    tracks.push({ id, label, kind, title, accepted, file });
    csv.push([universeId, label, title, Array.isArray(where) ? "" : where, accepted.join(" | ")].join(";"));
  }
  const usedGroups = new Set(answers.map((a) => a.group).filter(Boolean));
  const out = {
    answerLabel: cfg.answerField === "season" ? "saison" : "arc",
    ...(cfg.note ? { note: cfg.note } : {}),
    answers: usedGroups.size > 1 ? answers : answers.map(({ label }) => ({ label })),
    tracks,
  };
  fs.writeFileSync(path.join(OUT_DATA, `${universeId}.json`), JSON.stringify(out, null, 2) + "\n");
  console.log(`${universeId}: ${tracks.length} morceaux, ${answers.length} réponses`);
}
fs.writeFileSync(path.join(ROOT, "scripts/openings/openings.csv"), csv.join("\n") + "\n");
