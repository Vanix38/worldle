import type { Character } from "@/types/game";
import type { ContreTypeData, ContreTypeOption, ContreTypeRound } from "@/types/contretype";

/** Manches du mode « Contre-type ». Client-safe. */

const OPTION_COUNT = 4;

type Rng = () => number;

const pickOne = <T,>(list: T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

function shuffle<T>(list: T[], rng: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function getCharacterTypes(character: Character, data: ContreTypeData): string[] {
  return data.typeFields
    .map((f) => character[f])
    .filter((t): t is string => typeof t === "string" && Boolean(data.chart[t]));
}

export function getTypeFactor(attack: string, targets: string[], data: ContreTypeData): number {
  return targets.reduce((product, t) => product * (data.chart[attack]?.[t] ?? 1), 1);
}

/** Types d'attaque dont l'effet dépend d'un talent du Pokémon : jamais proposés contre lui. */
function getAbilityTypes(character: Character, data: ContreTypeData): Set<string> {
  const raw = data.abilityField ? character[data.abilityField] : undefined;
  if (typeof raw !== "string" || !data.abilityTypes) return new Set();
  return new Set(raw.split("/").flatMap((a) => data.abilityTypes![a.trim()] ?? []));
}

/** Une manche pour ce perso, ou null s'il n'y a pas 4 attaques avec une seule meilleure réponse. */
export function makeContreTypeRound(
  character: Character,
  data: ContreTypeData,
  rng: Rng = Math.random
): ContreTypeRound | null {
  const types = getCharacterTypes(character, data);
  if (types.length === 0) return null;
  const blocked = getAbilityTypes(character, data);
  const attacks = Object.keys(data.moves)
    .filter((t) => data.moves[t].length > 0 && !blocked.has(t))
    .map((type) => ({ type, factor: getTypeFactor(type, types, data) }));
  if (attacks.length === 0) return null;

  // Bonne réponse : une faiblesse du Pokémon (à défaut, ce qui lui fait le plus de dégâts).
  const max = Math.max(...attacks.map((a) => a.factor));
  const best = pickOne(attacks.filter((a) => (max > 1 ? a.factor > 1 : a.factor === max)), rng);

  const weaker = shuffle(attacks.filter((a) => a.factor < best.factor), rng);
  // Double faiblesse (×4) : une simple faiblesse (×2) sert de piège quand il y en a une.
  const trap = weaker.find((a) => a.factor > 1);
  const wrong = (trap ? [trap, ...weaker.filter((a) => a !== trap)] : weaker).slice(0, OPTION_COUNT - 1);
  if (wrong.length < OPTION_COUNT - 1) return null;

  const options: ContreTypeOption[] = shuffle([best, ...wrong], rng).map((a) => ({
    ...a,
    move: pickOne(data.moves[a.type], rng),
  }));
  return {
    characterId: character.id,
    types,
    options,
    bestIndex: options.findIndex((o) => o.type === best.type),
  };
}
