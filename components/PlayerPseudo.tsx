"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaUserCircle } from "react-icons/fa";
import {
  changePassword,
  createAccount,
  declinePseudo,
  formatDuration,
  getLocalPlayer,
  getMyDailyResults,
  hasAnsweredPseudo,
  leaderboardEnabled,
  loginAccount,
  logoutAccount,
  PLAYER_CHANGE_EVENT,
  registerPlayer,
  renameAccount,
  setAccountEmail,
  type LocalPlayer,
  type MyDailyResult,
} from "@/lib/leaderboard";
import { loadLogoQuizProgress, syncLogoQuizProgressWithAccount } from "@/lib/logo-quiz-progress";
import { GAME_MODE_KINDS } from "@/components/GameModeSwitch";
import type { GameModeKind } from "@/types/game-modes";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Joueur courant (null = pas de pseudo), mis à jour quand il change. */
export function useLocalPlayer(): LocalPlayer | null {
  const [player, setPlayer] = useState<LocalPlayer | null>(null);
  useEffect(() => {
    const sync = () => setPlayer(getLocalPlayer());
    sync();
    window.addEventListener(PLAYER_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PLAYER_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return player;
}

type View = "main" | "login" | "rename" | "password" | "email";

const inputClass =
  "min-h-[2.75rem] w-full rounded-xl border border-white/15 bg-gray-950/80 px-3 text-white placeholder:text-gray-500 focus:border-ocean-500 focus:outline-none";

function Field(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...rest } = props;
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-gray-300">{stripAccents(label)}</span>
      <input {...rest} className={inputClass} />
    </label>
  );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-sm font-medium text-ocean-400 underline-offset-2 hover:text-white hover:underline"
    >
      {stripAccents(children)}
    </button>
  );
}

interface Names {
  universes: Record<string, string>;
  packs: Record<string, { name: string; total: number }>;
}

let namesCache: Promise<Names | null> | null = null;
function loadNames(): Promise<Names | null> {
  if (!namesCache) {
    const bp = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/^\/+|\/+$/g, "");
    namesCache = fetch(`${bp ? `/${bp}` : ""}/api/names`)
      .then((r) => (r.ok ? (r.json() as Promise<Names>) : null))
      .catch(() => null);
  }
  return namesCache;
}

