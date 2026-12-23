import type { LogoQuizDifficulty } from "@/types/logo-quiz";

/** Mode « Quiz » : data/quizzes/<universeId>.json contient un ou plusieurs quiz. */

/** Réponse proposée ; `character` = id d'un perso dont le portrait illustre la réponse. */
export interface QuizOption {
  label: string;
  character?: string;
}

interface QuizQuestionBase {
  /** Identifiant stable dans le quiz. */
  id: string;
  question: string;
  /** Portraits affichés avec la question (ne doivent pas donner la réponse). */
  characters?: string[];
  /** Portraits affichés seulement avec la réponse. */
  answerCharacters?: string[];
  /** Phrase affichée avec la réponse. */
  explanation: string;
}

/** Une seule bonne réponse parmi plusieurs. */
export interface QcmQuestion extends QuizQuestionBase {
  type: "qcm";
  options: QuizOption[];
  /** Label de la bonne réponse. */
  answer: string;
}

/** Plusieurs bonnes réponses, toutes à cocher. */
export interface MultiQuestion extends QuizQuestionBase {
  type: "multi";
  options: QuizOption[];
  /** Labels des bonnes réponses. */
  answers: string[];
}

export interface TrueFalseQuestion extends QuizQuestionBase {
  type: "vraifaux";
  answer: boolean;
}

/** Réponse à taper. */
export interface TextQuestion extends QuizQuestionBase {
  type: "texte";
  /** Réponses acceptées ; la première est celle affichée. */
  answers: string[];
}

/** Paires à reconstituer. */
export interface MatchQuestion extends QuizQuestionBase {
  type: "association";
  pairs: { left: QuizOption; right: QuizOption }[];
}

export type QuizQuestion = QcmQuestion | MultiQuestion | TrueFalseQuestion | TextQuestion | MatchQuestion;

export interface Quiz {
  id: string;
  title: string;
  /** Thème du quiz (« Lore »…) ; absent = quiz général sur l'univers. */
  theme?: string;
  /** Niveau du quiz dans son ensemble (même échelle que les persos et les icônes). */
  difficulty: LogoQuizDifficulty;
  description: string;
  questions: QuizQuestion[];
}

export interface QuizFile {
  quizzes: Quiz[];
}

/** Résumé d'un quiz pour la liste (sans les questions). */
export interface QuizSummary {
  id: string;
  title: string;
  theme?: string;
  difficulty: LogoQuizDifficulty;
  description: string;
  questionCount: number;
}

/**
 * Réponse du joueur : label (qcm), labels (multi), booléen (vraifaux), texte tapé (texte),
 * labels de droite dans l'ordre des paires (association). null = « Je ne sais pas ».
 */
export type QuizAnswer = string | string[] | boolean | null;
