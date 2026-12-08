"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Univers sans setup : renvoie vers le jeu côté client.
 * Un `redirect()` serveur dans une page exportée en statique (output: "export")
 * donne un écran vide lors d'une navigation client, d'où ce composant.
 */
export function SetupRedirect({ universeId }: { universeId: string }) {
  const router = useRouter();
  const href = `/game/${universeId}`;

  useEffect(() => {
    router.replace(href);
  }, [router, href]);

  return (
    <div className="flex min-h-[40vh] items-center justify-center text-gray-400">
      <Link href={href} replace className="hover:text-white">
        Chargement…
      </Link>
    </div>
  );
}
