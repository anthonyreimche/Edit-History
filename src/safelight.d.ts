// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The slice of Safelight's extension API this extension touches, mirrored from
// the app's src/extensions/types.ts, src/extensions/ui-kit.tsx and
// src/state/develop-store.ts. Extensions are standalone bundles, so the host's
// source is not on the type path; React types come from @types/react (dev only).

import type { ButtonHTMLAttributes, ComponentType, CSSProperties, JSX, ReactNode } from "react";

export interface StoreApi<T> {
  (): T;
  <U>(selector: (state: T) => U): U;
  getState(): T;
  setState(partial: Partial<T> | ((s: T) => Partial<T>)): void;
  subscribe(listener: (state: T, prev: T) => void): () => void;
}

/** Core's develop params. The panel never reads one setting, only compares
 *  whole looks, so it keeps them opaque. */
export type DevelopParams = Readonly<Record<string, unknown>>;

/** One step of the open photo's edit history. */
export interface EditSnapshot {
  timestamp: number;
  label: string;
  params: DevelopParams;
  /** Extension values by qualified key; absent on steps that hold none. */
  paramBag?: Readonly<Record<string, unknown>>;
  /** The extension that made the step, by id. None on core's own steps
   *  (Original, Reset, the processing update) and on steps saved before 3.2.8. */
  source?: string;
  /** Set on a local undo, redo or jump of `source`'s own history. */
  local?: { to: number | null };
}

export interface DevelopStoreState {
  /** The look the photo shows now. */
  params: DevelopParams;
  paramBag: Readonly<Record<string, unknown>>;
  /** The open photo's edit history, oldest first. */
  history: readonly EditSnapshot[];
  /** The step the photo shows now; -1 with no photo open. */
  historyIndex: number;
  undo(): void;
  redo(): void;
  /** Start the photo over at its defaults, as one undoable step. */
  reset(): Promise<void>;
  /** Take back or bring forward one of `source`'s own steps, as a step that
   *  keeps every other tool's edits (Safelight 3.2.8). */
  localUndo(source: string): Promise<void>;
  localRedo(source: string): Promise<void>;
}

/** One step an extension made. */
export interface LocalStep {
  index: number;
  label: string;
  timestamp: number;
}

/** An extension's local history on the open photo (Safelight 3.2.8). */
export interface LocalHistoryView {
  source: string;
  name: string;
  /** Its steps, oldest first; those past `cursor` are its redo. */
  steps: LocalStep[];
  /** The step its settings show now, -1 before its first. */
  cursor: number;
}

export interface PanelDockDefault {
  module: "library" | "develop";
  direction: "left" | "right" | "bottom";
  order?: number;
  width?: number;
  height?: number;
}

export interface PanelContribution {
  /** Globally unique, e.g. "core.histogram" or "my-ext.fancy-curves". */
  id: string;
  title: string;
  component: ComponentType;
  defaultDock?: PanelDockDefault;
  /** The modules the panel may be docked in; omitted, every module (Safelight 3.2.8). */
  modules?: readonly string[];
  /** Right-clicking the panel's dock header offers "Reset to defaults". */
  onReset?: () => void;
}

/** A stylesheet applied to every app window after the core styles. Extension
 *  rules are unlayered, so they win over Tailwind utility classes at equal or
 *  lower specificity; disabling the extension removes the sheet. */
export interface StylesheetContribution {
  id: string;
  css: string;
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  /** Render as the selected/active state (accent fill), overriding the variant. */
  active?: boolean;
  /** Stretch to the container width. */
  full?: boolean;
}

export interface StackProps {
  children: ReactNode;
  /** Gap in pixels. */
  gap?: number;
  style?: CSSProperties;
}

export interface RowProps {
  children: ReactNode;
  gap?: number;
  align?: CSSProperties["alignItems"];
  justify?: CSSProperties["justifyContent"];
  wrap?: boolean;
  style?: CSSProperties;
}

/** A stage uniform, as far as the panel reads it. Its bag key is
 *  "<stageId>.<key>". */
export interface UniformDeclaration {
  key: string;
  /** The extension works this value out for each photo, so it is never an
   *  edit: core's Reset keeps it and a change to it adds no step. */
  computed?: boolean;
}

export interface StagePass {
  uniforms?: UniformDeclaration[];
}

export interface RegisteredProcessingStage {
  id: string;
  uniforms: UniformDeclaration[];
  passes?: StagePass[];
}

/** The contribution registry, the one slice the panel reads. */
export interface RegistryState {
  /** Keyed by stage id. */
  processingStages: Readonly<Record<string, RegisteredProcessingStage>>;
}

export interface SafelightAPI {
  version: 1;
  extensionId: string;
  react: typeof import("react");
  registerPanel(c: PanelContribution): void;
  registerStylesheet(c: StylesheetContribution): void;
  ui: {
    Button: (props: ButtonProps) => JSX.Element;
    Stack: (props: StackProps) => JSX.Element;
    Row: (props: RowProps) => JSX.Element;
  };
  /** This extension's translations: locales/<code>.json, keyed by the English
   *  text, read before activate. A key no file has shows as English, its
   *  placeholders filled. Registered text (titles, settings) is translated by
   *  Safelight under the same English keys. Needs Safelight 3.2.11. */
  i18n: {
    t(key: string, values?: Readonly<Record<string, string | number>>): string;
    useT(): (key: string, values?: Readonly<Record<string, string | number>>) => string;
    language(): string;
    useLanguage(): string;
    onChange(listener: (language: string) => void): () => void;
  };
  stores: {
    useDevelopStore: StoreApi<DevelopStoreState>;
  };
  /** The contribution registry, read-only. React hook. */
  registry: {
    use<T>(selector: (s: RegistryState) => T): T;
  };
  /** Local history (Safelight 3.2.8) and the photo's processing. */
  develop: {
    useLocalHistory(source: string | null): LocalHistoryView | null;
    /** The latest edited extension, or the one picked in the History panel. */
    useChosenHistorySource(): string | null;
    /** Whether the open photo is stored at an older process version than the
     *  current one, which a Reset updates (Safelight 3.2.0). */
    useOlderProcessing(): boolean;
  };
}

export interface ExtensionModule {
  activate(api: SafelightAPI): void;
  deactivate?(): void;
}
