// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Edit panel in the interface's language (Safelight 3.2.11, #326). Its
// text is keyed by the English: the panel reads it through api.i18n, and what
// it registers (the panel's title) Safelight translates under the same key.
// Every locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EditActionsPanel } from "../src/EditActionsPanel";
import { activate } from "../src/index";
import { React, initRuntime } from "../src/rt";
import type { LocalHistoryView } from "../src/safelight";
import manifest from "../safelight.json";
import { fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const BASIC: LocalHistoryView = {
  source: "basic",
  name: "Basic",
  steps: [
    { index: 1, label: "Exposure", timestamp: 1 },
    { index: 3, label: "Contrast", timestamp: 3 },
  ],
  cursor: 0,
};

afterEach(cleanup);

/** Every key the Edit panel shows: what it registers, and what the panel asks
 *  for before any extension edits, and with local steps to move and none. */
function shownKeys(): Set<string> {
  const keys = new Set<string>();
  const rig = fakeApi({ steps: 4 });
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  keys.add(manifest.name);
  render(<EditActionsPanel />);
  for (const local of [BASIC, { ...BASIC, cursor: -1 }, { ...BASIC, cursor: 1 }]) {
    act(() => rig.local.setState({ local }));
  }
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Edit in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its buttons in the language in use, each arrow kept with its word", () => {
    const fr = locale("fr");
    const rig = fakeApi({ steps: 4, local: BASIC, language: "fr", messages: fr });
    initRuntime(rig.api);
    render(<EditActionsPanel />);
    const labels = screen.getAllByRole("button").map((b) => b.textContent);
    expect(labels).toEqual([
      `↩ ${fr.Undo}`,
      `↪ ${fr.Redo}`,
      fr.Reset,
      `↩ ${fr["Local undo"]}`,
      `↪ ${fr["Local redo"]}`,
    ]);
    expect(screen.getByTitle(fr["Reset all edits"])).toBeTruthy();
  });

  it("names the extension and the step in the language in use, the step's name kept in English", () => {
    const de = locale("de");
    const rig = fakeApi({ steps: 4, local: BASIC, language: "de", messages: de });
    initRuntime(rig.api);
    render(<EditActionsPanel />);
    const [, , , localUndo, localRedo] = screen.getAllByRole("button");
    expect(localUndo.title).toBe(de["Undo {step} in {extension} only"].replace("{step}", "Exposure").replace("{extension}", "Basic"));
    expect(localRedo.title).toBe(de["Redo {step} in {extension} only"].replace("{step}", "Contrast").replace("{extension}", "Basic"));
    expect(localUndo.title).not.toContain(" only");
  });
});
