// node tests/HomeAndLock.test.js: Tap to Lock and No App Library.
const assert = require("assert"), { obj, view, load } = require("./fake");
{ // Tap to Lock
  const t = { locks: 0, editing: false }, root = view("root", { "addGestureRecognizer:": g => { t.tap = g; }, "hitTest:withEvent:": () => t.hit });
  const kinds = k => view(k, { "isKindOfClass:": c => String(c) === k });
  const manager = obj("im", { isEditing: () => t.editing, rootFolderController: () => obj("rfc", { rootFolderView: () => root }) });
  const w = load("com.johndie.taptolock", { classes: { SBIconController: { sharedInstance: () => obj("ic", { iconManager: () => manager }) }, SBMenuBarManager: { alloc: () => obj("target") }, SBIconView: {}, SBDockView: {}, UIControl: {},
    UITapGestureRecognizer: { alloc: () => { const g = obj("tap", { "initWithTarget:action:": () => g }); return g; } }, UIApplication: { sharedApplication: () => obj("app", { _simulateLockButtonPress: () => t.locks++ }) } } });
  w.run(); assert.equal(t.tap.state.numberOfTapsRequired, 2); assert.equal(t.tap.state.cancelsTouchesInView, false);
  const fire = (name = "taptolock") => w.hooks["SBMenuBarManager _handleMenuBarActivationTapGesture:"](null, () => { t.orig = true; }, obj("g", { name: () => name, view: () => root, "locationInView:": () => [1, 1] }));
  t.hit = kinds("UIView"); fire(); assert.equal(t.locks, 1);
  for (const k of ["SBIconView", "SBDockView", "UIControl"]) { const inside = kinds("UIView"); inside.state.superview = kinds(k); t.hit = inside; fire(); assert.equal(t.locks, 1, k); }
  t.hit = kinds("UIView"); t.editing = true; fire(); assert.equal(t.locks, 1, "moving icons"); fire("iOS"); assert.ok(t.orig);
  w.turn(false); assert.equal(t.tap.state.enabled, false); w.turn(true); assert.equal(t.tap.state.enabled, true);
}
{ // No App Library
  const t = { page: 3, moved: [] }, v = view("rfv", { iconListViewCount: () => 2, leadingCustomPageCount: () => 1, currentPageIndex: () => t.page, _updatePageControlNumberOfPages: () => { t.dots = true; }, setNeedsLayout: () => {}, layoutIfNeeded: () => {} });
  const c = obj("rfc", { rootFolderView: () => v, "setCurrentPageIndex:animated:": i => { t.page = i; } });
  const w = load("com.johndie.noapplibrary", { classes: { SBIconController: { sharedInstance: () => obj("ic", { iconManager: () => obj("im", { rootFolderController: () => c }) }) } } }); w.run();
  assert.deepEqual(w.fixed.trailingCustomPageCount, [0, true]); assert.equal(t.page, 2, "leaves the App Library"); assert.ok(t.dots); w.turn(false); assert.equal(w.fixed.trailingCustomPageCount[1], false);
}
console.log("HomeAndLock passed");
