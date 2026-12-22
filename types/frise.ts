/** Date sur laquelle on range les personnes dans le mode « Frise ». Client-safe. */
export interface FriseField {
  /** Champ numérique (année) des persos de l'univers. */
  key: string;
  /** Nom court affiché en tête (« Naissance »). */
  label: string;
  /** Consigne (« Du plus âgé au plus jeune »). */
  prompt: string;
  /** Précision facultative sous la consigne. */
  note?: string;
  /** Ignore les personnes de moins de cet âge à cette date (dates de débuts douteuses). */
  minAge?: number;
}

export interface FriseConfig {
  /** Nombre de personnes à ranger (6 par défaut). */
  count?: number;
  fields: FriseField[];
}

export interface FriseModeData {
  count: number;
  fields: FriseField[];
}
