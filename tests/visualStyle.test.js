import test from "node:test";
import assert from "node:assert/strict";
import { applyVisualStyle, getVisualStyle, saveVisualStyle, VISUAL_STYLE_KEY, VISUAL_STYLE_EVENT } from "../src/utils/visualStyle.js";

test("Glass is the default, including unavailable or invalid storage", () => {
  assert.equal(getVisualStyle({ getItem: () => null }), "glass");
  assert.equal(getVisualStyle({ getItem: () => "invalid" }), "glass");
  assert.equal(getVisualStyle({ getItem() { throw new Error("blocked"); } }), "glass");
});

test("Classic persists independently of the selected theme and broadcasts changes", () => {
  const storage = new Map([["studia-cards-theme", "matrix"]]);
  const root = { dataset: { theme: "matrix" } };
  const events = [];
  const env = { document: { documentElement: root }, localStorage: { setItem: (k,v) => storage.set(k,v) }, dispatchEvent: e => events.push(e.type) };
  saveVisualStyle("classic", env);
  assert.equal(root.dataset.style, "classic");
  assert.equal(getVisualStyle({getItem:k=>storage.get(k)}), "classic");
  assert.equal(storage.get("studia-cards-theme"), "matrix");
  assert.deepEqual(events, [VISUAL_STYLE_EVENT]);
  saveVisualStyle("glass", env);
  assert.equal(storage.get(VISUAL_STYLE_KEY), "glass");
  applyVisualStyle("unknown", root);
  assert.equal(root.dataset.style, "glass");
});

test("switching the style still works when browser storage is blocked", () => {
  const root = { dataset: {} };
  saveVisualStyle("classic", {document:{documentElement:root},get localStorage(){throw Error("blocked");},dispatchEvent(){}});
  assert.equal(root.dataset.style, "classic");
});
