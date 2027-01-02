// node tests/FloatingDock.test.js: columns, widths, recent apps, editing and off.
const assert = require("assert"), { obj, view, load } = require("./fake");
function make(count = 4, prefs, W = 350) {
  const t = { opened: [], library: 0, editing: 0 };
  const icon = i => obj("SBApplicationIcon", { applicationBundleID: () => "dock." + i });
  t.icons = Array.from({ length: count }, (_, i) => icon(i));
  t.model = obj("model", { icons: () => t.icons }, { gridSize: [4, 1] });
  t.config = obj("config", {}, { numberOfPortraitColumns: 4 });
  t.list = view("SBDockIconListView", { model: () => t.model, layout: () => obj("layout", { layoutConfiguration: () => t.config }), layoutIconsNow: () => {},
    // as on the 17e: full frames of 68, the scale apart, some room at both ends
    "iconViewForIcon:": i => { const w = t.list.state.frame[2] - 24, p = w / t.config.state.numberOfPortraitColumns, z = Math.min(1, p * 0.76 / 68);
      return view("iv", { effectiveIconContentScale: () => z }, { frame: [12 + p * (t.icons.indexOf(i) + 0.5) - 34, 10, 68, 68] }); } }, { automaticallyAdjustsLayoutMetricsToFit: false });
  t.back = view("glass");
  const stock = () => { t.list.state.frame = [8, 5, W, 90]; };
  t.dock = view("SBDockView", { dockListViewFrame: () => [8, 5, 350, 90], backgroundView: () => t.back, setNeedsLayout: () => {}, layoutIfNeeded: () => t.active === false ? stock() : t.w.hooks["SBDockView layoutSubviews"](t.dock, stock) });
  t.dock.known["respondsToSelector:"] = () => true;
  t.dock.addSubview_(t.back); t.back.addSubview_(t.list); t.dock.known.dockListView = () => t.list; stock();      // the list is inside the glass
  const layout = id => obj("SBAppLayout", { allItems: () => [obj("item", { bundleIdentifier: () => id })] });
  t.recent = ["app.a", "dock.1", "app.hidden", "app.b", "app.c", "app.d"];
  const manager = obj("SBHIconManager", { rootFolderController: () => obj("root", { rootFolderView: () => obj("rfv", { dockView: () => t.dock }) }), isEditing: () => t.editing });
  const home = obj("hsc", { "presentLibraryFromOverlayControllerAnimated:completion:": () => t.library++ });
  const UIApp = obj("SpringBoard", { "launchApplicationWithIdentifier:suspended:": id => t.opened.push(id), windowSceneManager: () => obj("m", { embeddedDisplayWindowScene: () => obj("s", { homeScreenController: () => home }) }) });
  const gesture = { alloc: () => { const g = obj("tap", { "initWithTarget:action:": () => g }); return g; } };
  const slot = () => view("UIImageView", { "addGestureRecognizer:": () => {} });
  t.w = load("com.johndie.floatingdock", { prefs, classes: { SBIconController: { sharedInstance: () => obj("ic", { iconManager: () => manager }) }, UIApplication: { sharedApplication: () => UIApp },
    UIView: { alloc: () => (t.views = t.views || [], t.views.push(view("UIView", { "_setContinuousCornerRadius:": () => {}, sbh_applyAppLibraryPodGlass: () => { t.glass = 1; } })), t.views[t.views.length - 1]) }, UIImageView: { alloc: slot }, UITapGestureRecognizer: gesture, SBFloatingDockController: { alloc: () => obj("target") },
    SBMainSwitcherControllerCoordinator: { sharedInstance: () => obj("c", { recentAppLayouts: () => t.recent.map(layout) }) }, APApplication: { "applicationWithBundleIdentifier:": id => obj("ap", { isHidden: () => id === "app.hidden" }) },
    SBApplicationController: { sharedInstance: () => obj("ac", { "applicationWithBundleIdentifier:": () => null }) },
    UIImage: { "systemImageNamed:": n => n, "_applicationIconImageForBundleIdentifier:format:scale:": id => id },
    UIColor: Object.fromEntries(["separatorColor", "labelColor", "tertiarySystemFillColor", "clearColor"].map(c => [c, () => c])) } });
  t.w.run();
  t.box = t.views[0]; t.tile = t.views[2]; t.slots = () => t.box.state.subviews.slice(1).filter(s => !s.state.hidden);
  t.shown = () => t.box.state.hidden ? [] : t.slots().map(s => s.state.image);
  t.tap = i => t.w.hooks["SBFloatingDockController _handleDismissFloatingDockHoverGesture:"](null, () => assert.fail("orig"), obj("g", { name: () => "floatingdock." + i }));
  t.edit = v => { t.w.hooks[EDIT](obj("im", { isEditing: () => v }), () => {}, null, [0, 0]); t.w.run(); };
  return t;
}
const EDIT = "SBHIconManager editingDidChangeWithFeedbackBehavior:location:", LIB = null;
let t = make();
assert.deepEqual(t.shown(), ["app.a", "app.b", LIB], "without dock apps and hidden apps");
assert.deepEqual(t.model.state.gridSize, [5, 1]); assert.equal(t.config.state.numberOfPortraitColumns, 4);
assert.equal(t.glass, 1); assert.deepEqual(t.tile.state.subviews.map(v => v.state.image), ["app.c", "app.d", "dock.0", "dock.1"], "the App Library's small icons");
assert.ok(t.tile.state.superview === t.slots()[2], "in the last place");
// one size, one distance, both parts centred together, in every combination
function even(t, n) {
  const [lx, , lw] = t.list.state.frame, [bx] = t.box.state.frame, W = t.full, near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.6, `${m}: ${a} ${b}`);
  const stock = t.icons.map(i => { const v = t.list.iconViewForIcon_(i), f = v.frame(); return [lx + f[0] + f[2] / 2, f[2] * v.effectiveIconContentScale()]; });
  const ours = t.slots().map(s => [bx + s.state.frame[0] + s.state.frame[2] / 2, s.state.frame[2]]), all = [...stock, ...ours], c = all.map(a => a[0]), size = all[0][1];
  assert.equal(ours.length, n);
  all.forEach(a => near(a[1], size, "size"));
  const steps = c.slice(1).map((v, i) => v - c[i]), p = steps[stock.length > 1 ? 0 : steps.length - 1];
  steps.forEach((v, i) => { assert.ok(v > size, "no overlap"); if (i !== stock.length - 1) near(v, p, "distance"); });
  if (stock.length && steps.length > 1) assert.ok(steps[stock.length - 1] > p, "room for the divider");
  near(c[0] - 8, 8 + W - c[c.length - 1], "centred"); assert.ok(c[0] - size / 2 >= 8, "inside the dock");
  if (stock.length) assert.ok(bx >= c[stock.length - 1] + size / 2 - 0.01, "our part does not cover iOS's icons");
}
for (const W of [350, 430]) for (let count = 0; count <= 6; count++) for (let r = 0; r <= 3; r++) for (const library of [true, false]) {
  if (!r && !library) continue;
  const x = make(count, { icons: 6, recents: r, library }, W); x.full = W; even(x, r + (library ? 1 : 0)); }
