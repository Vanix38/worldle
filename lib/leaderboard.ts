/**
 * Classement du défi du jour (Supabase, appelé depuis le navigateur : le site est statique).
 * Tout passe par des fonctions RPC (supabase/migrations) : aucun accès direct aux tables.
 * Désactivé (rien n'est envoyé) si NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * ne sont pas définies au build. Client-safe.
 */

const URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

export const leaderboardEnabled = Boolean(URL && KEY);

const PLAYER_KEY = "worlddle-player";
/** « declined » : le joueur a refusé de donner un pseudo (résultats non enregistrés). */
const CHOICE_KEY = "worlddle-player-choice";
/** Événement envoyé quand le joueur change (pseudo donné, changé ou retiré). */
export const PLAYER_CHANGE_EVENT = "worlddle-player-change";

export interface LocalPlayer {
  id: string;
  token: string;
  pseudo: string;
}

export interface DailyRank {
  rank: number;
  total: number;
  durationMs: number;
}

export interface LeaderboardRow {
  mode: string;
  rank: number;
  pseudo: string;
  attempts: number;
  durationMs: number;
}

export class LeaderboardError extends Error {}

const ERROR_MESSAGES: Record<string, string> = {
  pseudo_invalide: "Pseudo invalide : 3 à 20 lettres, chiffres, espaces, . _ ou -.",
  pseudo_pris: "Ce pseudo est déjà pris.",
  joueur_inconnu: "Joueur inconnu : choisis un nouveau pseudo.",
  debut_invalide: "Ce défi a déjà été enregistré.",
  defi_expire: "Ce défi est terminé depuis trop longtemps pour être classé.",
};

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  if (!leaderboardEnabled) throw new LeaderboardError("Classement indisponible.");
  let res: Response;
  try {
    res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
  } catch {
    throw new LeaderboardError("Connexion impossible au classement.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    const code = body?.message ?? "";
    throw new LeaderboardError(ERROR_MESSAGES[code] ?? "Erreur du classement, réessaie plus tard.");
  }
  return (await res.json()) as T;
}

export function getLocalPlayer(): LocalPlayer | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) || "null") as LocalPlayer | null;
    return p && p.id && p.token && p.pseudo ? p : null;
  } catch {
    return null;
  }
}

function setLocalPlayer(player: LocalPlayer | null) {
  try {
    if (player) {
      localStorage.setItem(PLAYER_KEY, JSON.stringify(player));
      localStorage.removeItem(CHOICE_KEY);
    } else localStorage.removeItem(PLAYER_KEY);
  } catch {
    // stockage indisponible
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PLAYER_CHANGE_EVENT));
}

/** Le joueur a déjà répondu (pseudo donné ou refusé) : on ne lui redemande pas. */
export function hasAnsweredPseudo(): boolean {
  try {
    return Boolean(getLocalPlayer()) || localStorage.getItem(CHOICE_KEY) === "declined";
  } catch {
    return true;
  }
}

/** Refuse ou retire le pseudo : les résultats ne sont plus enregistrés. */
export function declinePseudo() {
  try {
    localStorage.setItem(CHOICE_KEY, "declined");
  } catch {
    // stockage indisponible
  }
  setLocalPlayer(null);
}

export async function registerPlayer(pseudo: string): Promise<LocalPlayer> {
  const rows = await rpc<{ player_id: string; token: string }[]>("register_player", { p_pseudo: pseudo });
  const row = rows[0];
  if (!row) throw new LeaderboardError("Erreur du classement, réessaie plus tard.");
  const player = { id: row.player_id, token: row.token, pseudo: pseudo.trim().replace(/\s+/g, " ") };
  setLocalPlayer(player);
  return player;
}

/** Démarre le chrono serveur du défi ; renvoie l'id du début. */
export function startDaily(universeId: string, mode: string): Promise<string> {
  return rpc<string>("start_daily", { p_universe: universeId, p_mode: mode });
}

export async function submitDailyResult(
  player: LocalPlayer,
  startId: string,
  attempts: number,
  targetId: string
): Promise<DailyRank> {
  try {
    const rows = await rpc<{ rank: number; total: number; duration_ms: number }[]>("submit_daily_result", {
      p_player: player.id,
      p_token: player.token,
      p_start: startId,
      p_attempts: attempts,
      p_target: targetId,
    });
    const row = rows[0];
    if (!row) throw new LeaderboardError("Erreur du classement, réessaie plus tard.");
    return { rank: Number(row.rank), total: Number(row.total), durationMs: row.duration_ms };
  } catch (e) {
    if (e instanceof LeaderboardError && e.message === ERROR_MESSAGES.joueur_inconnu) setLocalPlayer(null);
    throw e;
  }
}

export async function getDailyLeaderboard(universeId: string, day: string): Promise<LeaderboardRow[]> {
  const rows = await rpc<{ mode: string; rank: number; pseudo: string; attempts: number; duration_ms: number }[]>(
    "get_daily_leaderboard",
    { p_universe: universeId, p_day: day }
  );
  return rows.map((r) => ({
    mode: r.mode,
    rank: Number(r.rank),
    pseudo: r.pseudo,
    attempts: r.attempts,
    durationMs: r.duration_ms,
  }));
}

/** « 1 min 05 s », « 42 s ». */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}
