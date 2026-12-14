// The Edit panel in a DOM, over a real zustand develop store: Undo and Redo
// enabled only when there is a step to move to, Reset only when the photo shows
// something to reset, each button
// calling its store action, and the buttons following history changes made
// anywhere else (the keyboard shortcuts, the History list). Below them, Local
// undo and Local redo take back or bring forward only the chosen extension's
// own steps.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditActionsPanel } from "../src/EditActionsPanel";
import type { LocalHistoryView } from "../src/safelight";
import { React, initRuntime } from "../src/rt";
import { FRESH, fakeApi, snapshot, type Rig } from "./support/fake-api";

afterEach(cleanup);

function mount(history: Parameters<typeof fakeApi>[0] = {}): Rig {
  const rig = fakeApi(history);
  initRuntime(rig.api);
  render(<EditActionsPanel />);
  return rig;
}

const undo = () => screen.getByTitle<HTMLButtonElement>("Undo");
const redo = () => screen.getByTitle<HTMLButtonElement>("Redo");
const reset = () => screen.getByTitle<HTMLButtonElement>("Reset all edits");
const NBSP = "\u00a0";

describe("EditActionsPanel", () => {
  it("shows Undo, Redo and Reset in one row with core's labels", () => {
    mount();
    const row = undo().parentElement;
    expect(row?.hasAttribute("data-kit-row")).toBe(true);
    const buttons = [...(row?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    expect(buttons.map((b) => b.textContent)).toEqual([`↩${NBSP}Undo`, `↪${NBSP}Redo`, "Reset"]);
    expect(buttons.every((b) => b.dataset.kitVariant === "secondary" && b.dataset.kitSize === "sm")).toBe(true);
  });

  it("insets its content by core panels' 12 px body padding", () => {
    mount();
    const body = undo().closest<HTMLElement>("[data-kit-stack]");
    expect(body?.style.padding).toBe("0.75rem");
    const rows = [...(body?.querySelectorAll<HTMLElement>("[data-kit-row]") ?? [])];
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.style.padding === "")).toBe(true);
  });

  it("disables Undo, Redo and Reset with no photo open", () => {
    mount();
    expect(undo().disabled).toBe(true);
    expect(redo().disabled).toBe(true);
    expect(reset().disabled).toBe(true);
  });

  it("disables Reset while the photo shows its Original, which a Reset would not change", () => {
    mount({ steps: 1, at: 0 });
    expect(reset().disabled).toBe(true);
    cleanup();
    mount({ steps: 3, at: 0 });
    expect(reset().disabled).toBe(true);
    cleanup();
    mount({ steps: 3, at: 1 });
    expect(reset().disabled).toBe(false);
  });

  it("enables Reset at the Original of a photo stored at an older process version, which a Reset updates", () => {
    mount({ steps: 1, at: 0, olderProcessing: true });
    expect(reset().disabled).toBe(false);
  });

  it("disables Reset right after a Reset, whose step already shows the fresh look", async () => {
    const rig = mount({ steps: 3, at: 1 });
    await act(async () => {
      fireEvent.click(reset());
    });
    expect(rig.develop.getState().history[rig.develop.getState().historyIndex].label).toBe("Reset");
    expect(reset().disabled).toBe(true);
    act(() => rig.show(1));
    expect(reset().disabled).toBe(false);
  });

  it("disables Reset on a stored Reset step, but takes no look from an extension's step of that name", () => {
    const exposed = { ...FRESH, exposure: 1 };
    mount({ history: [snapshot("Original"), { ...snapshot("Exposure", exposed), source: "basic" }, snapshot("Reset")] });
    expect(reset().disabled).toBe(true);
    cleanup();
    const masked = { ...FRESH, masks: [1] };
    mount({
      history: [
        snapshot("Original"),
        { ...snapshot("Reset", masked), source: "masking" },
        { ...snapshot("Exposure", exposed), source: "basic" },
        { ...snapshot("Exposure", masked), source: "basic" },
      ],
    });
    expect(reset().disabled).toBe(false);
  });

  it("enables Reset on a Reset step made at an older process version, which a Reset updates", () => {
    mount({ history: [snapshot("Original"), snapshot("Reset")], olderProcessing: true });
    expect(reset().disabled).toBe(false);
  });

  it("follows Reset's state when the history moves elsewhere", () => {
    const rig = mount({ steps: 3, at: 2 });
    expect(reset().disabled).toBe(false);
    act(() => rig.show(0));
    expect(reset().disabled).toBe(true);
  });

  // A Reset that finds the fresh look adds no step and changes nothing (#328).
  it("disables Reset once a step puts the fresh look back, as Exposure +1 then 0 does", () => {
    const exposed = { ...FRESH, exposure: 1 };
    const rig = mount({
      history: [snapshot("Original"), snapshot("Exposure", exposed), snapshot("Exposure", { ...FRESH })],
    });
    expect(reset().disabled).toBe(true);
    act(() => rig.show(1));
    expect(reset().disabled).toBe(false);
    cleanup();
    mount({
      history: [
        snapshot("Original"),
        snapshot("Exposure", exposed),
        snapshot("Reset"),
        snapshot("Exposure", exposed),
        snapshot("Exposure", { ...FRESH }),
      ],
    });
    expect(reset().disabled).toBe(true);
  });

  it("disables Reset after a Reset when a local undo there changed nothing", () => {
    mount({
      history: [
        snapshot("Original"),
        { ...snapshot("Sharpening Amount", { ...FRESH, sharpening: 40 }), source: "detail" },
        snapshot("Reset", FRESH, { "detail.computed": 3 }),
        { ...snapshot("Undo Sharpening Amount", { ...FRESH }, { "detail.computed": 3 }), source: "detail", local: { to: null } },
      ],
    });
    expect(reset().disabled).toBe(true);
  });

  it("enables Reset when an extension value or a change not yet stored differs from the fresh look", () => {
    mount({ history: [snapshot("Original"), { ...snapshot("Mask", FRESH, { "masking.amount": 2 }), source: "masking" }] });
    expect(reset().disabled).toBe(false);
    cleanup();
    const rig = mount({ steps: 1, at: 0 });
    act(() => rig.develop.setState({ params: { ...FRESH, exposure: 0.5 } }));
    expect(reset().disabled).toBe(false);
  });

  it("counts a setting left undefined as absent, as a saved edit does", () => {
    mount({ history: [snapshot("Original"), snapshot("Exposure", { ...FRESH, exposure: 1 }), snapshot("Exposure", { ...FRESH, crop: undefined })] });
    expect(reset().disabled).toBe(true);
  });

  // Values a stage declares `computed` (Lens Correction's profile, say) reach the
  // bag after the Original is stored. Core's Reset keeps them and never counts
  // them, so neither does Reset's state.
  const LENS = {
    "lens.distortion": { id: "lens.distortion", uniforms: [{ key: "k1", computed: true }, { key: "manual" }] },
    "lens.ca": { id: "lens.ca", uniforms: [], passes: [{ uniforms: [{ key: "kr", computed: true }] }] },
  };
  const WORKED_OUT = { "lens.distortion.k1": 0.02, "lens.ca.kr": 1.001 };

  it("disables Reset at the Original while only values worked out for the photo differ, inline or in a pass", async () => {
    const rig = mount({ steps: 1, at: 0, stages: LENS });
    act(() => rig.develop.setState({ paramBag: WORKED_OUT }));
    expect(reset().disabled).toBe(true);
    await act(async () => {
      await rig.develop.getState().reset();
    });
    expect(rig.develop.getState().history).toHaveLength(1);
    expect(rig.develop.getState().paramBag).toEqual(WORKED_OUT);
  });

  it("disables Reset once Exposure +1 then 0 puts the fresh look back, whatever values were worked out since", () => {
    const rig = mount({
      stages: LENS,
      history: [
        snapshot("Original"),
        { ...snapshot("Exposure", { ...FRESH, exposure: 1 }, WORKED_OUT), source: "basic" },
        { ...snapshot("Exposure", { ...FRESH }, WORKED_OUT), source: "basic" },
      ],
    });
    expect(reset().disabled).toBe(true);
    act(() => rig.develop.setState({ paramBag: { ...WORKED_OUT, "lens.distortion.k1": 0.03 } }));
    expect(reset().disabled).toBe(true);
    act(() => rig.show(1));
    expect(reset().disabled).toBe(false);
  });

  it("still counts a stage's own setting that isn't worked out for the photo", () => {
    const rig = mount({ steps: 1, at: 0, stages: LENS });
    act(() => rig.develop.setState({ paramBag: { ...WORKED_OUT, "lens.distortion.manual": 2 } }));
    expect(reset().disabled).toBe(false);
  });

  it("follows stages as their extensions register them", () => {
    const rig = mount({ steps: 1, at: 0 });
    act(() => rig.develop.setState({ paramBag: WORKED_OUT }));
    expect(reset().disabled).toBe(false);
    act(() => rig.registry.setState({ processingStages: LENS }));
    expect(reset().disabled).toBe(true);
  });

  it("disables Undo at the first step and Redo at the last", () => {
    mount({ steps: 1, at: 0 });
    expect(undo().disabled).toBe(true);
    expect(redo().disabled).toBe(true);
    cleanup();
    mount({ steps: 3, at: 0 });
    expect(undo().disabled).toBe(true);
    expect(redo().disabled).toBe(false);
    cleanup();
    mount({ steps: 3, at: 2 });
    expect(undo().disabled).toBe(false);
    expect(redo().disabled).toBe(true);
  });

  it("enables both between the first and last step", () => {
    mount({ steps: 3, at: 1 });
    expect(undo().disabled).toBe(false);
    expect(redo().disabled).toBe(false);
  });

  it("undoes through the store until the first step", () => {
    const rig = mount({ steps: 3, at: 2 });
    fireEvent.click(undo());
    expect(rig.calls).toEqual(["undo"]);
    expect(rig.develop.getState().historyIndex).toBe(1);
    expect(redo().disabled).toBe(false);
    fireEvent.click(undo());
    expect(rig.develop.getState().historyIndex).toBe(0);
    expect(undo().disabled).toBe(true);
    fireEvent.click(undo());
    expect(rig.calls).toEqual(["undo", "undo"]);
  });

  it("redoes through the store until the last step", () => {
    const rig = mount({ steps: 3, at: 0 });
    fireEvent.click(redo());
    fireEvent.click(redo());
    expect(rig.calls).toEqual(["redo", "redo"]);
    expect(rig.develop.getState().historyIndex).toBe(2);
    expect(redo().disabled).toBe(true);
    expect(undo().disabled).toBe(false);
  });

  it("resets through the store as a new step, which drops the redo steps", async () => {
    const rig = mount({ steps: 3, at: 1 });
    await act(async () => {
      fireEvent.click(reset());
    });
    expect(rig.calls).toEqual(["reset"]);
    expect(rig.develop.getState().history.map((s) => s.label)).toEqual(["Step 0", "Step 1", "Reset"]);
    expect(undo().disabled).toBe(false);
    expect(redo().disabled).toBe(true);
  });

  it("follows history changes made outside the panel", () => {
    const rig = mount({ steps: 3, at: 2 });
    act(() => rig.develop.setState({ historyIndex: 0 }));
    expect(undo().disabled).toBe(true);
    expect(redo().disabled).toBe(false);
    act(() => rig.develop.setState({ history: [], historyIndex: -1 }));
    expect(redo().disabled).toBe(true);
  });
});

