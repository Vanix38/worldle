/** Mode « Lignée de skin » : deviner la lignée (PROJET, Gardiens des étoiles...) d'un splash art. Client-safe. */
export interface SkinLine {
  /** Id (slug du nom). */
  id: string;
  /** Nom FR officiel (réponse attendue). */
  name: string;
  /** Autres noms acceptés à la recherche (anglais, variantes). */
  aliases?: string[];
  /** Nombre d'apparences de la lignée (avec splash art). */
  count: number;
  /** La lignée peut être à deviner (sinon seulement proposable). */
  target: boolean;
}

export interface SkinLineSkin {
  /** <persoId>-<num> : image /universes/<univers>/splashes/<persoId>-<num>.webp (mode « Splash art »). */
  id: string;
  characterId: string;
  num: number;
  /** Nom FR de l'apparence. */
  name: string;
  /** Lignée(s) de l'apparence : toutes sont de bonnes réponses. */
  lines: string[];
}

export interface SkinLineData {
  source?: string;
  lines: SkinLine[];
  skins: SkinLineSkin[];
}
