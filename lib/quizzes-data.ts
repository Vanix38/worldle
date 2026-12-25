import fs from "fs";
import path from "path";
import type { Quiz, QuizFile, QuizSummary } from "@/types/quiz";

const DIR = path.join(process.cwd(), "data", "quizzes");

/**
 * Quiz d'un univers (mode « Quiz ») : data/quizzes/<universeId>.json.
 * Le mode existe dès que ce fichier a un quiz avec des questions. Server-only.
 */
export function getQuizzes(universeId: string): Quiz[] {
  const file = path.join(DIR, `${universeId}.json`);
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, "utf-8")) as QuizFile;
  return (data.quizzes ?? []).filter((q) => q.questions?.length > 0);
}

export function getQuizSummaries(universeId: string): QuizSummary[] {
  return getQuizzes(universeId).map(({ id, title, theme, difficulty, description, questions }) => ({
    id,
    title,
    theme,
    difficulty,
    description,
    questionCount: questions.length,
  }));
}

/** Ids des univers qui ont un mode « Quiz ». Server-only. */
export function getQuizUniverseIds(): string[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => path.basename(f, ".json"))
    .filter((id) => getQuizzes(id).length > 0);
}
