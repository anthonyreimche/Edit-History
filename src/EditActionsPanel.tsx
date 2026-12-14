// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The "Edit" panel: undo, redo and reset for the open photo's edit, and below
// them local undo and redo, which move only the chosen extension's own steps
// (the one edited last, or the one picked in the History panel).

import type { CSSProperties, ReactElement } from "react";
import { React, api } from "./rt";
import type { DevelopStoreState, EditSnapshot, LocalHistoryView, RowProps } from "./safelight";
import { computedKeys, sameLook } from "./same-look";

const GAP = 6;

// Labels never break inside a button, and the non-breaking space keeps each
// arrow with its word. Side by side, a row's buttons take equal shares (no
// minimum width, so a wider label takes from its own padding rather than
// widening its button). When Undo, Redo and Reset can't sit side by side at
// their one-line widths but Undo and Redo can, as in German, Reset drops to a
// full-width line of its own beneath them. When any pair still can't, or a
// label can't fit inside its share, every row stacks its buttons full width,
// so the panel keeps one button size and one layout.
interface Layout {
  row: Omit<RowProps, "children">;
  button: CSSProperties;
  reset: CSSProperties;
  label(row: number, index: number, text: string): ReactElement;
}

const SHARE = { flex: 1, minWidth: 0, whiteSpace: "nowrap" } as const;
const SIDE_BY_SIDE = {
  row: { gap: GAP, align: "stretch" },
  button: SHARE,
  reset: SHARE,
} as const;
const RESET_BELOW = {
  row: { gap: GAP, align: "stretch", wrap: true },
  button: SHARE,
  reset: { flexBasis: "100%", whiteSpace: "nowrap" },
} as const;
const STACKED = {
  row: { gap: GAP, align: "stretch", style: { flexDirection: "column" } },
  button: { whiteSpace: "nowrap" },
  reset: { whiteSpace: "nowrap" },
} as const;
const LAYOUTS = { side: SIDE_BY_SIDE, resetBelow: RESET_BELOW, stacked: STACKED } as const;
type Fit = keyof typeof LAYOUTS;

/** Labels by row: the global row, then the Local row. */
type Labels = (HTMLSpanElement | null)[][];

// Core's develop store commits a whole-photo Reset under this label, with no source.
const CORE_RESET_LABEL = "Reset";

/** Whether a step holds the photo's fresh look as core made it: the Original,
 *  or core's own Reset. An extension's step of that name holds its own look. */
function isFreshStep(step: EditSnapshot, index: number): boolean {
  return index === 0 || (step.label === CORE_RESET_LABEL && !step.source && !step.local);
}

/** Whether the look shown, and the step it stands on, both match a fresh
 *  step's, so a Reset would add no step and change nothing. Values worked out
 *  for the photo (`computed`) don't count: they reach the bag after the step is
 *  stored, and core's Reset keeps them. */
function showsFreshLook(s: DevelopStoreState, computed: ReadonlySet<string>): boolean {
  const shown = s.history[s.historyIndex];
  if (!shown) return false;
  const live = { params: s.params, paramBag: s.paramBag };
  return s.history.some(
    (step, index) => isFreshStep(step, index) && sameLook(live, step, computed) && sameLook(shown, step, computed),
  );
}

