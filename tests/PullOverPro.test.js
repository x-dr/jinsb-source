// node tests/PullOverPro.test.js: runs the built script from source.json against a fake SpringBoard with a fake clock.
const fs = require("fs"), path = require("path"), assert = require("assert");
const sourcePath = process.argv[2] || path.join(__dirname, "..", "source.json");
const pkg = JSON.parse(fs.readFileSync(sourcePath, "utf8")).packages.find(p => p.id === "com.johndie.pulloverpro");

function world(prefs = {}, opts = {}) {
  let t = 0, timers = [], hooks = {}, logs = [], prefsChanged, switched, messages = 0;
  const values = { ...Object.fromEntries(pkg.prefs.filter(p => p.key).map(p => [p.key, p.default])), ...prefs };
  const w = { launched: [], updates: [], gestures: {}, locks: 0, homes: 0, full: [], defaults: { ...opts.saved }, locked: !!opts.locked, orientation: 1, running: new Set(opts.running || ["com.apple.MobileSMS"]), depth: 0 };
  // An object keeps what setX: gives it, and answers x with it.
  function obj(kind, own = {}) {
    const props = {}, o = { kind, props, subviews: [] };
    const call = (sel, ...a) => {
      messages++;
      if (w.during && messages === w.during.message) { const f = w.during.f; w.during = null; f(); }       // a hook that fires while a script waits
      const colons = (sel.match(/:/g) || []).length; assert.equal(a.length, colons, sel + " argument count");
      a.forEach(x => { if (x === undefined || Number.isNaN(x)) assert.fail(sel + " got " + x); });
      if (sel in own) return own[sel](...a);
      if (sel === "respondsToSelector:") return a[0] in own || /^set/.test(a[0]) || a[0] === "displayName";
      const set = sel.match(/^set([A-Z])(\w*):$/); if (set) { props[set[1].toLowerCase() + set[2]] = a[0]; return; }
      if (sel === "alloc" || sel === "contentView" || sel === "layer") return props[sel] = props[sel] || (sel === "alloc" ? obj(kind) : obj(sel));
      if (/^init/.test(sel)) { const made = kind === "SBFTouchPassThroughWindow" ? w.window = obj(kind) : obj(kind, own); if (sel === "initWithFrame:") made.__o.made = a[0]; if (sel === "initWithTarget:action:") made.props.action = a[1]; if (sel === "initWithSuiteName:") return obj("defaults", { "setObject:forKey:": (v, k) => { w.defaults[k] = v; }, "objectForKey:": k => w.defaults[k] ?? null, "stringForKey:": k => w.defaults[k] ?? null }); return made; }
      if (/^(addSubview|insertSubview:(above|below)Subview|addSublayer):$/.test(sel)) { const at = a[1] ? o.subviews.indexOf(a[1].__o) + (/above/.test(sel) ? 1 : 0) : o.subviews.length; assert(at >= 0); o.subviews.splice(at, 0, a[0].__o); a[0].__o.parent = o; return; }
      if (sel === "removeFromSuperview") { if (o.parent) o.parent.subviews = o.parent.subviews.filter(x => x !== o); o.parent = null; return; }
      if (sel === "addGestureRecognizer:") { w.gestures[a[0].name()] = o; return; }
      if (sel in props) return props[sel];
      if (/^(startAnimating|stopAnimating|impactOccurred)$/.test(sel)) { props.spinning = sel === "startAnimating"; if (sel === "impactOccurred") w.haptic = true; return; }
      if (/^(colorWith|effectWith|\w+Color$|_applicationIcon|systemImage|imageWith|bezierPath|CG)/.test(sel)) return obj(sel);
      throw new Error("unexpected message " + kind + " " + sel);
    };
    return new Proxy({}, { get: (_, k) => k === "__o" ? o : k === "call" ? call : typeof k === "string" ? (...a) => call(k.replace(/_/g, (m, i) => i ? ":" : m), ...a) : undefined });
  }
  const scene = app => { const s = { fg: opts.foreground || false }; const settings = () => obj("settings", { isForeground: () => s.fg, mutableCopy: () => { const c = obj("mutable"); return c; } });
    const made = obj("scene", { isValid: () => !w.dead, contentState: () => w.drawn === false ? 1 : 2, settings, "updateSettings:withTransitionContext:": m => { assert(!w.dead, "a dead scene"); s.fg = m.__o.props.foreground; w.updates.push([app, s.fg]); }, uiPresentationManager: () => obj("manager", { "createPresenterWithIdentifier:": name => { if (w.names.has(name)) { w.crashed = true; throw new Error("name in use"); } w.names.add(name); return w.presenter = obj("presenter", { activate: () => { w.live = app; }, deactivate: () => { w.live = null; }, invalidate: () => { w.invalidated = true; w.names.delete(name); }, presentationView: () => opts.noView ? null : w.hostView = obj("hostView"), presentationContext: () => obj("context", { mutableCopy: () => obj("context") }) }); } }) }); made.setApp_(app); return made; };
  w.names = new Set();                      // presenters in use: iOS ends SpringBoard if one is made twice
  w.sent = () => messages;
  w.keys = {};                              // the animations that hold the keyboard in place
  const keyLayer = obj("keyLayer", { "addAnimation:forKey:": (a, k) => { const v = a.__o.props; assert.equal(v.fromValue, v.toValue); assert.equal(v.removedOnCompletion, false); assert(v.duration > 1e6); w.keys[k.replace("pullover.transform.", "")] = v.toValue; }, "removeAnimationForKey:": k => { delete w.keys[k.replace("pullover.transform.", "")]; } });
  const keyWindow = obj("kw", { layer: () => keyLayer });
  w.shown = () => hooks["SBInputUISceneController scenePresenter:didPresentScene:"](null, () => {}, obj("presenter", { "hostingWindowForScene:": s => s ? keyWindow : null }), obj("inputScene"));
  const scenes = {}, sceneFor = id => { const app = id.replace(/^sceneID:|-default$/g, ""); return w.running.has(app) && opts.other !== app ? scenes[app] = scenes[app] || scene(app) : null; };
  const app = obj("SpringBoard", { sceneManager: () => obj("sm", { "externalApplicationSceneHandlesForBundleIdentifiers:": ([id]) => obj("set", { allObjects: () => opts.other === id && w.running.has(id) ? [obj("h", { sceneIfExists: () => null }), obj("h", { sceneIfExists: () => scenes[id] = scenes[id] || scene(id) })] : [] }) }), windowSceneManager: () => obj("m", { embeddedDisplayWindowScene: () => obj("ws", { screen: () => obj("screen", { bounds: () => [0, 0, 390, 844] }) }) }), activeInterfaceOrientation: () => w.orientation, "launchApplicationWithIdentifier:suspended:": (id, s) => { (s ? w.launched : w.full).push(id); }, "_simulateHomeButtonPressWithCompletion:": () => { w.homes++; }, keyboardFocusController: () => opts.noFocus ? null : obj("focus", { ...(opts.noInput ? {} : { inputUISceneController: () => obj("input", { hostingWindow: () => w.noKeys ? null : keyWindow }) }), "deferFromSBWindowScene:toTarget:lockReason:": (ws, target, reason) => { assert(target, "SpringBoard ends here"); assert.equal(ws.__o.kind, "ws"); assert.equal(target.app, w.live); assert.equal(reason, "overlay"); w.locks++; return obj("lock", { invalidate: () => { w.locks--; } }); } }) });
  const layoutOf = id => obj("layout", { allItems: () => [obj("item", { bundleIdentifier: () => id })] });
  const classes = {
    UIApplication: { sharedApplication: () => app }, FBSceneManager: { sharedInstance: () => obj("fb", { "sceneWithIdentifier:": id => { if (w.broken) throw new Error("broken"); return sceneFor(id); } }) }, SBLockScreenManager: { sharedInstance: () => obj("ls", { isUILocked: () => w.locked }) },
    SBMainSwitcherControllerCoordinator: { sharedInstance: () => obj("sw", { recentAppLayouts: () => (opts.recent || ["a.a", "b.b", "a.a", "c.c"]).map(layoutOf) }) },
    SBApplicationController: { sharedInstance: () => obj("ac", { "applicationWithBundleIdentifier:": id => obj("app", { displayName: () => "Name " + id }) }) },
    SBKeyboardFocusTarget: { "targetForFBScene:": s => w.starting ? null : ({ app: s.__o.props.app }) }, SBKeyboardFocusLockReason: { transientOverlayOwningKeyboard: () => "overlay" },
    CABasicAnimation: { "animationWithKeyPath:": k => obj("animation") }, UIView: { "beginAnimations:context:": () => { w.depth++; }, commitAnimations: () => { w.depth--; } },
  };
  const env = { cls: n => obj(n, classes[n] || {}), log: (...a) => logs.push(a.join(" ")), device: { model: "t", system: "27", scale: 3 }, pref: k => values[k], hook: (c, s, f) => { hooks[c + " " + s] = f; return true; },
    after: (s, f) => timers.push({ at: t + s, f }), every: () => {}, onPrefs: f => { prefsChanged = f; }, onSwitch: f => { switched = f; }, whenGone: (o, s) => { (w.gone = w.gone || []).push(s); }, views: () => [] };
  new Function(...Object.keys(env), pkg.script)(...Object.values(env));
  const act = (name, state, extra = {}) => { let ios = 0; const before = messages; hooks["SBCaptureHardwareButton _captureButtonGestureRecognizerAction:"](null, () => { ios++; }, obj("g", { name: () => name, state: () => state, "translationInView:": () => extra.moved || [0, 0], "velocityInView:": () => extra.speed || [0, 0], "locationInView:": () => extra.at })); w.cost = messages - before; return ios; };
  Object.defineProperties(w, Object.getOwnPropertyDescriptors({ hooks, logs, act, tap: () => act("tap", 3), hold: () => act("hold", 1),
    wait(s) { const end = t + s; for (;;) { timers.sort((a, b) => a.at - b.at); if (!timers.length || timers[0].at > end + 1e-9) break; const x = timers.shift(); t = Math.max(t, x.at); x.f(); } t = end; assert.equal(w.depth, 0, "animation left open"); },
    front(id) { hooks["SpringBoard frontDisplayDidChange:"](null, () => {}, id ? obj("app", { bundleIdentifier: () => id }) : null); },
    set(k, v) { values[k] = v; prefsChanged(); }, turn: v => switched(v),
    lock(v) { w.locked = v; hooks["SBLockStateAggregator _updateLockState"](obj("l", { lockState: () => v ? 1 : 0 }), () => {}); },
    rotate(o) { w.orientation = o; let n = 0; hooks["SBWallpaperController activeInterfaceOrientationDidChangeToOrientation:willAnimateWithDuration:fromOrientation:"](null, () => { n++; }, o, 0.3, 1); assert.equal(n, 1); },
    home() { hooks["SBFluidSwitcherViewController layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:"](null, () => {}, null, obj("c", { toLayoutState: () => obj("s", { unlockedEnvironmentMode: () => 1 }) })); },
    get hidden() { return w.window.__o.props.hidden; }, get slider() { return w.window.__o.subviews.find(v => v.kind === "SBFTouchPassThroughView"); }, get y() { return w.handle.props.frame[1]; }, get menuTop() { return w.menu.made[1]; }, get x() { return w.slider.props.transform[4]; },
    get handle() { return w.slider.subviews.find(v => v.subviews.some(s => s.kind === "UIVisualEffectView")); }, get content() { return w.slider.subviews.at(-1); }, get menu() { const v = w.slider.subviews[w.slider.subviews.indexOf(w.handle) + 1]; return v !== w.content && v.props.alpha === 1 ? v : undefined; }, get carried() { return w.window.__o.subviews[0].subviews.find(v => v.kind === "UIImageView" && v.made[2] === 80); }, get hint() { return w.window.__o.subviews[0].subviews.find(v => v.kind === "UILabel").props; }, get text() { const m = w.content.subviews.find(v => v.kind === "UILabel"); return m.props.hidden ? null : m.props.text; } }));
  w.wait(1.1);
  return w;
}
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { console.error("FAIL", name, "\n ", e.message); process.exitCode = 1; } };
const SMS = "com.apple.MobileSMS";

