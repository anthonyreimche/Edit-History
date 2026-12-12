// A stand-in Safelight API over real React and zustand. The develop store keeps
// an edit history the way core's does (undo and redo move through it and show
// the step's look; reset puts the fresh look back as a step that drops any redo
// steps, and adds none when the look is fresh already; values a stage declares
// `computed` are kept and never count, as core's are), every store action is
// recorded, and so is every registration. The registry holds the stages the
// test gives, and the test may register more later. The chosen extension's local history is whatever
// the test sets in `local`; local undo and redo are recorded, not made.

import * as React from "react";
import { create } from "zustand";
import type {
  ButtonProps,
  DevelopParams,
  DevelopStoreState,
  EditSnapshot,
  LocalHistoryView,
  PanelContribution,
  RegisteredProcessingStage,
  RegistryState,
  RowProps,
  SafelightAPI,
  StackProps,
  StoreApi,
  StylesheetContribution,
} from "../../src/safelight";

// The kit's small button pads its label by 8 px a side.
function Button({ variant = "secondary", size = "md", full: _full, active: _active, style, ...rest }: ButtonProps) {
  return React.createElement("button", {
    type: "button",
    "data-kit-variant": variant,
    "data-kit-size": size,
    style: { paddingLeft: 8, paddingRight: 8, ...style },
    ...rest,
  });
}

function Stack({ children, gap = 8, style }: StackProps) {
  return React.createElement("div", { "data-kit-stack": "", style: { display: "flex", flexDirection: "column", gap, ...style } }, children);
}

function Row({ children, gap = 8, align = "center", wrap, style }: RowProps) {
  const flexWrap = wrap ? "wrap" : undefined;
  return React.createElement("div", { "data-kit-row": "", style: { display: "flex", gap, alignItems: align, flexWrap, ...style } }, children);
}

export type DevelopAction = "undo" | "redo" | "reset" | `localUndo ${string}` | `localRedo ${string}`;

export interface Rig {
  api: SafelightAPI;
  develop: StoreApi<DevelopStoreState>;
  /** Move the history to `index` and show its look, as the History list does. */
  show(index: number): void;
  /** Every develop store action called, in order. */
  calls: DevelopAction[];
  /** The chosen extension's local history, null before any extension edits. */
  local: StoreApi<{ local: LocalHistoryView | null }>;
  /** The contribution registry; set `processingStages` to register stages. */
  registry: StoreApi<RegistryState>;
  panels: PanelContribution[];
  stylesheets: StylesheetContribution[];
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

/** The look core's reset() gives the stand-in photo. */
export const FRESH = { exposure: 0, contrast: 0, processVersion: 3 } as const;

export const snapshot = (label: string, params: DevelopParams = FRESH, paramBag?: EditSnapshot["paramBag"]): EditSnapshot => ({
  timestamp: 0,
  label,
  params,
  ...(paramBag && { paramBag }),
});

const lookOf = (step: EditSnapshot | undefined) => ({ params: step?.params ?? FRESH, paramBag: step?.paramBag ?? {} });

/** The bag keys of `stages`' computed uniforms, inline and in passes. */
function computedKeys(stages: RegistryState["processingStages"]): Set<string> {
  const keys = new Set<string>();
  for (const stage of Object.values(stages)) {
    for (const u of [...stage.uniforms, ...(stage.passes ?? []).flatMap((p) => p.uniforms ?? [])]) {
      if (u.computed) keys.add(`${stage.id}.${u.key}`);
    }
  }
  return keys;
}

const split = (bag: Readonly<Record<string, unknown>>, computed: Set<string>, keep: boolean) =>
  Object.fromEntries(Object.entries(bag).filter(([key, value]) => value !== undefined && computed.has(key) === keep));

/** A history of `steps` edits showing step `at` (0-based), or the given
 *  `history`; step 0 holds the fresh look and step i an Exposure of i. The
 *  store shows the look of the step it stands on. With no steps, no photo is
 *  open: an empty history at index -1, as core starts. `olderProcessing` is
 *  whether the photo is stored at an older process version than core's.
 *  `messages` translates keys into `language`. */
export function fakeApi({
  steps = 0,
  history = Array.from({ length: steps }, (_, i) => snapshot(`Step ${i}`, { ...FRESH, exposure: i })),
  at = history.length - 1,
  local = null,
  olderProcessing = false,
  stages = {},
  language = "en",
  messages = {},
}: {
  steps?: number;
  history?: EditSnapshot[];
  at?: number;
  local?: LocalHistoryView | null;
  olderProcessing?: boolean;
  stages?: Record<string, RegisteredProcessingStage>;
  language?: string;
  messages?: Record<string, string>;
} = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const registry = create<RegistryState>()(() => ({ processingStages: stages }));
  const calls: DevelopAction[] = [];
  const chosen = create<{ local: LocalHistoryView | null }>()(() => ({ local }));
  const panels: PanelContribution[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const develop: StoreApi<DevelopStoreState> = create<DevelopStoreState>()((set) => ({
    history,
    historyIndex: at,
    ...lookOf(history[at]),
    undo: () => {
      calls.push("undo");
      set((s) => (s.historyIndex > 0 ? { historyIndex: s.historyIndex - 1, ...lookOf(s.history[s.historyIndex - 1]) } : {}));
    },
    redo: () => {
      calls.push("redo");
      set((s) =>
        s.historyIndex < s.history.length - 1
          ? { historyIndex: s.historyIndex + 1, ...lookOf(s.history[s.historyIndex + 1]) }
          : {},
      );
    },
    reset: async () => {
      calls.push("reset");
      set((s) => {
        const computed = computedKeys(registry.getState().processingStages);
        const paramBag = split(s.paramBag, computed, true);
        const shown = lookOf(s.history[s.historyIndex]);
        const edit = (look: { params: DevelopParams; paramBag: Readonly<Record<string, unknown>> }) =>
          JSON.stringify([look.params, split(look.paramBag, computed, false)]);
        if (edit(shown) === edit({ params: FRESH, paramBag })) return { params: FRESH, paramBag };
        const history = [...s.history.slice(0, s.historyIndex + 1), snapshot("Reset", FRESH, paramBag)];
        return { history, historyIndex: history.length - 1, params: FRESH, paramBag };
      });
    },
    localUndo: async (source) => void calls.push(`localUndo ${source}`),
    localRedo: async (source) => void calls.push(`localRedo ${source}`),
  }));
  const api: SafelightAPI = {
    version: 1,
    extensionId: "safelight.edit",
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerStylesheet: (c) => void stylesheets.push(c),
    ui: { Button, Stack, Row },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    stores: { useDevelopStore: develop },
    registry: { use: (selector) => registry(selector) },
    develop: {
      useChosenHistorySource: () => chosen((s) => s.local?.source ?? null),
      useLocalHistory: (source) => {
        const view = chosen((s) => s.local);
        return source && view?.source === source ? view : null;
      },
      useOlderProcessing: () => olderProcessing,
    },
  };
  const show = (index: number) => develop.setState((s) => ({ historyIndex: index, ...lookOf(s.history[index]) }));
  return { api, develop, show, calls, local: chosen, registry, panels, stylesheets, asked };
}