export function EditActionsPanel() {
  const { Button, Stack, Row } = api.ui;
  const useDevelopStore = api.stores.useDevelopStore;
  const reset = useDevelopStore((s) => s.reset);
  const undo = useDevelopStore((s) => s.undo);
  const redo = useDevelopStore((s) => s.redo);
  const historyIndex = useDevelopStore((s) => s.historyIndex);
  const historyLength = useDevelopStore((s) => s.history.length);
  const stages = api.registry.use((s) => s.processingStages);
  const computed = React.useMemo(() => computedKeys(stages), [stages]);
  const showsFresh = useDevelopStore((s) => showsFreshLook(s, computed));
  const olderProcessing = api.develop.useOlderProcessing();
  const t = api.i18n.useT();
  const labels = React.useRef<Labels>([[], []]);
  const layout: Layout = {
    ...LAYOUTS[useFit(labels)],
    label: (row, index, text) => (
      <span
        ref={(el) => {
          labels.current[row][index] = el;
        }}
      >
        {text}
      </span>
    ),
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < historyLength - 1;
  // A fresh step holds the fresh look at the version it was made at, so a
  // Reset on that look changes nothing unless it updates the processing.
  const canReset = historyIndex >= 0 && (!showsFresh || olderProcessing);

  return (
    <Stack gap={8} style={{ padding: "0.75rem" }}>
      <Row {...layout.row}>
        <Button size="sm" style={layout.button} onClick={undo} disabled={!canUndo} title={t("Undo")}>
          {layout.label(0, 0, `↩\u00a0${t("Undo")}`)}
        </Button>
        <Button size="sm" style={layout.button} onClick={redo} disabled={!canRedo} title={t("Redo")}>
          {layout.label(0, 1, `↪\u00a0${t("Redo")}`)}
        </Button>
        <Button size="sm" style={layout.reset} onClick={reset} disabled={!canReset} title={t("Reset all edits")}>
          {layout.label(0, 2, t("Reset"))}
        </Button>
      </Row>
      <LocalActions layout={layout} />
    </Stack>
  );
}

/** How the rows fit: every row side by side, Reset below Undo and Redo, or
 *  every button stacked, watching the dock's width and the labels' (Larger text
 *  resizes them). Until the dock lays the panel out, it keeps what it had. */
function useFit(labels: { readonly current: Labels }): Fit {
  const [fit, setFit] = React.useState<Fit>("side");
  React.useLayoutEffect(() => {
    const measure = () => {
      const [global, local] = labels.current;
      const whole = rowFits(global);
      const pair = rowFits(global.slice(0, 2));
      const localFits = rowFits(local);
      if (whole === null || pair === null || localFits === null) return;
      setFit(!localFits ? "stacked" : whole ? "side" : pair ? "resetBelow" : "stacked");
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const label of labels.current.flat()) {
      if (!label) continue;
      observer.observe(label);
      const row = label.parentElement?.parentElement;
      if (row) observer.observe(row);
    }
    return () => observer.disconnect();
  }, [labels]);
  return fit;
}

/** Whether a row's buttons fit side by side in equal shares with one-line
 *  labels: all of them with their padding, and each label inside its share's
 *  borders. Null while the dock is hidden. A kit row holds its buttons
 *  directly, and each button holds its label. */
function rowFits(row: (HTMLSpanElement | null)[]): boolean | null {
  const width = row[0]?.parentElement?.parentElement?.getBoundingClientRect().width ?? 0;
  if (width === 0) return null;
  const gaps = GAP * (row.length - 1);
  const share = (width - gaps) / row.length;
  let needed = gaps;
  for (const label of row) {
    const button = label?.parentElement;
    if (!label || !button) return null;
    const box = getComputedStyle(button);
    const bare = label.getBoundingClientRect().width + px(box.borderLeftWidth) + px(box.borderRightWidth);
    if (bare > share) return false;
    needed += bare + px(box.paddingLeft) + px(box.paddingRight);
  }
  return needed <= width;
}

const px = (value: string) => parseFloat(value) || 0;

type Translate = ReturnType<typeof api.i18n.useT>;

const NO_LOCAL = {
  undo: "Undo the last change of the extension edited last, keeping every other tool's edits",
  redo: "Redo the last change Local undo took back, keeping every other tool's edits",
} as const;
const LOCAL_STEP = {
  undo: "Undo {step} in {extension} only",
  redo: "Redo {step} in {extension} only",
} as const;
const NOTHING_LOCAL = {
  undo: "Nothing to undo in {extension}",
  redo: "Nothing to redo in {extension}",
} as const;

function LocalActions({ layout }: { layout: Layout }) {
  const { Button, Row } = api.ui;
  const localUndo = api.stores.useDevelopStore((s) => s.localUndo);
  const localRedo = api.stores.useDevelopStore((s) => s.localRedo);
  const local = api.develop.useLocalHistory(api.develop.useChosenHistorySource());
  const t = api.i18n.useT();
  const undone = local?.steps[local.cursor];
  const redone = local?.steps[local.cursor + 1];
  return (
    <Row {...layout.row}>
      <Button
        size="sm"
        style={layout.button}
        onClick={() => local && void localUndo(local.source)}
        disabled={!undone}
        title={tip(t, local, undone?.label, "undo")}
      >
        {layout.label(1, 0, `↩\u00a0${t("Local undo")}`)}
      </Button>
      <Button
        size="sm"
        style={layout.button}
        onClick={() => local && void localRedo(local.source)}
        disabled={!redone}
        title={tip(t, local, redone?.label, "redo")}
      >
        {layout.label(1, 1, `↪\u00a0${t("Local redo")}`)}
      </Button>
    </Row>
  );
}

// The step's name stays English: it is saved with the edit.
function tip(t: Translate, local: LocalHistoryView | null, step: string | undefined, verb: "undo" | "redo"): string {
  if (!local) return t(NO_LOCAL[verb]);
  const extension = local.name;
  return step ? t(LOCAL_STEP[verb], { step, extension }) : t(NOTHING_LOCAL[verb], { extension });
}
