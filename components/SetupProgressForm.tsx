"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { stripAccents } from "@/lib/utils";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import type { OrderGroup } from "@/lib/progress-order";
import {
  clearGameStorageForUniverse,
  filterPlayableCharacters,
  getDifficultyConfig,
  isProgressConfigured,
  persistedFromSelection,
  resolveMaxDifficulty,
  saveSpoilerProgress,
  type ProgressFieldConfig,
  type SpoilerProgressSelection,
} from "@/lib/spoiler-progress";
import { Button } from "@/components/ui/Button";
import { setupReturnPath } from "@/lib/setup-return";
import { FaChevronDown, FaChevronUp, FaInfinity } from "react-icons/fa";

interface SetupProgressFormProps {
  universeId: string;
}

type GroupCheckState = "none" | "partial" | "all";

function selectionFromUi(allSeen: boolean, seenSet: Set<string>): SpoilerProgressSelection | null {
  if (allSeen) return { mode: "all" };
  if (seenSet.size === 0) return null;
  return { mode: "seen", labels: [...seenSet] };
}

function groupCheckState(group: OrderGroup, seenSet: Set<string>): GroupCheckState {
  let selected = 0;
  for (const item of group.leaves) {
    if (seenSet.has(item)) selected++;
  }
  if (selected === 0) return "none";
  if (selected === group.leaves.length) return "all";
  return "partial";
}

function IndeterminateCheckbox({
  state,
  onToggle,
  className = "",
}: {
  state: GroupCheckState;
  onToggle: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === "partial";
  }, [state]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={state === "all"}
      onChange={onToggle}
      className={className}
    />
  );
}