test("starts closed and visible, hides itself if jinsb goes away", () => { const w = world(); assert.equal(w.hidden, false); assert.deepEqual(w.gone, ["setHidden:"]); assert.equal(w.live, undefined); assert.deepEqual(w.handle.props.frame.slice(2), [80, 34]); assert(w.logs[0].includes("ready")); });
test("stays hidden on the Lock Screen until unlocked", () => { const w = world({}, { locked: true }); assert.equal(w.hidden, true); w.lock(false); assert.equal(w.hidden, false); });
test("tap opens and hosts the app, tap again closes and sends it back", () => { const w = world(); w.tap(); w.wait(1); assert.equal(w.x, -340); assert.equal(w.live, SMS); assert.deepEqual(w.updates, [[SMS, true]]); assert.equal(w.hostView.__o.props.currentPresentationContext.__o.props.appearanceStyle, 2); w.tap(); w.wait(1); assert.equal(w.x + 0, 0); assert.equal(w.live, null); assert(w.invalidated); assert.deepEqual(w.updates, [[SMS, true], [SMS, false]]); });
test("an app that was in the foreground already is left there", () => { const w = world({}, { foreground: true }); w.tap(); w.wait(1); w.tap(); w.wait(1); assert.deepEqual(w.updates, []); });
test("an app that is not running is started, then hosted", () => { const w = world({}, { running: [] }); w.tap(); w.wait(1); assert.deepEqual(w.launched, [SMS]); assert.equal(w.live, undefined); w.running.add(SMS); w.wait(0.4); assert.equal(w.live, SMS); });
test("an app that never starts says so", () => { const w = world({}, { running: [] }); w.tap(); w.wait(8); assert(/did not start/.test(w.text)); });
test("no view: cleaned up, tried again, never left in the foreground", () => { const w = world({}, { noView: true }); w.tap(); w.wait(8); assert(/did not start/.test(w.text)); assert.deepEqual(w.updates.at(-1), [SMS, false]); });
test("an old scene without a process: started first, never locked to nothing", () => { const w = world(); w.starting = true; w.tap(); w.wait(1); assert.equal(w.live, undefined); assert.deepEqual(w.launched, [SMS]); assert.deepEqual(w.updates, []); w.starting = false; w.wait(0.4); assert.equal(w.live, SMS); assert.equal(w.locks, 1); });
test("an app that names its scene differently", () => { const w = world({}, { other: SMS }); w.tap(); w.wait(1); assert.equal(w.live, SMS); assert.deepEqual(w.launched, []); });
test("an app that ends while pulled over is left alone", () => { const w = world(); w.tap(); w.wait(1); w.dead = true; w.tap(); w.wait(1); assert.equal(w.live, null); assert.equal(w.locks, 0); });
test("opening the pulled-over app for real keeps it in front", () => { const w = world(); w.tap(); w.wait(1); w.front(SMS); w.wait(1); assert.equal(w.live, null); assert.equal(w.locks, 0); assert.deepEqual(w.updates, [[SMS, true]]); });
test("closing while an app starts ends the wait", () => { const w = world({}, { running: [] }); w.tap(); w.wait(0.5); w.tap(); w.running.add(SMS); w.wait(3); assert.equal(w.live, undefined); });
test("the app on screen can't be pulled over", () => { const w = world(); w.front(SMS); w.tap(); w.wait(1); assert(/already open/.test(w.text)); assert.equal(w.live, undefined); });
test("drag: half way opens, less closes, a flick decides by itself, cancelled goes back", () => { for (const [moved, speed, end, x] of [[-200, 0, 3, -340], [-100, 0, 3, 0], [-60, -900, 3, -340], [-200, 0, 4, 0]]) { const w = world(); w.act("pan", 1, { speed: [-500, 10] }); w.act("pan", 2, { moved: [moved, 0] }); assert.equal(Math.round(w.x), moved); w.act("pan", end, { moved: [moved, 0], speed: [speed, 0] }); w.wait(1); assert.equal(w.x + 0, x, String([moved, speed, end])); } });
test("a drag sends few messages for each movement", () => { const w = world(); w.act("pan", 1, { speed: [-500, 10] }); w.act("pan", 2, { moved: [-50, 0] }); assert(w.cost <= 4, "cost " + w.cost); });
const IN = side => ({ scale: 340 / 390, "translation.x": 25 * side });
const seen = w => w.hostView.__o.props.alpha;
test("the app is hidden until it has drawn, then fades in", () => { const w = world(); w.drawn = false; w.tap(); w.wait(0.5); assert.equal(w.live, SMS); assert.equal(seen(w), 0); w.drawn = true; w.wait(0.05); assert.equal(seen(w), 1); });
test("ready at once: still hidden for the first frames", () => { const w = world(); w.tap(); w.wait(0.05); assert.equal(seen(w), 0); w.wait(0.05); assert.equal(seen(w), 1); });
test("an app that never says it is ready is shown anyway", () => { const w = world(); w.drawn = false; w.tap(); w.wait(1.4); assert.equal(seen(w), 0); w.wait(0.3); assert.equal(seen(w), 1); });
test("closed before it was ready: nothing is shown or left over", () => { const w = world(); w.drawn = false; w.tap(); w.wait(0.2); w.tap(); w.wait(3); assert.equal(seen(w), 0); assert.equal(w.live, null); assert.deepEqual(w.updates.at(-1), [SMS, false]); });
const pull = (w, x) => { w.act("pan", 1, { speed: [-500, 10] }); w.act("pan", 2, { moved: [x, 0] }); };
test("the app loads while it is dragged, the keyboard comes when it is let go", () => { const w = world(); pull(w, -60); w.wait(0.2); assert.equal(w.live, SMS); assert.equal(seen(w), 1); assert.equal(w.locks, 0); assert.deepEqual(w.keys, {}); w.act("pan", 3, { moved: [-250, 0] }); assert.equal(w.locks, 1); assert.deepEqual(w.keys, IN(1)); w.wait(1); assert.deepEqual(w.updates, [[SMS, true]]); });
test("a drag that goes back sends the app back", () => { for (const end of [3, 4]) { const w = world(); pull(w, -60); w.wait(0.2); w.act("pan", end, { moved: [-60, 0] }); w.wait(1); assert.equal(w.live, null); assert.equal(w.locks, 0); assert.deepEqual(w.updates, [[SMS, true], [SMS, false]]); } });
test("let go before loading began: a short pull never starts the app", () => { const w = world({}, { running: [] }); pull(w, -60); w.act("pan", 3, { moved: [-60, 0] }); w.wait(2); assert.deepEqual(w.launched, []); assert.equal(w.live, undefined); });
// Something happens at every single message of a load or a close, as it can on a phone.
const EVENTS = {
  "let go, open": w => w.act("pan", 3, { moved: [-250, 0] }), "let go, back": w => w.act("pan", 3, { moved: [-60, 0] }), "cancelled": w => w.act("pan", 4, { moved: [-60, 0] }),
  "tap": w => w.tap(), "tap twice": w => { w.tap(); w.tap(); }, "opened for real": w => w.front(SMS), "locked": w => w.lock(true), "switched off": w => w.turn(false), "setting": w => w.set("leftHanded", true), "home": w => w.home(),
};
const STARTS = { "drag": w => pull(w, -60), "tap": w => w.tap(), "closing": w => { w.tap(); w.wait(1); w.tap(); }, "drag back": w => { pull(w, -60); w.wait(0.2); w.act("pan", 3, { moved: [-60, 0] }); } };
for (const [start, begin] of Object.entries(STARTS)) for (const [event, f] of Object.entries(EVENTS)) test(start + ", then at any moment: " + event, () => {
  const plain = world(); begin(plain); const from = plain.sent(); plain.wait(1.2); const count = plain.sent() - from; assert(count > 5);
  for (let i = 1; i <= count; i++) {
    const w = world(), at = "message " + i + ": "; begin(w); w.during = { message: w.sent() + i, f: () => f(w) }; w.wait(6);
    assert(!w.crashed, at + "SpringBoard ended"); assert(w.names.size <= 1, at + "two views");
    if (event.startsWith("let go") || event === "cancelled") if (start === "drag") assert.equal(Math.abs(w.x), event === "let go, open" ? 340 : 0, at + "place");
    if (start === "drag" && !event.startsWith("let go") && event !== "cancelled") w.act("pan", 4, { moved: [-60, 0] }), w.wait(2);       // the finger comes off in the end
    const isOpen = Math.abs(w.x) > 1, live = w.names.size;
    if (!isOpen) { assert.equal(live, 0, at + "left over"); assert.equal(w.locks, 0, at + "keyboard kept"); assert.deepEqual(w.keys, {}, at + "small keyboard"); if (w.updates.length && event !== "opened for real") assert.equal(w.updates.at(-1)[1], false, at + "left in the foreground"); }
    else if (event !== "opened for real") { assert.equal(live, 1, at + "nothing in it"); assert.equal(seen(w), 1, at + "hidden"); assert.equal(w.locks, 1, at + "locks " + w.locks); }
  }
});
test("moving the handle or pushing it out loads nothing", () => { const w = world(); w.act("pan", 1, { speed: [5, 400] }); w.act("pan", 2, { moved: [-40, -100] }); w.wait(0.2); w.act("pan", 3, { moved: [0, -100] }); w.act("pan", 1, { speed: [400, 0] }); w.act("pan", 2, { moved: [30, 0] }); w.wait(0.2); assert.equal(w.live, undefined); });
test("drag up and down moves the handle and keeps the place", () => { const w = world(); w.act("pan", 1, { speed: [5, 400] }); w.act("pan", 3, { moved: [0, -100] }); assert.equal(Math.round(w.defaults.handleY), Math.round(844 * 0.6 - 100)); assert.equal(w.x + 0, 0); });
test("left-handed mirrors", () => { const w = world({ leftHanded: true }); w.act("pan", 1, { speed: [500, 0] }); w.act("pan", 3, { moved: [250, 0] }); w.wait(1); assert.equal(w.x, 340); });
const at = (w, row, x = 370) => [x, w.menu.props.top + row * 34 + 17];
const openMenu = w => { w.hold(); w.menu.props.top = w.y; };
test("the keyboard goes to the pulled-over app for as long as it is open", () => { const w = world(); w.tap(); w.wait(1); assert.equal(w.locks, 1); assert(w.gone.includes("invalidate")); w.tap(); w.wait(1); assert.equal(w.locks, 0); w.tap(); w.wait(1); w.turn(false); assert.equal(w.locks, 0); });
const shown = w => w.shown();
test("the keyboard lies where the app has it, and is full size again after", () => { const w = world(); assert.deepEqual(w.keys, {}); w.tap(); w.wait(1); assert.deepEqual(w.keys, IN(1)); assert(w.gone.includes("removeAllAnimations")); const [a, , , d, x, y] = w.hostView.__o.props.transform; assert.equal(a, w.keys.scale); assert.equal(a, d);
  const f = w.content.props.frame; assert.equal(f[0] + f[2] / 2, 390 / 2 + w.keys["translation.x"]); assert(Math.abs(f[1] + f[3] / 2 - 844 / 2) < 1e-9); w.tap(); assert.equal(w.locks, 0); assert.deepEqual(w.keys, IN(1)); w.wait(1); assert.deepEqual(w.keys, {}); });
