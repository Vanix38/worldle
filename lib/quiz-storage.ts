import type { QuizAnswer } from "@/types/quiz";

/** Partie en cours et meilleurs scores du mode « Quiz », gardés sur l'appareil. Client-only. */

const STORAGE_KEY = "worlddle-quiz";

export interface QuizGame {
  signature: string;
  seed: string;
  /** Réponses déjà données, dans l'ordre des questions. */
  answers: QuizAnswer[];
  /** Question affichée ; égal au nombre de questions quand le score est affiché. */
  current: number;
}

export interface QuizRecord {
  game?: QuizGame;
  best?: number;
}

function readAll(): Record<string, QuizRecord> {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, QuizRecord>) ?? {};
  } catch {
    return {};
  }
}

export function readQuizRecord(universeId: string, quizId: string): QuizRecord {
  return readAll()[`${universeId}/${quizId}`] ?? {};
}

export function writeQuizRecord(universeId: string, quizId: string, record: QuizRecord) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(), [`${universeId}/${quizId}`]: record }));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}
