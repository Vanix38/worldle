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
  /** Pseudo protégé par un mot de passe (compte) : on peut s'y connecter sur un autre appareil. */
  account?: boolean;
  /** Email du compte (facultatif) : identifiant de connexion possible à la place du pseudo. */
  email?: string | null;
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
  mot_de_passe_invalide: "Mot de passe trop court : au moins 6 caractères.",
  mot_de_passe_faux: "Mot de passe actuel incorrect.",
  deja_un_compte: "Ce pseudo a déjà un mot de passe.",
  pas_de_compte: "Ce pseudo n'a pas de compte.",
  compte_bloque: "Trop d'essais : compte bloqué 15 minutes.",
  email_invalide: "Adresse email invalide.",
  email_pris: "Cette adresse email est déjà utilisée par un autre compte.",
};
const WRONG_LOGIN = "Pseudo ou mot de passe incorrect.";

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
  // Une fonction SQL « returns void » répond 204 sans corps : res.json() planterait.
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export function getLocalPlayer(): LocalPlayer | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) || "null") as LocalPlayer | null;
    return p && p.id && p.token && p.pseudo ? p : null;
  } catch {
    return null;
  }
}

export function setLocalPlayer(player: LocalPlayer | null) {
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
    forgetIfUnknown(e);
    throw e;
  }
}

/** Jeton refusé (déconnecté ailleurs, compte supprimé...) : on oublie le joueur sur cet appareil. */
function forgetIfUnknown(e: unknown) {
  if (e instanceof LeaderboardError && e.message === ERROR_MESSAGES.joueur_inconnu) setLocalPlayer(null);
}

/** Appelle une RPC de compte avec le joueur courant ; oublie le joueur si son jeton est refusé. */
async function accountRpc<T>(fn: string, player: LocalPlayer, args: Record<string, unknown> = {}): Promise<T> {
  try {
    return await rpc<T>(fn, { p_player: player.id, p_token: player.token, ...args });
  } catch (e) {
    forgetIfUnknown(e);
    throw e;
  }
}

// ---------------------------------------------------------------------------------------------
// Comptes : pseudo + mot de passe. Le pseudo de cet appareil devient un compte quand on lui
// ajoute un mot de passe ; on s'y connecte ensuite sur n'importe quel appareil.

/** Crée le compte : pseudo (celui de cet appareil, ou un nouveau) + mot de passe (+ email facultatif). */
export async function createAccount(pseudo: string | null, password: string, email?: string): Promise<LocalPlayer> {
  if (password.length < 6) throw new LeaderboardError(ERROR_MESSAGES.mot_de_passe_invalide);
  let player = getLocalPlayer();
  if (!player || (pseudo && pseudo.trim().replace(/\s+/g, " ") !== player.pseudo)) {
    player = await registerPlayer(pseudo ?? "");
  }
  const cleanEmail = email?.trim().toLowerCase() || null;
  await accountRpc<null>("set_player_password", player, { p_password: password, p_email: cleanEmail });
  const account = { ...player, account: true, email: cleanEmail };
  setLocalPlayer(account);
  return account;
}

/**
 * Connexion. Le pseudo sans compte de cet appareil (s'il y en a un) est repris par le compte :
 * ses défis du jour réussis passent au compte.
 */
export async function loginAccount(pseudo: string, password: string): Promise<LocalPlayer> {
  const current = getLocalPlayer();
  const anonymous = current && !current.account ? current : null;
  const rows = await rpc<{ player_id: string; pseudo: string; token: string; email: string | null }[]>("login_player", {
    p_pseudo: pseudo,
    p_password: password,
    p_player: anonymous?.id ?? null,
    p_token: anonymous?.token ?? null,
  });
  const row = rows[0];
  if (!row) throw new LeaderboardError(WRONG_LOGIN);
  const player = { id: row.player_id, token: row.token, pseudo: row.pseudo, account: true, email: row.email };
  setLocalPlayer(player);
  return player;
}

/** Déconnexion de cet appareil (le compte reste ; on peut s'y reconnecter). */
export async function logoutAccount(): Promise<void> {
  const player = getLocalPlayer();
  if (player) await rpc<null>("logout_player", { p_player: player.id, p_token: player.token }).catch(() => null);
  declinePseudo();
}

export async function renameAccount(pseudo: string): Promise<LocalPlayer> {
  const player = getLocalPlayer();
  if (!player?.account) throw new LeaderboardError(ERROR_MESSAGES.pas_de_compte);
  const next = await accountRpc<string>("rename_player", player, { p_pseudo: pseudo });
  const updated = { ...player, pseudo: next };
  setLocalPlayer(updated);
  return updated;
}