test("the keyboard, left-handed", () => { const w = world({ leftHanded: true }); w.tap(); w.wait(1); assert.deepEqual(w.keys, IN(-1)); });
test("a keyboard window that comes later is fitted, but only for a pulled-over app", () => { const w = world(); shown(w); assert.deepEqual(w.keys, {}); w.noKeys = true; w.tap(); w.wait(1); assert.deepEqual(w.keys, {}); shown(w); assert.deepEqual(w.keys, IN(1)); });
test("opened again while it closes: keyboard back, still in place", () => { const w = world(); w.tap(); w.wait(1); w.tap(); w.wait(0.1); w.tap(); w.wait(2); assert.equal(w.locks, 1); assert.deepEqual(w.keys, IN(1)); });
test("switched off or closed for a real app: the keyboard is full size", () => { let w = world(); w.tap(); w.wait(1); w.turn(false); assert.deepEqual(w.keys, {}); w = world(); w.tap(); w.wait(1); w.front(SMS); w.wait(1); assert.deepEqual(w.keys, {}); });
test("without the keyboard controller the app still opens", () => { const w = world({}, { noInput: true }); w.tap(); w.wait(1); assert.equal(w.live, SMS); assert.equal(w.locks, 1); });
test("an error never reaches iOS's own gesture code", () => { const w = world(); w.broken = true; for (const name of ["tap", "pan", "hold", "backdrop"]) assert.equal(w.act(name, 1), 0); assert.equal(w.act("tap", 3), 0); assert(w.logs.some(l => /broken/.test(l))); });
test("without the focus controller the app still opens", () => { const w = world({}, { noFocus: true }); w.tap(); w.wait(1); assert.equal(w.live, SMS); });
test("QuickSwitch: recent apps once each, slide and let go to pull one over", () => { const w = world({}, { running: ["b.b"] }); openMenu(w); assert.equal(w.menu.subviews.length, 3); assert(w.haptic); w.act("hold", 2, { at: at(w, 1) }); assert.equal(w.menu.subviews[1].props.transform[0], 1.75); w.act("hold", 2, { at: at(w, 1) }); assert(w.cost <= 3, "cost " + w.cost); w.act("hold", 3); w.wait(1); assert.equal(w.defaults.pinned, "b.b"); assert.equal(w.live, "b.b"); assert.equal(w.menu, undefined); });
test("QuickSwitch: letting go without picking does nothing", () => { const w = world(); openMenu(w); w.act("hold", 3); w.wait(1); assert.equal(w.menu, undefined); assert.equal(w.live, undefined); assert.equal(w.window.__o.subviews[0].props.alpha, 0); });
test("QuickSwitch: dropped in the box opens full screen, beside it nothing", () => { for (const [to, full] of [[[195, 422], ["b.b"]], [[60, 100], []]]) { const w = world({ haptics: false }); openMenu(w); w.act("hold", 2, { at: at(w, 1) }); w.act("hold", 2, { at: to }); assert(w.carried); assert.equal(w.hint.text, full.length ? "Open Name b.b" : "Drag QuickSwitch Items\nHere To Open"); w.act("hold", 3); w.wait(1); assert.deepEqual(w.full, full); assert.equal(w.carried, undefined); assert.equal(w.live, undefined); assert(!w.haptic); } });
test("QuickSwitch: carried back over the list picks again", () => { const w = world({}, { running: ["c.c"] }); openMenu(w); w.act("hold", 2, { at: at(w, 1) }); w.act("hold", 2, { at: [200, 300] }); w.act("hold", 2, { at: at(w, 2) }); w.act("hold", 3); w.wait(1); assert.equal(w.live, "c.c"); });
test("QuickSwitch: the app on screen goes on the handle and home", () => { const w = world(); w.front("a.a"); openMenu(w); w.act("hold", 2, { at: at(w, 0) }); w.act("hold", 3); w.wait(1); assert.equal(w.homes, 1); assert.equal(w.defaults.pinned, "a.a"); assert.equal(w.live, undefined); });
test("QuickSwitch: favorites, left-handed, cancelled", () => { const w = world({ style: "Favorites", favorites: " x.x ,y.y,, x.x", leftHanded: true, hideLabels: true }); openMenu(w); assert.equal(w.menu.subviews.length, 2); assert.equal(w.hint.alpha, 0); w.act("hold", 2, { at: at(w, 1, 20) }); assert.equal(w.menu.subviews[1].props.transform[0], 1.75); w.act("hold", 4); w.wait(1); assert.equal(w.menu, undefined); assert.equal(w.live, undefined); });
test("QuickSwitch: near the bottom it grows upwards", () => { const w = world({}, { saved: { handleY: 760 } }); w.hold(); assert.equal(w.menuTop + 3 * 34, w.y + 34); });
test("pushing the handle outwards shrinks it, tapping opens", () => { const w = world(); w.act("pan", 1, { speed: [400, 0] }); w.act("pan", 2, { moved: [20, 0] }); assert.equal(w.handle.props.frame[0], 40); w.act("pan", 3, { moved: [20, 0] }); w.wait(1); assert.equal(w.handle.props.frame[0], 40); w.tap(); w.wait(1); assert.equal(w.handle.props.frame[0], 0); assert.equal(w.live, SMS); });
test("closes for lock, Control Center, Notification Center, home and its own exit", () => { for (const f of [w => w.lock(true), w => w.hooks["SBControlCenterController _willPresent"](null, () => {}), w => w.hooks["SBCoverSheetPresentationManager _prepareForPresentationTransitionForUserGesture:"](null, () => {}, true), w => w.home(), w => w.front(null), w => w.front(SMS)]) { const w = world(); w.front("z.z"); w.tap(); w.wait(1); f(w); w.wait(1); assert.equal(w.x + 0, 0); assert.equal(w.live, null); } });
test("stays open on the way home when told to, and hosts the app again", () => { const w = world({ closeOnHome: false }); w.tap(); w.wait(1); w.home(); w.front(null); w.live = "gone"; w.wait(1); assert.equal(w.x, -340); assert.equal(w.live, SMS); });
test("landscape hides it only with the setting on", () => { let w = world(); w.rotate(3); assert.equal(w.hidden, true); w.rotate(1); assert.equal(w.hidden, false); w = world({ hideInLandscape: false }); w.rotate(3); assert.equal(w.hidden, false); });
test("idle: the handle shrinks, the next tap opens", () => { const w = world({ autoNub: true }); w.wait(6); assert.equal(w.handle.props.frame[0], 40); w.tap(); w.wait(1); assert.equal(w.handle.props.frame[0], 0); assert.equal(w.live, SMS); });
test("switched off: closed, app sent back, hidden; on again: visible", () => { const w = world(); w.tap(); w.wait(1); w.turn(false); assert.equal(w.live, null); assert.equal(w.hidden, true); w.wait(1); w.turn(true); assert.equal(w.hidden, false); });
test("a changed setting closes and lays out again", () => { const w = world(); w.tap(); w.wait(1); w.set("leftHanded", true); assert.equal(w.live, null); assert.equal(w.slider.props.frame[0], -340); });
test("Camera Control's own recognizer goes to iOS", () => { const w = world(); for (const name of ["SBCaptureButton", null]) assert.equal(w.act(name, 1), 1); assert.equal(w.act("tap", 3), 0); });
console.log(n + " passed");
