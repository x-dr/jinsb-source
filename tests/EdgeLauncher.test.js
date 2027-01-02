// node tests/EdgeLauncher.test.js: pull, hold, tap and move the handle, letters, dock and recent apps, locked and hidden apps.
const assert = require("assert"), { obj, view, load } = require("./fake");
function make(prefs, saved = {}) {
  const t = { opened: [], hidden: ["app.hid"], list: ["Maps", "Mail", "Ärzte", "Apple", "Hid", "Zoom", "2048", "Internal", ...Array.from({ length: 40 }, (_, i) => "Same " + i)], images: 0 };
  t.saved = saved; t.depth = 0; t.effects = 0; t.sent = 0; const id = n => "app." + n.toLowerCase().replace(/ /g, ""), icon = n => obj("icon", { applicationBundleID: () => id(n) }), V = (kind = "UIView", known = {}) => view(kind, { "addGestureRecognizer:": () => {}, "insertSubview:atIndex:": function () {}, "initWithWindowScene:role:debugName:": () => t.window, "initWithEffect:": () => t.card, contentView: () => t.content, ...known });
  t.window = V(); t.card = V(); t.content = V(); t.labels = [];
  const dock = obj("dock", { dockListView: () => obj("l", { model: () => obj("m", { icons: () => [icon("Zoom"), obj("folder")] }) }) });
  const layouts = ["Mail", "Hid"].map(n => obj("layout", { allItems: () => [obj("item", { bundleIdentifier: () => id(n) })] }));
  const keys = { bundleIdentifier: () => t.list.map(id), displayName: () => t.list, hasHiddenTag: () => t.list.map(n => n === "Internal" ? 1 : 0), "@count": () => t.list.length };
  const press = { alloc: () => { const g = obj("press", { "initWithTarget:action:": () => g }); return g; } };
  t.w = load("com.johndie.edgelauncher", { prefs, classes: { SBFTouchPassThroughWindow: { alloc: () => t.window }, UIVisualEffectView: { alloc: () => t.effects++ ? V() : t.card }, UIView: { alloc: () => V(), "beginAnimations:context:": () => { t.depth++; }, commitAnimations: () => { t.depth--; }, "setAnimationDuration:": () => {}, "setAnimationCurve:": () => {}, "setAnimationBeginsFromCurrentState:": () => {} }, UIImageView: { alloc: () => { const v = V("UIImageView", { "initWithImage:": () => v }); return v; } }, UIImpactFeedbackGenerator: { alloc: () => { const v = obj("haptic", { "initWithStyle:": () => v, impactOccurred: () => {} }); return v; } }, NSUserDefaults: { alloc: () => { const v = obj("defaults", { "initWithSuiteName:": () => v, "objectForKey:": k => t.saved[k] ?? null, "setObject:forKey:": (x, k) => { t.saved[k] = x; } }); return v; } }, UILabel: { alloc: () => { const l = V(); t.labels.push(l); return l; } },
    UIFont: { "systemFontOfSize:weight:": () => "font" }, UIBlurEffect: { "effectWithStyle:": () => "blur" }, UILongPressGestureRecognizer: press, UIPanGestureRecognizer: press, UITapGestureRecognizer: press, SBFloatingDockController: { alloc: () => obj("target") }, SBLockScreenManager: { sharedInstance: () => obj("lsm", { isUILocked: () => false }) },
    UIColor: Object.fromEntries(["labelColor", "clearColor", "whiteColor", "systemGrayColor", "systemBlueColor", "tertiarySystemFillColor"].map(c => [c, () => c]).concat([["blackColor", () => obj("black", { "colorWithAlphaComponent:": () => "shade" })]])),
    UIImage: { "systemImageNamed:": n => n, "_applicationIconImageForBundleIdentifier:format:scale:": i => { t.images++; return i; } }, APApplication: { hiddenAppBundleIdentifiers: () => t.hidden },
    SBApplicationController: { sharedInstance: () => obj("ac", { "valueForKeyPath:": p => keys[p.replace("allInstalledApplications.", "")]() }) }, SBMainSwitcherControllerCoordinator: { sharedInstance: () => obj("sw", { recentAppLayouts: () => layouts }) },
    SBIconController: { sharedInstance: () => obj("ic", { iconManager: () => obj("im", { rootFolderController: () => obj("rfc", { rootFolderView: () => obj("rfv", { dockView: () => dock }) }) }) }) },
    UIApplication: { sharedApplication: () => obj("app", { activeInterfaceOrientation: () => 1, "launchApplicationWithIdentifier:suspended:": i => t.opened.push(i), windowSceneManager: () => obj("m", { embeddedDisplayWindowScene: () => obj("s", { screen: () => obj("screen", { bounds: () => [0, 0, 390, 844] }) }) }) }) } } });
  const count = o => { const known = o.known; for (const k of Object.keys(known)) { const f = known[k]; known[k] = (...a) => { t.sent++; return f(...a); }; } return o; };
  t.w.run();
  t.touch = (name, state, x, y, more = {}) => { t.sent = 0; t.w.hooks["SBFloatingDockController handlePresentFloatingDockHoverGesture:"](null, () => { t.orig = true; }, count(obj("g", { name: () => "edgelauncher." + name, state: () => { if (t.broken) throw new Error("broken"); return state; }, "locationInView:": () => [x, y], "translationInView:": () => more.moved || [0, 0], "velocityInView:": () => more.speed || [0, 0] }))); };
  t.page = () => { const p = t.content.state.subviews.filter(v => !v.state.hidden && v.state.subviews.length); assert.ok(p.length <= 1, "one page"); return t.open() && p.length ? p[0].state.subviews.filter(v => String(v.state.image || "").startsWith("app.")).map(v => v.state.image) : null; };
  t.shade = () => t.window.state.subviews[0]; t.panel = () => t.window.state.subviews[1]; t.handle = () => t.window.state.subviews[2];
  t.open = () => t.panel().state.transform[4] === 0;
  t.letters = () => t.labels.filter(l => l.state.frame[2] === 34 && l.state.superview).map(l => [l.state.text, l.state.frame[1] + l.state.frame[3] / 2]);
  t.y = c => t.letters().find(l => l[0] === c)[1];
  t.idle = () => t.w.run();
  return t;
}
const errors = t => t.w.logs.filter(l => !/ready/.test(l));
for (const side of ["Left", "Right"]) {
  const L = side === "Left", t = make({ side }), X = L ? 5 : 385, w = t.w, to = n => L ? n : -n;
  assert.deepEqual(errors(t), []); assert.equal(t.open(), false); assert.equal(t.shade().state.alpha, 0);
  const f = t.handle().state.frame; assert.deepEqual([f[0], f[2]], L ? [-30, 74] : [390 - 44, 74], "44 points to hold");
  assert.equal(t.images, 34, "all icons are made before the first touch");
  // Pull: the handle follows, then the launcher comes in and the same finger chooses.
  const images = t.images; t.touch("pan", 1, X, 420, { speed: [to(300), 20] }); t.touch("pan", 2, X, 420, { moved: [to(12), 0] });
  assert.equal(t.handle().state.transform[4], to(12)); assert.equal(t.open(), false); assert.ok(t.shade().state.alpha > 0);
  t.touch("pan", 2, L ? 50 : 340, 420, { moved: [to(30), 0] }); assert.equal(t.open(), true); assert.equal(t.shade().state.alpha, 1); assert.ok(Math.abs(t.handle().state.transform[4]) === 74, "the handle makes room");
  assert.equal(t.letters().map(l => l[0]).join(""), "★↺#AMSZ", "accents under their letter, no internal apps");
  t.touch("pan", 2, X, t.y("★")); assert.deepEqual(t.page(), ["app.zoom"]); t.touch("pan", 2, X, t.y("↺")); assert.deepEqual(t.page(), ["app.mail"], "without the hidden app");
  t.touch("pan", 2, X, t.y("S")); assert.equal(t.page().length, 28); t.touch("pan", 2, X, t.y("A")); assert.deepEqual(t.page(), ["app.apple", "app.ärzte"]); assert.equal(t.images, images, "nothing is made during a touch");
  t.touch("pan", 2, X, t.y("A") + 1); assert.ok(t.sent <= 2, "a movement on the same letter costs 2 messages, not " + t.sent);
  const [cx, cy] = t.card.state.frame, cell = (t.card.state.frame[2] - 16) / 4, at = i => [cx + 8 + cell * (i + 0.5), cy + 40 + 40];
  assert.ok(cx >= 0 && cx + t.card.state.frame[2] <= 390 && cy >= 60, "on the screen");
  const now = Date.now; Date.now = () => now() + 1000;
  t.touch("pan", 2, ...at(1)); t.touch("pan", 3, ...at(1)); assert.deepEqual(t.opened, ["app.ärzte"]); assert.equal(t.open(), false); assert.equal(t.handle().state.transform[4], 0); Date.now = now;
  // A quick pull that ends far in opens it and starts no app.
  t.touch("pan", 1, X, 420, { speed: [to(2000), 0] }); t.touch("pan", 2, L ? 150 : 240, 420, { moved: [to(140), 0] }); t.touch("pan", 3, L ? 150 : 240, 420, { moved: [to(140), 0] }); assert.equal(t.opened.length, 1); assert.equal(t.open(), true);
  const at0 = t.y("A"); t.touch("shade", 1, X, at0); t.touch("shade", 3, X, at0); assert.ok(t.page(), "stays open"); t.touch("shade", 1, ...at(0)); t.touch("shade", 3, ...at(0)); assert.deepEqual(t.opened, ["app.ärzte", "app.apple"]); assert.equal(t.open(), false);
  // Let go too early, or cancelled: everything goes back.
  t.touch("pan", 1, X, 420, { speed: [to(300), 0] }); t.touch("pan", 2, X, 420, { moved: [to(15), 0] }); t.touch("pan", 3, X, 420, { moved: [to(15), 0] }); assert.equal(t.open(), false); assert.equal(t.handle().state.transform[4], 0); assert.equal(t.shade().state.alpha, 0);
  t.touch("hold", 1, X, 420); assert.equal(t.open(), true); t.touch("hold", 4, X, 420); assert.equal(t.open(), false, "cancelled");
  // Hold, tap, a touch beside the card.
  t.touch("hold", 1, X, 420); t.touch("hold", 2, X, at0); t.touch("hold", 3, X, at0); assert.ok(t.page()); t.touch("shade", 1, 200, 5); t.touch("shade", 3, 200, 5); assert.equal(t.open(), false);
  t.touch("tap", 3, X, 420); assert.deepEqual(t.page(), ["app.zoom"], "a tap starts with the dock"); t.touch("shade", 1, 200, 840); t.touch("shade", 3, 200, 840); assert.equal(t.open(), false); assert.equal(t.opened.length, 2);
  // Up and down moves the handle and keeps the place; outwards pushes it to the edge.
  const y0 = t.handle().state.frame[1]; t.touch("pan", 1, X, 420, { speed: [10, 500] }); t.touch("pan", 2, X, 520, { moved: [0, 100] }); assert.ok(t.sent <= 3, "sent " + t.sent); t.touch("pan", 3, X, 520, { moved: [0, 100] }); assert.equal(t.handle().state.frame[1], y0 + 100); assert.equal(t.saved.handleY, y0 + 100); assert.equal(t.open(), false);
  t.touch("pan", 1, X, 420, { speed: [to(-300), 0] }); t.touch("pan", 2, X, 420, { moved: [to(-20), 0] }); t.touch("pan", 3, X, 420, { moved: [to(-20), 0] }); assert.equal(t.handle().state.frame[0], L ? -62 : 390 - 44 + 32); t.touch("tap", 3, X, 420); assert.equal(t.handle().state.frame[0], f[0]); t.touch("tap", 3, X, 420); assert.equal(t.open(), false);
  for (const event of ["SBFluidSwitcherViewController layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:", "SBControlCenterController _willPresent", "SBCoverSheetPresentationManager _prepareForPresentationTransitionForUserGesture:"]) {
    let ios = 0; const go = () => w.hooks[event](null, () => { ios++; }); go(); assert.equal(t.open(), false);
    t.touch("tap", 3, X, 420); go(); assert.equal(t.open(), false, event); assert.equal(t.handle().state.transform[4], 0);
    t.touch("pan", 1, X, 420, { speed: [to(300), 0] }); t.touch("pan", 2, X, 420, { moved: [to(40), 0] }); assert.equal(t.open(), true); go(); t.touch("pan", 2, X, 430, { moved: [to(60), 0] }); assert.equal(t.open(), false, "the same finger does not open it again"); t.touch("pan", 3, X, 430, { moved: [to(60), 0] }); assert.equal(ios, 3);
    t.touch("hold", 1, X, 420); go(); t.touch("hold", 2, X, 430); t.touch("hold", 3, X, 430); assert.equal(t.open(), false); t.touch("tap", 3, X, 420); assert.equal(t.open(), true); t.touch("tap", 3, X, 420);
  }
  t.list.push("Alarm"); t.touch("hold", 1, X, 420); t.touch("hold", 2, X, t.y("A")); assert.deepEqual(t.page(), ["app.alarm", "app.apple", "app.ärzte"], "a new app"); t.touch("hold", 3, 200, 5);
  t.hidden.push("app.apple"); t.touch("hold", 1, X, 420); t.touch("hold", 2, X, t.y("A")); assert.deepEqual(t.page(), ["app.alarm", "app.ärzte"], "hidden since"); 
  const lock = v => w.hooks["SBLockStateAggregator _updateLockState"](obj("agg", { lockState: () => v }), () => {});
  lock(1); assert.equal(t.window.state.hidden, true); assert.equal(t.open(), false, "locked while open"); t.touch("hold", 3, X, 420); t.touch("tap", 3, X, 420); assert.equal(t.open(), false, "locked");
  lock(0); assert.equal(t.window.state.hidden, false); const turn = o => w.hooks["SBWallpaperController activeInterfaceOrientationDidChangeToOrientation:willAnimateWithDuration:fromOrientation:"](null, () => {}, o, 0.3, 1);
  turn(3); assert.equal(t.window.state.hidden, true); turn(1); assert.equal(t.window.state.hidden, false);
  w.turn(false); assert.equal(t.window.state.hidden, true); w.turn(true); assert.equal(t.window.state.hidden, false); t.touch("tap", 3, X, 420); assert.equal(t.open(), true); t.touch("tap", 3, X, 420);
  w.set("shrink", true); assert.equal(t.handle().state.frame[0], L ? -62 : 390 - 44 + 32, "idle"); w.set("handle", false); assert.equal(t.handle().state.alpha, 0.02);
  t.broken = true; for (const g of ["tap", "hold", "pan", "shade"]) t.touch(g, 1, X, 420); t.broken = false; assert.ok(!t.orig, "an error never reaches iOS"); assert.equal(t.depth, 0, "animation left open");
}
console.log("EdgeLauncher passed");
