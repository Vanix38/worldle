// Vérifie data/quizzes/*.json : ids uniques, bonnes réponses présentes dans les propositions, persos existants.
// Lancé avant chaque build (npm run quizzes:check).
import fs from "fs";
import path from "path";

const DIR = path.join(process.cwd(), "data", "quizzes");
const DIFFICULTIES = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"];
const errors = [];

for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith(".json"))) {
  const universeId = path.basename(file, ".json");
  const universe = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", file), "utf-8"));
  const characters = new Set(universe.characters.map((c) => c.id));
  const { quizzes } = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf-8"));
  const quizIds = new Set();

  for (const quiz of quizzes) {
    if (quizIds.has(quiz.id)) errors.push(`${universeId}/${quiz.id} : quiz en double`);
    quizIds.add(quiz.id);
    if (!DIFFICULTIES.includes(quiz.difficulty)) errors.push(`${universeId}/${quiz.id} : difficulté inconnue « ${quiz.difficulty} »`);
    const questionIds = new Set();

    for (const q of quiz.questions) {
      const fail = (message) => errors.push(`${universeId}/${quiz.id}/${q.id} : ${message}`);
      if (questionIds.has(q.id)) fail("question en double");
      questionIds.add(q.id);
      if (!q.question || !q.explanation) fail("question ou explication manquante");

      const pairs = q.pairs ?? [];
      const options = q.options ?? pairs.map((p) => p.right);
      const labels = options.map((o) => o.label);
      if (new Set(labels).size !== labels.length) fail("propositions en double");

      if (q.type === "qcm") {
        if (labels.length < 2 || !labels.includes(q.answer)) fail("bonne réponse absente des propositions");
      } else if (q.type === "multi") {
        if (!q.answers?.length || q.answers.some((a) => !labels.includes(a))) fail("bonne réponse absente des propositions");
      } else if (q.type === "vraifaux") {
        if (typeof q.answer !== "boolean") fail("answer doit être true ou false");
      } else if (q.type === "texte") {
        if (!q.answers?.length || q.answers.some((a) => !a.trim())) fail("aucune réponse acceptée");
      } else if (q.type === "association") {
        if (pairs.length < 2) fail("il faut au moins deux paires");
      } else fail(`type inconnu « ${q.type} »`);

      const used = [...(q.characters ?? []), ...(q.answerCharacters ?? []), ...[...options, ...pairs.map((p) => p.left)].map((o) => o.character)];
      for (const id of used.filter(Boolean)) if (!characters.has(id)) fail(`perso inconnu « ${id} »`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Quiz : OK");
