import type { Quiz, QuizAnswer, QuizOption, QuizQuestion } from "@/types/quiz";
import { hashString, seededRandom } from "@/lib/daily";
import { stripAccents } from "@/lib/utils";

/** Règles du mode « Quiz ». Client-safe. */

/** Sans accents, casse, ponctuation ni article au début : « L'Isolde » = « isolde ». */
export function normalizeQuizText(text: string): string {
  return stripAccents(text)
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .trim()
    .replace(/^(?:(?:les|le|la|une|un|the)\s+|l')/, "")
    .replace(/[^a-z0-9]/g, "");
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Fautes de frappe tolérées selon la longueur de la réponse attendue. */
const typosAllowed = (length: number) => (length >= 9 ? 2 : length >= 5 ? 1 : 0);

export function matchesQuizText(typed: string, accepted: string[]): boolean {
  const guess = normalizeQuizText(typed);
  if (!guess) return false;
  return accepted.some((answer) => {
    const target = normalizeQuizText(answer);
    // Un chiffre faux n'est pas une faute de frappe : « 3334 » ≠ « 3333 ».
    return editDistance(guess, target) <= (/\d/.test(target) ? 0 : typosAllowed(target.length));
  });
}

export function isQuizAnswerCorrect(question: QuizQuestion, answer: QuizAnswer): boolean {
  if (answer === null) return false;
  switch (question.type) {
    case "qcm":
    case "vraifaux":
      return answer === question.answer;
    case "multi":
      return (
        Array.isArray(answer) &&
        answer.length === question.answers.length &&
        question.answers.every((a) => answer.includes(a))
      );
    case "texte":
      return typeof answer === "string" && matchesQuizText(answer, question.answers);
    case "association":
      return Array.isArray(answer) && question.pairs.every((p, i) => answer[i] === p.right.label);
  }
}

/** Bonne réponse en une ligne, pour la correction et le récapitulatif. */
export function quizAnswerText(question: QuizQuestion): string {
  switch (question.type) {
    case "qcm":
      return question.answer;
    case "multi":
      return question.answers.join(", ");
    case "vraifaux":
      return question.answer ? "Vrai" : "Faux";
    case "texte":
      return question.answers[0];
    case "association":
      return question.pairs.map((p) => `${p.left.label} → ${p.right.label}`).join(" · ");
  }
}

function shuffle<T>(items: T[], seed: string): T[] {
  const random = seededRandom(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Propositions mélangées : même ordre pour toute la partie (`seed`), nouvel ordre à la suivante. */
export function shuffledQuizOptions(question: QuizQuestion, seed: string): QuizOption[] {
  if (question.type === "qcm" || question.type === "multi") return shuffle(question.options, `${seed}|${question.id}`);
  if (question.type !== "association") return [];
  const rights = question.pairs.map((p) => p.right);
  // Un mélange qui laisse tout à sa place donnerait la réponse.
  for (let n = 0; ; n += 1) {
    const mixed = shuffle(rights, `${seed}|${question.id}|${n}`);
    if (n >= 20 || mixed.some((r, i) => r !== rights[i])) return mixed;
  }
}

/** Empreinte des questions : une partie enregistrée n'est reprise que si le quiz n'a pas changé. */
export function quizSignature(quiz: Quiz): string {
  return String(hashString(JSON.stringify(quiz.questions)));
}