/** Ajoute, change ou retire (chaîne vide) l'email du compte. */
export async function setAccountEmail(email: string): Promise<LocalPlayer> {
  const player = getLocalPlayer();
  if (!player?.account) throw new LeaderboardError(ERROR_MESSAGES.pas_de_compte);
  const saved = await accountRpc<string | null>("set_player_email", player, { p_email: email });
  const updated = { ...player, email: saved };
  setLocalPlayer(updated);
  return updated;
}

export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  const player = getLocalPlayer();
  if (!player?.account) throw new LeaderboardError(ERROR_MESSAGES.pas_de_compte);
  if (newPassword.length < 6) throw new LeaderboardError(ERROR_MESSAGES.mot_de_passe_invalide);
  await accountRpc<null>("change_player_password", player, { p_old: oldPassword, p_new: newPassword });
}

export interface MyDailyResult {
  universeId: string;
  mode: string;
  day: string;
  attempts: number;
  durationMs: number;
  rank: number;
  total: number;
}

/** Derniers défis du jour réussis du compte + nombre total de défis réussis. */
export async function getMyDailyResults(limit = 30): Promise<{ results: MyDailyResult[]; wonCount: number }> {
  const player = getLocalPlayer();
  if (!player?.account) return { results: [], wonCount: 0 };
  const rows = await accountRpc<
    {
      universe_id: string;
      mode: string;
      day: string;
      attempts: number;
      duration_ms: number;
      rank: number;
      total: number;
      won_count: number;
    }[]
  >("get_my_daily_results", player, { p_limit: limit });
  return {
    wonCount: Number(rows[0]?.won_count ?? 0),
    results: rows.map((r) => ({
      universeId: r.universe_id,
      mode: r.mode,
      day: r.day,
      attempts: r.attempts,
      durationMs: r.duration_ms,
      rank: Number(r.rank),
      total: Number(r.total),
    })),
  };
}

/** Envoie les logos trouvés sur cet appareil ; renvoie tous ceux du compte (pack → logos). */
export async function syncAccountLogos(found: Record<string, string[]>): Promise<Record<string, string[]> | null> {
  const player = getLocalPlayer();
  if (!leaderboardEnabled || !player?.account) return null;
  const rows = await accountRpc<{ pack_id: string; logo_id: string }[]>("sync_logo_progress", player, {
    p_found: found,
  });
  const out: Record<string, string[]> = {};
  for (const r of rows) (out[r.pack_id] ??= []).push(r.logo_id);
  return out;
}

export async function removeAccountLogo(packId: string, logoId: string): Promise<void> {
  const player = getLocalPlayer();
  if (!leaderboardEnabled || !player?.account) return;
  await accountRpc<null>("remove_logo_progress", player, { p_pack: packId, p_logo: logoId });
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

export interface AggregateRankingRow {
  rank: number;
  pseudo: string;
  /** Défis du jour réussis dans l'univers. */
  count: number;
  attempts: number;
  durationMs: number;
}

/**
 * Classement d'un univers pour un jour : défis du jour réussis dans l'univers (le plus haut d'abord),
 * puis temps total, puis essais au total.
 */
export async function getUniverseRanking(universeId: string, day: string, modes: string[]): Promise<AggregateRankingRow[]> {
  const rows = await rpc<{ rank: number; pseudo: string; modes_won: number; attempts: number; duration_ms: number }[]>(
    "get_universe_daily_ranking",
    { p_universe: universeId, p_day: day, p_modes: modes }
  );
  return rows.map((r) => ({
    rank: Number(r.rank),
    pseudo: r.pseudo,
    count: r.modes_won,
    attempts: r.attempts,
    durationMs: Number(r.duration_ms),
  }));
}

export interface GeneralResultRow {
  rank: number;
  pseudo: string;
  universeId: string;
  attempts: number;
  durationMs: number;
}

/**
 * Classement général d'un mode (Personnages par défaut), tous univers confondus, pour un jour :
 * chaque résultat (joueur × univers) est une ligne, classée par essais puis par temps.
 */
export async function getGeneralResults(day: string, mode = "dle"): Promise<GeneralResultRow[]> {
  const rows = await rpc<{ rank: number; pseudo: string; universe_id: string; attempts: number; duration_ms: number }[]>(
    "get_general_daily_results",
    { p_day: day, p_mode: mode }
  );
  return rows.map((r) => ({
    rank: Number(r.rank),
    pseudo: r.pseudo,
    universeId: r.universe_id,
    attempts: r.attempts,
    durationMs: r.duration_ms,
  }));
}

/** Nombre de joueurs classés par univers pour un jour. */
export async function getDailyActivity(day: string): Promise<Record<string, number>> {
  const rows = await rpc<{ universe_id: string; players: number }[]>("get_daily_activity", { p_day: day });
  return Object.fromEntries(rows.map((r) => [r.universe_id, Number(r.players)]));
}

/** « 1 min 05 s », « 42 s ». */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}