t.tap(0); assert.deepEqual(t.opened, ["app.a"]); t.tap(2); assert.equal(t.library, 1);
// another dock, of an animation, is left alone
const other = view("SBDockView"); t.list.state.frame = [0, 0, 1, 1]; t.w.hooks["SBDockView layoutSubviews"](other, () => {}); assert.deepEqual(t.list.state.frame, [0, 0, 1, 1]);
// moving icons: every place, nothing beside them
t.edit(true); assert.deepEqual(t.shown(), []); assert.equal(t.config.state.numberOfPortraitColumns, 5); assert.equal(t.list.state.frame[2], 350); t.tap(0); assert.equal(t.opened.length, 1);
t.icons.push(obj("SBApplicationIcon", { applicationBundleID: () => "app.a" }));
t.edit(false); assert.deepEqual(t.shown(), ["app.b", "app.c", LIB]); assert.equal(t.config.state.numberOfPortraitColumns, 5);
// a new recent app
t.recent = ["app.new", ...t.recent]; t.w.hooks["SpringBoard frontDisplayDidChange:"](null, () => {}, null); t.w.run(); assert.equal(t.shown()[0], "app.new");
// settings
t.w.set("recents", 0); assert.deepEqual(t.shown(), [LIB]); t.w.set("library", false); assert.deepEqual(t.shown(), []); assert.equal(t.list.state.frame[2], 350);
assert.equal(t.box.state.superview, t.back, "beside the icons");
t.w.set("icons", 4); assert.deepEqual(t.model.state.gridSize, [5, 1], "never fewer than the icons");
// off
t.active = false; t.w.turn(false); assert.deepEqual(t.shown(), []); assert.equal(t.list.state.frame[2], 350); assert.equal(t.list.state.automaticallyAdjustsLayoutMetricsToFit, false); assert.deepEqual(t.model.state.gridSize, [5, 1]);
t = make(0); assert.equal(t.shown().length, 3, "an empty dock");
console.log("FloatingDock passed");