function OrderGroupNode({
  group,
  groupKey,
  seenSet,
  expandedKeys,
  onToggleExpand,
  onToggleItem,
  onToggleGroup,
  depth = 0,
}: {
  group: OrderGroup;
  groupKey: string;
  seenSet: Set<string>;
  expandedKeys: Set<string>;
  onToggleExpand: (key: string) => void;
  onToggleItem: (label: string) => void;
  onToggleGroup: (group: OrderGroup) => void;
  depth?: number;
}) {
  const state = groupCheckState(group, seenSet);
  const hasChildren = Boolean(group.children?.length);
  const hasItems = group.items.length > 0;
  const collapsible = hasChildren || hasItems;
  const expanded = expandedKeys.has(groupKey);

  return (
    <li
      className={
        depth === 0
          ? "rounded-md border border-gray-700/80 bg-gray-900/40"
          : "rounded-md border border-gray-700/50 bg-gray-900/25"
      }
    >
      <div
        className={`flex items-center gap-2 hover:bg-gray-700/30 ${
          depth === 0 ? "px-3 py-2.5" : "px-2 py-2"
        }`}
      >
        {collapsible ? (
          <button
            type="button"
            onClick={() => onToggleExpand(groupKey)}
            aria-expanded={expanded}
            aria-label={stripAccents(expanded ? "Replier" : "Déplier")}
            className="flex size-6 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-gray-700/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
          >
            <span className="text-xs" aria-hidden>
              {expanded ? (
                <FaChevronUp className="size-3" />
              ) : (
                <FaChevronDown className="size-3" />
              )}
            </span>
          </button>
        ) : (
          <span className="size-6 shrink-0" aria-hidden />
        )}
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
          <IndeterminateCheckbox
            state={state}
            onToggle={() => onToggleGroup(group)}
            className="size-4 shrink-0 rounded border-gray-500 bg-gray-900 text-ocean-500 focus:ring-ocean-500"
          />
          <span className={depth === 0 ? "text-sm font-medium text-white" : "text-sm text-gray-200"}>
            {stripAccents(group.label)}
          </span>
        </label>
      </div>
      {expanded && hasChildren ? (
        <ul className={`space-y-2 border-t border-gray-700/60 pb-2 pt-1 ${depth === 0 ? "pl-3 pr-2" : "pl-3 pr-1"}`}>
          {group.children!.map((child) => (
            <OrderGroupNode
              key={child.label}
              groupKey={`${groupKey}::${child.label}`}
              group={child}
              seenSet={seenSet}
              expandedKeys={expandedKeys}
              onToggleExpand={onToggleExpand}
              onToggleItem={onToggleItem}
              onToggleGroup={onToggleGroup}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}
      {expanded && !hasChildren && hasItems ? (
        <ul className="space-y-0.5 border-t border-gray-700/60 pb-2 pl-4 pr-2 pt-1">
          {group.items.map((label) => (
            <li key={label}>
              <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-1.5 hover:bg-gray-700/40">
                <input
                  type="checkbox"
                  checked={seenSet.has(label)}
                  onChange={() => onToggleItem(label)}
                  className="mt-0.5 size-4 shrink-0 rounded border-gray-500 bg-gray-900 text-ocean-500 focus:ring-ocean-500"
                />
                <span className="text-sm text-gray-300">{stripAccents(label)}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function GroupedOrderList({
  groups,
  seenSet,
  onToggleItem,
  onToggleGroup,
}: {
  groups: OrderGroup[];
  seenSet: Set<string>;
  onToggleItem: (label: string) => void;
  onToggleGroup: (group: OrderGroup) => void;
}) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  const onToggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <ul className="space-y-3">
      {groups.map((group) => (
        <OrderGroupNode
          key={group.label}
          groupKey={group.label}
          group={group}
          seenSet={seenSet}
          expandedKeys={expandedKeys}
          onToggleExpand={onToggleExpand}
          onToggleItem={onToggleItem}
          onToggleGroup={onToggleGroup}
        />
      ))}
    </ul>
  );
}

function FlatOrderList({
  labels,
  seenSet,
  onToggleItem,
}: {
  labels: string[];
  seenSet: Set<string>;
  onToggleItem: (label: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {labels.map((label) => (
        <li key={label}>
          <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 hover:bg-gray-700/50">
            <input
              type="checkbox"
              checked={seenSet.has(label)}
              onChange={() => onToggleItem(label)}
              className="mt-0.5 size-4 shrink-0 rounded border-gray-500 bg-gray-900 text-ocean-500 focus:ring-ocean-500"
            />
            <span className="text-sm text-gray-200">{stripAccents(label)}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function allLabelsForField(config: ProgressFieldConfig): string[] {
  return config.order;
}

export function SetupProgressForm({ universeId }: SetupProgressFormProps) {
  const router = useRouter();
  const { characters, fieldMapping } = useUniverseData();
  const { progressField, selection, setSelection, maxDifficulty, setMaxDifficulty } =
    useSpoilerProgress();
  const [allSeen, setAllSeen] = useState(false);
  const [seenSet, setSeenSet] = useState<Set<string>>(() => new Set());
  const [difficultyChoice, setDifficultyChoice] = useState<string>("");
  // Page du mode d'où l'on vient (« Jouer en mode infini »), sinon le jeu de l'univers.
  const [returnPath, setReturnPath] = useState(`/game/${universeId}`);
  useEffect(() => {
    setReturnPath(setupReturnPath(universeId, window.location.search));
  }, [universeId]);

  const difficultyConfig = useMemo(
    () => getDifficultyConfig({ id: universeId, name: "", characters, fieldMapping }),
    [universeId, characters, fieldMapping],
  );

  useEffect(() => {
    if (!selection) return;
    if (selection.mode === "all") {
      setAllSeen(true);
      setSeenSet(new Set());
      return;
    }
    setAllSeen(false);
    setSeenSet(new Set(selection.labels));
  }, [selection]);

  useEffect(() => {
    if (!difficultyConfig) {
      setDifficultyChoice("");
      return;
    }
    setDifficultyChoice(
      maxDifficulty ?? resolveMaxDifficulty(null, difficultyConfig) ?? difficultyConfig.order[0] ?? "",
    );
  }, [difficultyConfig, maxDifficulty]);

  const currentSelection = useMemo(
    () => selectionFromUi(allSeen, seenSet),
    [allSeen, seenSet],
  );

  const playableCount = useMemo(() => {
    const selectionForFilter: SpoilerProgressSelection | null = progressField
      ? currentSelection
      : { mode: "all" };
    if (progressField && !selectionForFilter) return 0;
    return filterPlayableCharacters(
      characters,
      progressField,
      selectionForFilter ?? { mode: "all" },
      difficultyConfig,
      difficultyConfig ? difficultyChoice || null : null,
    ).length;
  }, [
    characters,
    progressField,
    currentSelection,
    difficultyConfig,
    difficultyChoice,
  ]);

  if (!progressField && !difficultyConfig) return null;

  const alreadyConfigured = isProgressConfigured(progressField, selection);

  const toggleLabel = (label: string) => {
    setAllSeen(false);
    setSeenSet((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const toggleGroup = (group: OrderGroup) => {
    setAllSeen(false);
    setSeenSet((prev) => {
      const next = new Set(prev);
      const state = groupCheckState(group, prev);
      if (state === "all") {
        for (const item of group.leaves) next.delete(item);
      } else {
        for (const item of group.leaves) next.add(item);
      }
      return next;
    });
  };

  const selectAll = () => {
    if (!progressField) return;
    setAllSeen(false);
    setSeenSet(new Set(allLabelsForField(progressField)));
  };

  const clearAll = () => {
    setAllSeen(false);
    setSeenSet(new Set());
  };

  const canSubmit =
    (progressField ? Boolean(currentSelection) : true) &&
    playableCount > 0 &&
    (!difficultyConfig || Boolean(difficultyChoice));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectionToSave: SpoilerProgressSelection | null = progressField
      ? currentSelection
      : { mode: "all" };
    if (!selectionToSave) return;
    if (difficultyConfig && !difficultyChoice) return;
    const maxDiff = difficultyConfig ? difficultyChoice : null;
    saveSpoilerProgress(persistedFromSelection(universeId, selectionToSave, maxDiff));
    clearGameStorageForUniverse(universeId);
    setSelection(selectionToSave);
    if (maxDiff) setMaxDifficulty(maxDiff);
    router.push(returnPath);
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-lg space-y-5">
      <div className="space-y-2 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-gray-900/70 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-200">
          <FaInfinity className="h-3 w-3" aria-hidden />
          {stripAccents("Réglages du mode infini")}
        </p>
        <p className="text-xs text-gray-400">
          {stripAccents("Le défi du jour est le même pour tout le monde : ces réglages ne servent qu'au mode infini.")}
        </p>
        <Link
          href={returnPath}
          className="block text-sm font-medium text-gray-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
        >
          {stripAccents("← Retour au jeu")}
        </Link>
        {alreadyConfigured ? (
          <p className="text-xs text-amber-400/90">
            {stripAccents("Enregistrer relance une nouvelle partie infinie.")}
          </p>
        ) : null}
      </div>

      {progressField ? (
        <>
          <div className="space-y-2 text-center">
            <h2 className="text-xl font-semibold text-white">
              {stripAccents(progressField.texts?.title ?? "Qu'as-tu déjà vu ?")}
            </h2>
            <p className="text-sm text-gray-400">
              {stripAccents(
                progressField.texts?.description ??
                (progressField.groups?.length
                  ? "Coche ce que tu as vu. Seuls les personnages correspondants pourront être à deviner."
                  : `Coche les ${progressField.label.toLowerCase()} que tu as vus. Seuls les personnages correspondants pourront être à deviner.`),
              )}
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-600 bg-gray-800/80 px-4 py-3">
            <input
              type="checkbox"
              checked={allSeen}
              onChange={(e) => {
                setAllSeen(e.target.checked);
                if (e.target.checked) setSeenSet(new Set());
              }}
              className="size-4 shrink-0 rounded border-gray-500 bg-gray-900 text-ocean-500 focus:ring-ocean-500"
            />
            <span className="text-sm font-medium text-white">
              {stripAccents(progressField.texts?.allLabel ?? "J'ai tout vu (sans limite)")}
            </span>
          </label>

          {!allSeen ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-gray-300">
                  {progressField.label}
                </span>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-ocean-400 hover:text-ocean-300 focus:outline-none focus-visible:underline"
                  >
                    {stripAccents("Tout cocher")}
                  </button>
                  <span className="text-gray-600" aria-hidden>
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-gray-400 hover:text-gray-300 focus:outline-none focus-visible:underline"
                  >
                    {stripAccents("Tout décocher")}
                  </button>
                </div>
              </div>
              <div className="max-h-[min(28rem,55vh)] overflow-y-auto rounded-lg border border-gray-600 bg-gray-800/60 p-2 [scrollbar-width:thin]">
                {progressField.groups?.length ? (
                  <GroupedOrderList
                    groups={progressField.groups}
                    seenSet={seenSet}
                    onToggleItem={toggleLabel}
                    onToggleGroup={toggleGroup}
                  />
                ) : (
                  <FlatOrderList
                    labels={progressField.order}
                    seenSet={seenSet}
                    onToggleItem={toggleLabel}
                  />
                )}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <div className="space-y-2 text-center">
          <h2 className="text-xl font-semibold text-white">
            {stripAccents("Réglages de partie")}
          </h2>
          <p className="text-sm text-gray-400">
            {stripAccents("Choisis la difficulté maximale des personnages à deviner.")}
          </p>
        </div>
      )}

      {difficultyConfig ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-gray-300">
            {stripAccents(difficultyConfig.label)}
          </legend>
          <p className="text-xs text-gray-500">
            {stripAccents(
              "Le personnage à deviner aura cette difficulté ou une difficulté inférieure.",
            )}
          </p>
          <ul className="space-y-1.5 rounded-lg border border-gray-600 bg-gray-800/60 p-2">
            {difficultyConfig.order.map((label) => (
              <li key={label}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-gray-700/40">
                  <input
                    type="radio"
                    name="max-difficulty"
                    value={label}
                    checked={difficultyChoice === label}
                    onChange={() => setDifficultyChoice(label)}
                    className="size-4 shrink-0 border-gray-500 bg-gray-900 text-ocean-500 focus:ring-ocean-500"
                  />
                  <span className="text-sm text-white">{stripAccents(label)}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}

      {progressField && !currentSelection ? (
        <p className="text-center text-sm text-gray-500">
          {stripAccents("Coche au moins un élément ou choisis « tout vu ».")}
        </p>
      ) : (
        <p className="text-center text-sm text-gray-400">
          {playableCount > 0
            ? stripAccents(
                `${playableCount} personnage${playableCount > 1 ? "s" : ""} disponible${playableCount > 1 ? "s" : ""}`,
              )
            : stripAccents("Aucun personnage disponible avec cette sélection.")}
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="w-full"
        disabled={!canSubmit}
      >
        {stripAccents(alreadyConfigured ? "Enregistrer et rejouer" : "Jouer")}
      </Button>
    </form>
  );
}
