// What activate() registers: the Edit panel under core's old panel id, title
// and dock spot (so saved layouts keep it) and its dock-header reset. The kit's
// Row and Stack lay it out, so it registers no stylesheet.

import { describe, expect, it } from "vitest";
import { EditActionsPanel } from "../src/EditActionsPanel";
import { PANEL_ID, activate } from "../src/index";
import { fakeApi } from "./support/fake-api";

describe("activate", () => {
  it("registers exactly the Edit panel, as core's core.edit did", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.panels).toHaveLength(1);
    expect(rig.panels[0]).toEqual({
      id: "core.edit",
      title: "Edit",
      component: EditActionsPanel,
      defaultDock: { module: "develop", direction: "right", order: 0, width: 280, height: 108 },
      modules: ["develop"],
      onReset: expect.any(Function),
    });
    expect(PANEL_ID).toBe("core.edit");
  });

  it("resets the whole edit from the dock header", () => {
    const rig = fakeApi({ steps: 3, at: 1 });
    activate(rig.api);
    rig.panels[0].onReset?.();
    expect(rig.calls).toEqual(["reset"]);
    expect(rig.develop.getState().history.map((s) => s.label)).toEqual(["Step 0", "Step 1", "Reset"]);
  });

  it("registers no stylesheet: the kit's Row, Stack and Button give the panel its look", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.stylesheets).toEqual([]);
  });
});
