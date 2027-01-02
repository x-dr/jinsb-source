// node tests/NoDockBackground.test.js: the glass goes, stays away in dark mode, and comes back when off.
const assert = require("assert"), { obj, view, load } = require("./fake");
let w;
function make() {
  const t = { glass: true };
  t.back = view("glass", { sbh_hasGlass: () => t.glass, sbh_removeGlass: () => { t.glass = false; } });
  const run = sel => w.hooks["SBDockView " + sel](t.dock, () => { t.glass = true; });
  t.dock = view("SBDockView", { backgroundView: () => t.back, _applyGlass: () => run("_applyGlass"), _updateBackgroundUserInterfaceStyle: () => run("_updateBackgroundUserInterfaceStyle") });
  return t;
}
const main = make(), other = make();
const manager = obj("m", { rootFolderController: () => obj("c", { rootFolderView: () => obj("v", { dockView: () => main.dock }) }) });
w = load("com.johndie.nodockbackground", { classes: { SBIconController: { sharedInstance: () => obj("ic", { iconManager: () => manager }) } } });
w.run(); assert.equal(main.glass, false); assert.equal(main.back.state.hidden, false, "the icons are in this view"); assert.equal(w.gone[0][1], "_applyGlass");
main.dock._updateBackgroundUserInterfaceStyle(); assert.equal(main.glass, false, "dark mode");
other.dock._applyGlass(); assert.equal(other.glass, false, "a dock for an animation");
w.turn(false); assert.equal(main.glass, true); main.dock._updateBackgroundUserInterfaceStyle(); assert.equal(main.glass, true, "off");
w.turn(true); assert.equal(main.glass, false); assert.equal(w.logs.length, 1, w.logs.join());
console.log("NoDockBackground passed");
