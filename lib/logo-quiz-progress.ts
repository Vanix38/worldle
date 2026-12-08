import { removeAccountLogo, syncAccountLogos } from "@/lib/leaderboard";

const PROGRESS_KEY = "worlddle-logo-quiz-progress";
/** Événement envoyé quand les logos trouvés changent (ex. après la synchro avec le compte). */
export const LOGO_PROGRESS_EVENT = "worlddle-logo-progress-change";

export type LogoQuizProgressMap = Record<string, string[]>;

export function loadLogoQuizProgress(): LogoQuizProgressMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: LogoQuizProgressMap = {};
    for (const [packId, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      out[packId] = value.filter((id): id is string => typeof id === "string" && id.length > 0);
    }
    return out;
  } catch {
    return {};
  }
}

export function getCompletedLogoIds(packId: string): string[] {
  return loadLogoQuizProgress()[packId] ?? [];
}

function saveLogoQuizProgress(all: LogoQuizProgressMap) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function markLogoCompleted(packId: string, logoId: string): string[] {
  const all = loadLogoQuizProgress();
  const current = new Set(all[packId] ?? []);
  current.add(logoId);
  const next = [...current];
  all[packId] = next;
  saveLogoQuizProgress(all);
  // Avec un compte, le logo trouvé est aussi enregistré en ligne.
  void syncAccountLogos({ [packId]: [logoId] }).catch(() => null);
  return next;
}

/**
 * Compte connecté : envoie les logos trouvés sur cet appareil et récupère ceux trouvés ailleurs.
 * Sans compte, ne fait rien.
 */
export async function syncLogoQuizProgressWithAccount(): Promise<void> {
  const local = loadLogoQuizProgress();
  const remote = await syncAccountLogos(local).catch(() => null);
  if (!remote) return;
  const merged: LogoQuizProgressMap = { ...local };
  for (const [packId, ids] of Object.entries(remote)) {
    merged[packId] = [...new Set([...(merged[packId] ?? []), ...ids])];
  }
  saveLogoQuizProgress(merged);
  window.dispatchEvent(new Event(LOGO_PROGRESS_EVENT));
}

export function unmarkLogoCompleted(packId: string, logoId: string): string[] {
  const all = loadLogoQuizProgress();
  const next = (all[packId] ?? []).filter((id) => id !== logoId);
  if (next.length > 0) all[packId] = next;
  else delete all[packId];
  saveLogoQuizProgress(all);
  void removeAccountLogo(packId, logoId).catch(() => null);
  return next;
}