describe("local undo and redo", () => {
  const BASIC: LocalHistoryView = {
    source: "basic",
    name: "Basic",
    steps: [
      { index: 1, label: "Exposure", timestamp: 1 },
      { index: 3, label: "Contrast", timestamp: 3 },
    ],
    cursor: 1,
  };
  const localUndo = () => screen.getByRole<HTMLButtonElement>("button", { name: /^↩.Local undo$/ });
  const localRedo = () => screen.getByRole<HTMLButtonElement>("button", { name: /^↪.Local redo$/ });

  it("sits in a row of its own below the global buttons, as kit buttons", () => {
    mount({ steps: 4, local: BASIC });
    const row = localUndo().parentElement;
    expect(row?.hasAttribute("data-kit-row")).toBe(true);
    expect(row).not.toBe(undo().parentElement);
    const buttons = [...(row?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    expect(buttons.map((b) => b.textContent)).toEqual([`↩${NBSP}Local undo`, `↪${NBSP}Local redo`]);
    expect(buttons.every((b) => b.dataset.kitVariant === "secondary" && b.dataset.kitSize === "sm")).toBe(true);
  });

  it("is disabled before any extension has changed the photo", () => {
    mount({ steps: 2 });
    expect(localUndo().disabled).toBe(true);
    expect(localRedo().disabled).toBe(true);
    expect(localUndo().title).toBe("Undo the last change of the extension edited last, keeping every other tool's edits");
    expect(localRedo().title).toBe("Redo the last change Local undo took back, keeping every other tool's edits");
  });

  it("undoes while the extension has a step to take back, and redoes while it has one to bring forward", () => {
    const rig = mount({ steps: 4, local: BASIC });
    expect(localUndo().disabled).toBe(false);
    expect(localRedo().disabled).toBe(true);
    act(() => rig.local.setState({ local: { ...BASIC, cursor: -1 } }));
    expect(localUndo().disabled).toBe(true);
    expect(localRedo().disabled).toBe(false);
  });

  it("names the extension and the step in the tooltip", () => {
    const rig = mount({ steps: 4, local: { ...BASIC, cursor: 0 } });
    expect(localUndo().title).toBe("Undo Exposure in Basic only");
    expect(localRedo().title).toBe("Redo Contrast in Basic only");
    act(() => rig.local.setState({ local: BASIC }));
    expect(localRedo().title).toBe("Nothing to redo in Basic");
    act(() => rig.local.setState({ local: { ...BASIC, cursor: -1 } }));
    expect(localUndo().title).toBe("Nothing to undo in Basic");
  });

  it("calls core's local undo and redo for the chosen extension", () => {
    const rig = mount({ steps: 4, local: { ...BASIC, cursor: 0 } });
    fireEvent.click(localUndo());
    fireEvent.click(localRedo());
    expect(rig.calls).toEqual(["localUndo basic", "localRedo basic"]);
  });
});

// Narrow docks. jsdom lays nothing out, so each label's one-line width comes
// from a table (core's 10 px button text, and 12 px under Larger text), the
// rows are as wide as the dock's content, and a stand-in ResizeObserver
// reports when either changes.
describe("narrow docks", () => {
  const NORMAL: Record<string, number> = {
    [`↩${NBSP}Undo`]: 37,
    [`↪${NBSP}Redo`]: 37,
    Reset: 25,
    [`↩${NBSP}Local undo`]: 63.7,
    [`↪${NBSP}Local redo`]: 61.3,
  };
  const LARGER = Object.fromEntries(Object.entries(NORMAL).map(([label, w]) => [label, w * 1.2]));
  const BASIC: LocalHistoryView = { source: "basic", name: "Basic", steps: [{ index: 1, label: "Exposure", timestamp: 1 }], cursor: 0 };

  let text = NORMAL;
  let content = 256;
  const observers: { notify: () => void; targets: Element[] }[] = [];

  class StandInResizeObserver {
    readonly targets: Element[] = [];
    constructor(private readonly callback: ResizeObserverCallback) {
      observers.push({ notify: () => this.callback([], this), targets: this.targets });
    }
    observe(target: Element) {
      this.targets.push(target);
    }
    unobserve() {}
    disconnect() {
      this.targets.length = 0;
    }
  }

  beforeEach(() => {
    text = NORMAL;
    content = 256;
    observers.length = 0;
    vi.stubGlobal("ResizeObserver", StandInResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute("data-kit-row")) return DOMRect.fromRect({ width: content });
      if (this.tagName === "SPAN") return DOMRect.fromRect({ width: text[this.textContent ?? ""] ?? 0 });
      return DOMRect.fromRect();
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const rows = () => [...document.querySelectorAll<HTMLElement>("[data-kit-row]")];
  const buttons = () => rows().flatMap((r) => [...r.querySelectorAll<HTMLButtonElement>("button")]);
  const directions = () => rows().map((r) => r.style.flexDirection || "row");
  const resize = (next: { content?: number; text?: Record<string, number> }) =>
    act(() => {
      content = next.content ?? content;
      text = next.text ?? text;
      for (const o of observers) o.notify();
    });

  it("never breaks a label inside its button, and keeps each arrow with its word", () => {
    mount({ steps: 2, local: BASIC });
    expect(buttons().every((b) => b.style.whiteSpace === "nowrap")).toBe(true);
    const labels = buttons().map((b) => b.textContent ?? "");
    expect(labels.filter((l) => /^[↩↪]/.test(l)).every((l) => l[1] === NBSP)).toBe(true);
  });

  it("keeps both rows side by side, one height, at the narrowest dock with normal text", () => {
    content = 165;
    mount({ steps: 2, local: BASIC });
    expect(directions()).toEqual(["row", "row"]);
    expect(rows().map((r) => [r.style.alignItems, r.style.flexWrap])).toEqual([
      ["stretch", ""],
      ["stretch", ""],
    ]);
    expect(buttons().map((b) => b.style.flex)).toEqual(Array(5).fill("1 1 0%"));
  });

  // A flex item never shrinks below its one-line width by default, so at the
  // narrowest docks Undo and Redo outgrew Reset (#328: 53, 53 and 47 px).
  it("gives side-by-side buttons equal shares, a wider label taking from its padding", () => {
    content = 165;
    mount({ steps: 2, local: BASIC });
    expect(buttons().map((b) => parseFloat(b.style.minWidth))).toEqual(Array(5).fill(0));
  });

  it("stacks when one label wouldn't fit inside its equal share, though the row's labels fit in total", () => {
    content = 165;
    text = { ...NORMAL, [`↩${NBSP}Undo`]: 80, [`↪${NBSP}Redo`]: 10, Reset: 10 };
    mount({ steps: 2, local: BASIC });
    expect(directions()).toEqual(["column", "column"]);
  });

  // German's label widths at the default dock: the three don't fit side by side
  // (270 of 256 px with padding) but Undo and Redo do, and so does the Local row.
  it("puts Reset on its own full-width line below Undo and Redo when only the three don't fit", () => {
    text = {
      [`↩${NBSP}Undo`]: 71,
      [`↪${NBSP}Redo`]: 75,
      Reset: 64,
      [`↩${NBSP}Local undo`]: 96,
      [`↪${NBSP}Local redo`]: 102,
    };
    mount({ steps: 2, local: BASIC });
    expect(directions()).toEqual(["row", "row"]);
    expect(rows()[0].style.flexWrap).toBe("wrap");
    const [undo, redo, reset, ...local] = buttons();
    expect([undo, redo, ...local].map((b) => b.style.flex)).toEqual(Array(4).fill("1 1 0%"));
    expect([reset.style.flexBasis, reset.style.whiteSpace]).toEqual(["100%", "nowrap"]);
  });

  it("stacks every button full width when a row's one-line labels don't fit side by side", () => {
    content = 165;
    text = LARGER;
    mount({ steps: 2, local: BASIC });
    expect(directions()).toEqual(["column", "column"]);
    expect(rows().every((r) => r.style.alignItems === "stretch")).toBe(true);
    expect(buttons().every((b) => b.style.flex === "")).toBe(true);
  });

  it("stacks both rows when only the Local row is too wide, so the panel keeps one layout", () => {
    content = 185;
    text = LARGER;
    mount({ steps: 2, local: BASIC });
    expect(directions()).toEqual(["column", "column"]);
  });

  it("follows the dock's width and Larger text as they change", () => {
    mount({ steps: 2, local: BASIC });
    expect(directions()).toEqual(["row", "row"]);
    resize({ content: 165, text: LARGER });
    expect(directions()).toEqual(["column", "column"]);
    resize({ content: 256 });
    expect(directions()).toEqual(["row", "row"]);
    resize({ content: 165, text: NORMAL });
    expect(directions()).toEqual(["row", "row"]);
  });

  it("watches every label and both rows, and keeps its layout while the dock is hidden", () => {
    mount({ steps: 2, local: BASIC });
    const watched = observers.flatMap((o) => o.targets);
    expect(watched).toEqual(expect.arrayContaining([...rows(), ...document.querySelectorAll("button span")]));
    resize({ content: 0, text: LARGER });
    expect(directions()).toEqual(["row", "row"]);
  });
});