function formatDay(day: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`)
  );
}

/** Défis réussis et logos trouvés du compte. */
function AccountStats() {
  const [data, setData] = useState<{ results: MyDailyResult[]; wonCount: number } | null>(null);
  const [error, setError] = useState(false);
  const [names, setNames] = useState<Names | null>(null);
  const [logos, setLogos] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let cancelled = false;
    setLogos(loadLogoQuizProgress());
    void loadNames().then((n) => !cancelled && setNames(n));
    getMyDailyResults(8)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    void syncLogoQuizProgressWithAccount().then(() => !cancelled && setLogos(loadLogoQuizProgress()));
    return () => {
      cancelled = true;
    };
  }, []);

  const packs = Object.entries(logos)
    .filter(([, ids]) => ids.length > 0)
    .sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
          {stripAccents("Défis du jour réussis")}
          {data ? <span className="ml-2 text-white">{data.wonCount}</span> : null}
        </h3>
        {error ? (
          <p className="text-sm text-red-300">{stripAccents("Impossible de charger tes résultats.")}</p>
        ) : !data ? (
          <p className="text-sm text-gray-500">{stripAccents("Chargement…")}</p>
        ) : data.results.length === 0 ? (
          <p className="text-sm text-gray-500">{stripAccents("Aucun défi du jour réussi pour l'instant.")}</p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-gray-950/50 text-sm">
            {data.results.map((r) => (
              <li key={`${r.day}-${r.universeId}-${r.mode}`} className="flex items-center gap-2 px-3 py-2">
                <span className="w-12 shrink-0 text-gray-500">{stripAccents(formatDay(r.day))}</span>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-gray-200">
                    {stripAccents(names?.universes[r.universeId] ?? r.universeId)}
                  </span>
                  <span className="truncate text-xs text-gray-500">
                    {stripAccents(GAME_MODE_KINDS[r.mode as GameModeKind]?.label ?? r.mode)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end leading-tight">
                  <span className="font-semibold text-amber-300">
                    {r.rank === 1 ? "1er" : `${r.rank}e`}
                    <span className="font-normal text-gray-500">/{r.total}</span>
                  </span>
                  <span className="text-xs text-gray-400">
                    {r.attempts} {stripAccents(r.attempts > 1 ? "essais" : "essai")} · {stripAccents(formatDuration(r.durationMs))}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-400">
          {stripAccents("Icônes")}
        </h3>
        {packs.length === 0 ? (
          <p className="text-sm text-gray-500">{stripAccents("Aucune icône trouvée pour l'instant.")}</p>
        ) : (
          <ul className="flex flex-wrap gap-2 text-sm">
            {packs.map(([id, ids]) => {
              const pack = names?.packs[id];
              return (
                <li key={id} className="rounded-full border border-white/10 bg-gray-950/60 px-3 py-1 text-gray-200">
                  {stripAccents(pack?.name ?? id)}{" "}
                  <span className="font-semibold text-emerald-300">
                    {ids.length}
                    {pack?.total ? `/${pack.total}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function PseudoModal({ isOpen, onClose, player }: { isOpen: boolean; onClose: () => void; player: LocalPlayer | null }) {
  const [view, setView] = useState<View>("main");
  const [pseudo, setPseudo] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reset = (next: View = "main") => {
    setView(next);
    setPseudo("");
    setPassword("");
    setNewPassword("");
    setEmail("");
    setError(null);
  };

  useEffect(() => {
    if (isOpen) {
      reset();
      setNotice(null);
    }
  }, [isOpen]);

  const run = async (action: () => Promise<unknown>, done?: () => void) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await action();
      if (done) done();
      else onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur, réessaie plus tard.");
    } finally {
      setPending(false);
    }
  };

  const decline = () => {
    declinePseudo();
    onClose();
  };

  const account = player?.account ? player : null;
  const anonymous = player && !player.account ? player : null;

  let title = "Classement et compte";
  let body: React.ReactNode;

  if (view === "login") {
    title = "Se connecter";
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => loginAccount(pseudo, password));
        }}
      >
        <p className="text-[15px] leading-relaxed text-gray-300">
          {stripAccents(
            anonymous
              ? `Connecte-toi pour retrouver tes défis du jour et tes icônes. Les défis réussis sous « ${anonymous.pseudo} » sur cet appareil passeront sur ton compte.`
              : "Connecte-toi pour retrouver tes défis du jour et tes icônes trouvées."
          )}
        </p>
        <Field
          label="Pseudo ou email"
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
          autoComplete="username"
          maxLength={254}
        />
        <Field
          label="Mot de passe"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => reset()}>
            {stripAccents("Retour")}
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={pending || pseudo.trim().length < 3 || !password}>
            {stripAccents(pending ? "Connexion…" : "Se connecter")}
          </Button>
        </div>
        <p className="text-xs text-gray-500">
          {stripAccents("Mot de passe oublié ? On ne peut pas encore le récupérer par email : note-le bien.")}
        </p>
      </form>
    );
  } else if (view === "rename") {
    title = "Changer de pseudo";
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => (account ? renameAccount(pseudo) : registerPlayer(pseudo)),
            () => {
              setNotice(account ? "Pseudo changé. Connecte-toi désormais avec ce pseudo." : null);
              if (account) reset();
              else onClose();
            }
          );
        }}
      >
        <p className="text-[15px] leading-relaxed text-gray-300">
          {stripAccents(
            account
              ? "Ton compte garde ses résultats et ses icônes. Le nouveau pseudo sert aussi pour te connecter."
              : "Un nouveau pseudo repart de zéro : tes résultats restent sous l'ancien."
          )}
        </p>
        <Field label="Nouveau pseudo" value={pseudo} onChange={(e) => setPseudo(e.target.value)} maxLength={20} autoComplete="nickname" />
        {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => reset()}>
            {stripAccents("Retour")}
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={pending || pseudo.trim().length < 3}>
            {stripAccents(pending ? "Envoi…" : "Valider")}
          </Button>
        </div>
      </form>
    );
  } else if (view === "email" && account) {
    title = account.email ? "Changer d'email" : "Ajouter un email";
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => setAccountEmail(email),
            () => {
              setNotice(email.trim() ? "Email enregistré." : "Email retiré.");
              reset();
            }
          );
        }}
      >
        <p className="text-[15px] leading-relaxed text-gray-300">
          {stripAccents(
            "Facultatif : tu pourras te connecter avec ton email à la place du pseudo. Il n'est jamais affiché. Laisse vide pour le retirer."
          )}
        </p>
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => reset()}>
            {stripAccents("Retour")}
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={pending}>
            {stripAccents(pending ? "Envoi…" : "Valider")}
          </Button>
        </div>
      </form>
    );
  } else if (view === "password" && account) {
    title = "Changer de mot de passe";
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => changePassword(password, newPassword),
            () => {
              setNotice("Mot de passe changé.");
              reset();
            }
          );
        }}
      >
        <Field
          label="Mot de passe actuel"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <Field
          label="Nouveau mot de passe (6 caractères minimum)"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />
        {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => reset()}>
            {stripAccents("Retour")}
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={pending || !password || newPassword.length < 6}>
            {stripAccents(pending ? "Envoi…" : "Valider")}
          </Button>
        </div>
      </form>
    );
  } else if (account) {
    title = "Mon compte";
    body = (
      <div className="space-y-5">
        <p className="text-[15px] leading-relaxed text-gray-300">
          {stripAccents("Connecté en tant que ")}
          <strong className="text-white">{stripAccents(account.pseudo)}</strong>
          {stripAccents(". Tes défis du jour et tes icônes trouvées sont enregistrés sur ton compte.")}
          <span className="mt-1 block text-sm text-gray-400">
            {stripAccents(account.email ? `Email : ${account.email}` : "Pas d'email (facultatif).")}{" "}
            <LinkButton
              onClick={() => {
                reset("email");
                setEmail(account.email ?? "");
              }}
            >
              {account.email ? "Changer" : "Ajouter un email"}
            </LinkButton>
          </span>
        </p>
        {notice ? <p className="text-sm text-emerald-300">{stripAccents(notice)}</p> : null}
        <AccountStats />
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="md" onClick={() => reset("rename")}>
            {stripAccents("Changer de pseudo")}
          </Button>
          <Button type="button" variant="secondary" size="md" onClick={() => reset("password")}>
            {stripAccents("Changer de mot de passe")}
          </Button>
        </div>
        <Button type="button" variant="ghost" size="md" className="w-full" onClick={() => void run(logoutAccount)}>
          {stripAccents("Se déconnecter")}
        </Button>
      </div>
    );
  } else if (anonymous) {
    title = "Ton pseudo";
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => createAccount(null, password, email), () => setNotice("Compte créé !"));
        }}
      >
        <p className="text-[15px] leading-relaxed text-gray-300">
          {stripAccents(`Tu joues sous le pseudo « ${anonymous.pseudo} », sans compte : tes défis du jour réussis entrent au classement, mais seulement depuis cet appareil.`)}
        </p>
        <div className="space-y-3 rounded-xl border border-ocean-500/30 bg-ocean-500/5 p-3">
          <p className="text-sm text-gray-200">
            {stripAccents(
              "Ajoute un mot de passe pour en faire un compte : tu retrouveras tes défis du jour et tes icônes trouvées sur tous tes appareils."
            )}
          </p>
          <Field
            label="Mot de passe (6 caractères minimum)"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          {password ? (
            <Field
              label="Email (facultatif, pour te connecter avec)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          ) : null}
          {/* Aide les gestionnaires de mots de passe à associer le pseudo. */}
          <input type="text" name="username" autoComplete="username" value={anonymous.pseudo} readOnly hidden />
          {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending || password.length < 6}>
            {stripAccents(pending ? "Création…" : "Créer mon compte")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <LinkButton onClick={() => reset("login")}>J&apos;ai déjà un compte</LinkButton>
          <LinkButton onClick={() => reset("rename")}>Changer de pseudo</LinkButton>
          <LinkButton onClick={decline}>Ne plus être classé</LinkButton>
        </div>
      </form>
    );
  } else {
    body = (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => (password ? createAccount(pseudo, password, email) : registerPlayer(pseudo)));
        }}
      >
        <p className="text-[15px] leading-relaxed text-gray-300">
          {stripAccents(
            "Choisis un pseudo pour apparaître au classement quand tu réussis un défi du jour (nombre d'essais et temps). Sans pseudo, tes résultats ne sont pas enregistrés."
          )}
        </p>
        <Field
          label="Pseudo"
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
          maxLength={20}
          minLength={3}
          autoComplete="username"
          placeholder={stripAccents("Ton pseudo")}
        />
        <Field
          label="Mot de passe (facultatif)"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          placeholder={stripAccents("Pour créer un compte")}
        />
        {password ? (
          <Field
            label="Email (facultatif, pour te connecter avec)"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        ) : null}
        <p className="-mt-2 text-xs text-gray-500">
          {stripAccents(
            "Sans mot de passe, ton pseudo suffit pour être classé. Avec un mot de passe, tu crées un compte : tes défis du jour et tes icônes trouvées te suivent sur tous tes appareils."
          )}
        </p>
        {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={decline}>
            {stripAccents("Non merci")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={pending || pseudo.trim().length < 3 || (password.length > 0 && password.length < 6)}
          >
            {stripAccents(pending ? "Envoi…" : password ? "Créer mon compte" : "Valider")}
          </Button>
        </div>
        <div className="text-center">
          <LinkButton onClick={() => reset("login")}>J&apos;ai déjà un compte : me connecter</LinkButton>
        </div>
      </form>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        // Fermer sans répondre la première fois = refuser (on ne redemande pas à chaque page).
        if (!hasAnsweredPseudo()) declinePseudo();
        onClose();
      }}
      title={stripAccents(title)}
      closeLabel={stripAccents("Fermer")}
    >
      {notice && view === "main" && !account ? <p className="mb-3 text-sm text-emerald-300">{stripAccents(notice)}</p> : null}
      {body}
    </Modal>
  );
}

