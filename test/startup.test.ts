import { assert } from "chai";
import { config } from "../package.json";

// Runs inside Zotero (`npm test`, and in CI on Linux).
describe("Guideline Tracker in Zotero", function () {
  it("finishes startup and exposes its lifecycle", function () {
    const plugin = (Zotero as unknown as Record<string, any>)[
      config.addonInstance
    ];
    assert.isTrue(plugin?.ready);
    assert.isFunction(plugin?.lifecycle?.shutdown);
  });
});
