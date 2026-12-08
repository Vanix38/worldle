"use client";

import { useEffect, useState } from "react";
import { FaUserCircle } from "react-icons/fa";
import {
  declinePseudo,
  getLocalPlayer,
  hasAnsweredPseudo,
  leaderboardEnabled,
  PLAYER_CHANGE_EVENT,
  registerPlayer,
  type LocalPlayer,
} from "@/lib/leaderboard";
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

function PseudoModal({ isOpen, onClose, player }: { isOpen: boolean; onClose: () => void; player: LocalPlayer | null }) {
  const [pseudo, setPseudo] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPseudo("");
      setError(null);
    }
  }, [isOpen]);

  const submit = async () => {
    if (pseudo.trim().length < 3 || pending) return;
    setPending(true);
    setError(null);
    try {
      await registerPlayer(pseudo);
      onClose();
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        // Fermer sans répondre la première fois = refuser (on ne redemande pas à chaque page).
        if (!hasAnsweredPseudo()) declinePseudo();
        onClose();
      }}
      title={stripAccents(player ? "Ton pseudo" : "Classement du défi du jour")}
      closeLabel={stripAccents("Fermer")}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-[15px] leading-relaxed text-gray-300">
          {player
            ? stripAccents(
                `Tu joues sous le pseudo « ${player.pseudo} » : tes défis du jour réussis entrent au classement. Tu peux en prendre un autre (tes résultats du jour restent sous l'ancien) ou ne plus être classé.`
              )
            : stripAccents(
                "Choisis un pseudo pour apparaître au classement quand tu réussis un défi du jour (nombre d'essais et temps). Sans pseudo, tes résultats ne sont pas enregistrés. Tu pourras changer d'avis avec le bouton en haut à droite."
              )}
        </p>
        <input
          value={pseudo}
          onChange={(e) => setPseudo(e.target.value)}
          maxLength={20}
          minLength={3}
          autoComplete="nickname"
          aria-label={stripAccents("Pseudo")}
          placeholder={stripAccents(player ? "Nouveau pseudo" : "Ton pseudo")}
          className="min-h-[2.75rem] w-full rounded-xl border border-white/15 bg-gray-950/80 px-3 text-white placeholder:text-gray-500 focus:border-ocean-500 focus:outline-none"
        />
        {error ? <p className="text-sm text-red-300">{stripAccents(error)}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={decline}>
            {stripAccents(player ? "Ne plus être classé" : "Non merci")}
          </Button>
          <Button type="submit" variant="primary" size="lg" disabled={pending || pseudo.trim().length < 3}>
            {stripAccents(pending ? "Envoi…" : "Valider")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Bouton « pseudo » de la barre du haut + demande du pseudo à la première visite (quelle que soit
 * la page d'arrivée, après la fenêtre de bienvenue). Rien si le classement est désactivé.
 */
export function PlayerPseudoButton() {
  const player = useLocalPlayer();
  const [open, setOpen] = useState(false);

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

  if (!leaderboardEnabled) return null;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        title={stripAccents(player ? `Pseudo : ${player.pseudo}` : "Choisir un pseudo pour le classement")}
        className="inline-flex size-9 shrink-0 items-center justify-center px-0 sm:size-auto sm:gap-1.5 sm:px-3"
        aria-label={stripAccents(player ? `Pseudo : ${player.pseudo}` : "Choisir un pseudo")}
      >
        <FaUserCircle className="h-4 w-4 opacity-90" aria-hidden />
        <span className="hidden max-w-[9rem] truncate sm:inline">
          {stripAccents(player ? player.pseudo : "Pseudo")}
        </span>
      </Button>
      <PseudoModal isOpen={open} onClose={() => setOpen(false)} player={player} />
    </>
  );
}