/**
 * Bouton « pseudo / compte » de la barre du haut + demande du pseudo à la première visite (quelle
 * que soit la page d'arrivée, après la fenêtre de bienvenue). Avec un compte, synchronise les
 * logos trouvés au chargement. Rien si le classement est désactivé.
 */
export function PlayerPseudoButton() {
  const player = useLocalPlayer();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!leaderboardEnabled || hasAnsweredPseudo()) return;
    let onboardingPending = false;
    try {
      onboardingPending = !localStorage.getItem("worlddle-onboarding-seen");
    } catch {
      // ignore
    }
    if (!onboardingPending) {
      setOpen(true);
      return;
    }
    const after = () => setOpen(true);
    window.addEventListener("worlddle-onboarding-closed", after, { once: true });
    return () => window.removeEventListener("worlddle-onboarding-closed", after);
  }, []);

  // Compte connecté (chargement de la page ou connexion) : logos trouvés ailleurs récupérés.
  const syncedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!leaderboardEnabled || !player?.account || syncedFor.current === player.id) return;
    syncedFor.current = player.id;
    void syncLogoQuizProgressWithAccount();
  }, [player]);

  if (!leaderboardEnabled) return null;
  const label = player ? player.pseudo : "Connexion";
  const hint = player?.account
    ? `Mon compte : ${player.pseudo}`
    : player
      ? `Pseudo : ${player.pseudo} (sans compte)`
      : "Pseudo, compte et connexion";
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        title={stripAccents(hint)}
        className="inline-flex size-9 shrink-0 items-center justify-center px-0 sm:size-auto sm:gap-1.5 sm:px-3"
        aria-label={stripAccents(hint)}
      >
        <FaUserCircle className={`h-4 w-4 ${player?.account ? "text-emerald-300" : "opacity-90"}`} aria-hidden />
        <span className="hidden max-w-[9rem] truncate sm:inline">{stripAccents(label)}</span>
      </Button>
      {/* Hors de la barre du haut (son flou d'arrière-plan décalerait la fenêtre, plus haute que l'écran). */}
      {mounted
        ? createPortal(<PseudoModal isOpen={open} onClose={() => setOpen(false)} player={player} />, document.body)
        : null}
    </>
  );
}
