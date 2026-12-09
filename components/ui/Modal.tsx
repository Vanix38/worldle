"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  closeLabel?: string;
  /** Classes du contenu sous le titre (défaut : texte secondaire). */
  contentClassName?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  closeLabel = "Fermer",
  contentClassName = "text-gray-300",
}: ModalProps) {
  const previousActiveRef = useRef<HTMLElement | null>(null);
  // onClose est souvent une fonction recréée à chaque rendu : on la garde dans une ref pour que
  // l'effet ne dépende que de isOpen. Sinon, chaque frappe dans un champ relançait l'effet, dont
  // le nettoyage redonne le focus à l'élément d'avant l'ouverture (le champ perdait le focus).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveRef.current?.focus();
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <motion.div
            className="fixed inset-0 bg-gray-950/75 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
          />
          <motion.div
            className="wd-modal relative z-10 max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto p-5 sm:p-7"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2
                id="modal-title"
                className="wd-modal-title text-2xl sm:text-[1.75rem]"
              >
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[2.75rem] min-w-[2.75rem] rounded-lg text-gray-400 transition hover:bg-gray-700 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
                aria-label={closeLabel}
              >
                <span className="text-2xl leading-none">&times;</span>
              </button>
            </div>
            <div className={contentClassName}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
