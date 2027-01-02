// Edge Launcher for jinsb, iOS 27: pull or hold the handle at the edge, slide to an app, let go to open it.
// The idea is from InstaLauncher by Jonathan Winger-Lang. This is written from scratch.
//
// It shows the dock's apps, the recent ones and the first letters of all apps. Every message takes time on SpringBoard's
// main thread, so icons and names are made a few at a time while nothing is touched, and a drag only moves what is there.
const VERSION = "1.1.1";
const TARGET = "SBFloatingDockController", ACTION = "handlePresentFloatingDockHoverGesture:", NAME = "edgelauncher.";
const HANDLE = [74, 34], OFF = 30;                            // the last 30 points of the handle are off the edge
const PULL = 24, NUB = 32, IDLE = 5;                          // pulled this far it opens; idle, this much more is off the edge
const LETTERS = 34, ICON = 52, COLUMNS = 4, ROW = 80, MOST = 28, STAR = "★", RECENT = "↺";
const BEGAN = 1, ENDED = 3;
const make = name => cls(name).alloc();
const color = name => cls("UIColor").call(name);
const app = () => cls("UIApplication").sharedApplication();
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const clamp = (v, low, high) => Math.min(Math.max(v, low), high);
const right = () => pref("side") === "Right";
let on = true, locked = false, landscape = false, ui = null, kit = null, state = null, W = 0, H = 0;
let apps = null, count = -1, dock = [], recent = [];          // apps: [{ id, name, letter }] by name
let open = null;                                              // { sections, step, top, index, at, stays, page, x, y }
let drag = null;                                              // { name, sideways, y, reach, at }: the finger on the handle
let handleY = 0, nubbed = false, idleId = 0, listsId = 0, warming = false;
const pages = new Map(), pictures = new Map();
let hidden = [];                                              // apps hidden with Face ID stay hidden, their letter too

// The block-based animation methods can't be used from a script.
function animate(seconds, change) {
  const view = cls("UIView");
  view.call("beginAnimations:context:", null, null);
  try {
    view.setAnimationDuration_(seconds);
    view.setAnimationCurve_(2);                               // ease out
    view.setAnimationBeginsFromCurrentState_(true);
    change();
  } finally { view.call("commitAnimations"); }
}
const shift = (view, x) => view.setTransform_([1, 0, 0, 1, x, 0]);
function tick() { if (pref("haptics")) ui.haptic.impactOccurred(); }

// ---- the apps ----
function letterOf(name) {
  const c = name.normalize("NFD").trim().charAt(0).toUpperCase();
  return /\p{L}/u.test(c) ? c : "#";
}
function read() {                                             // all names in one message, not one for each app
  const all = cls("SBApplicationController").sharedInstance(), get = key => all.call("valueForKeyPath:", "allInstalledApplications." + key);
  const ids = get("bundleIdentifier"), names = get("displayName"), off = get("hasHiddenTag");
  if (![ids, names, off].every(Array.isArray) || ids.length !== names.length || ids.length !== off.length) throw new Error("no list of apps");
  apps = ids.map((id, i) => ({ id, name: typeof names[i] === "string" ? names[i] : "", off: off[i] })).filter(a => typeof a.id === "string" && a.name && !a.off);
  apps.forEach(a => { a.letter = letterOf(a.name); });
  apps.sort((a, b) => a.name.localeCompare(b.name));
  count = ids.length;
  forget();
}
function forget() {                                           // the next time everything is made again
  pages.forEach(page => page.view.removeFromSuperview());
  pages.clear();
}
function readHidden() {
  const k = cls("APApplication"), found = k ? k.hiddenAppBundleIdentifiers() : [], ids = Array.isArray(found) ? found : found ? found.allObjects() : [];
  hidden = ids.map(String);
}
function picture(id) {
  if (!pictures.has(id)) pictures.set(id, cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", id, 2, device.scale));
  return pictures.get(id);
}
const named = id => apps.find(a => a.id === id && !hidden.includes(id));
function dockApps() {
  const dock = cls("SBIconController").sharedInstance().iconManager().rootFolderController().rootFolderView().dockView(), icons = dock && dock.dockListView().model().icons();
  return (Array.isArray(icons) ? icons : []).filter(icon => has(icon, "applicationBundleID")).map(icon => named(icon.applicationBundleID())).filter(Boolean);
}
function recentApps() {
  const found = [];
  let layouts = cls("SBMainSwitcherControllerCoordinator").sharedInstance().recentAppLayouts();
  if (!Array.isArray(layouts)) layouts = [];
  for (const layout of layouts) {
    if (found.length >= 8) break;
    const items = layout.allItems(), item = Array.isArray(items) ? items.find(i => has(i, "bundleIdentifier")) : null, a = item && named(item.bundleIdentifier());
    if (a && !found.includes(a)) found.push(a);
  }
  return found;
}

// The dock's and the recent apps are looked up after an app was opened or closed, not when the handle is touched.
function readLists() { dock = dockApps(); recent = recentApps(); }
function listsSoon() {
  const id = ++listsId;
  after(0.8, () => {
    if (id !== listsId || !ui || !on || locked) return;
    if (open || drag) return listsSoon();
    try { readLists(); warm(); } catch (e) { log("Edge Launcher: apps", String(e)); }
  });
}

// ---- what is on the screen ----
function label(font, tint, frame) {
  const l = make("UILabel").initWithFrame_(frame);
  l.setFont_(font);
  l.setTextColor_(tint);
  l.setTextAlignment_(1);
  return l;
}
function gesture(kind, name, view) {
  const g = make(kind).call("initWithTarget:action:", ui.target, ACTION);
  g.setName_(NAME + name);
  view.addGestureRecognizer_(g);
  return g;
}
function build() {
  const scene = app().windowSceneManager().embeddedDisplayWindowScene();
  if (!scene) throw new Error("no window scene");
  const size = scene.screen().bounds(), font = (points, weight) => cls("UIFont").call("systemFontOfSize:weight:", points, weight);
  W = Math.min(size[2], size[3]); H = Math.max(size[2], size[3]);
  kit = { name: font(11, 0), title: font(15, 0.4), text: color("labelColor"), white: color("whiteColor") };
  state = make("NSUserDefaults").initWithSuiteName_("com.johndie.edgelauncher.jinsb");
  handleY = Number(state.objectForKey_("handleY")) || H * 0.45;
  const window = make("SBFTouchPassThroughWindow").call("initWithWindowScene:role:debugName:", scene, null, "Edge Launcher");
  window.setHidden_(true);
  window.setFrame_([0, 0, W, H]);
  window.setWindowLevel_(1500);
  window.setBackgroundColor_(color("clearColor"));
  whenGone(window, "setHidden:", 1);
  ui = { window, target: make(TARGET), bars: [] };
  ui.shade = make("UIView").initWithFrame_([0, 0, W, H]);
  ui.shade.setBackgroundColor_(color("blackColor").call("colorWithAlphaComponent:", 0.3));
  ui.shade.setAlpha_(0);                                      // takes no touches like this
  window.addSubview_(ui.shade);

  ui.panel = make("UIView").initWithFrame_([0, 0, W, H]);     // the letters and the card, off the edge while closed
  ui.panel.setUserInteractionEnabled_(false);
  window.addSubview_(ui.panel);
  ui.card = make("UIVisualEffectView").initWithEffect_(cls("UIBlurEffect").call("effectWithStyle:", 8));      // systemMaterial, readable on any app
  ui.card.setClipsToBounds_(true);
  ui.card.layer().setCornerRadius_(26);
  ui.panel.addSubview_(ui.card);
  ui.content = ui.card.contentView();
  ui.marker = make("UIView").initWithFrame_([0, 0, ICON + 16, ROW]);
  ui.marker.setBackgroundColor_(color("tertiarySystemFillColor"));
  ui.marker.layer().setCornerRadius_(14);
  ui.marker.setHidden_(true);
  ui.content.addSubview_(ui.marker);
  ui.letters = make("UIView").initWithFrame_([0, 0, LETTERS, H]);
  ui.panel.addSubview_(ui.letters);
  ui.spot = make("UIView").initWithFrame_([0, 0, 26, 26]);
  ui.spot.setBackgroundColor_(color("systemBlueColor"));
  ui.spot.layer().setCornerRadius_(13);
  ui.letters.addSubview_(ui.spot);

  ui.handle = make("UIView").initWithFrame_([0, 0, HANDLE[0], HANDLE[1]]);
  const layer = ui.handle.layer();
  layer.setShadowOpacity_(0.4);
  layer.setShadowRadius_(4);
  layer.setShadowOffset_([0, 0]);
  ui.handle.setIsAccessibilityElement_(true);
  ui.handle.setAccessibilityLabel_("Edge Launcher");
  ui.handle.setAccessibilityTraits_(1);                       // button
  ui.blur = make("UIVisualEffectView").initWithEffect_(cls("UIBlurEffect").call("effectWithStyle:", 4));      // regular
  ui.blur.setFrame_([0, 0, HANDLE[0], HANDLE[1]]);
  ui.blur.setUserInteractionEnabled_(false);
  ui.blur.setClipsToBounds_(true);
  ui.handle.addSubview_(ui.blur);
  ui.icon = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:", "square.grid.2x2.fill"));
  ui.icon.setTintColor_(kit.text);
  ui.icon.setContentMode_(1);
  ui.handle.addSubview_(ui.icon);
  window.addSubview_(ui.handle);
  ui.haptic = make("UIImpactFeedbackGenerator").initWithStyle_(0);
  gesture("UITapGestureRecognizer", "tap", ui.handle);
  gesture("UIPanGestureRecognizer", "pan", ui.handle);
  gesture("UILongPressGestureRecognizer", "hold", ui.handle).setMinimumPressDuration_(0.2);
  const press = gesture("UILongPressGestureRecognizer", "shade", ui.shade);
  press.setMinimumPressDuration_(0);
  press.setAllowableMovement_(10000);
  landscape = app().activeInterfaceOrientation() >= 3;
  arrange();
  show();
  startIdle();
}
const away = () => right() ? W : -W;                          // where the panel is while closed
function placeHandle(y) {
  handleY = clamp(y, 60, H - 60 - HANDLE[1]);
  const out = OFF + (nubbed ? NUB : 0);
  ui.handle.setFrame_([right() ? W - HANDLE[0] + out : -out, handleY, HANDLE[0], HANDLE[1]]);
}
function shapeHandle() {
  placeHandle(handleY);
  ui.blur.layer().setCornerRadius_(nubbed ? 6 : HANDLE[1] / 2);
}
function arrange() {                                          // only while closed
  shift(ui.handle, 0);
  shift(ui.panel, away());
  ui.icon.setFrame_([right() ? 11 : HANDLE[0] - 33, 6, 22, 22]);
  ui.letters.setFrame_([right() ? W - LETTERS - 4 : 4, 0, LETTERS, H]);
  ui.handle.setAlpha_(pref("handle") ? 1 : 0.02);             // still takes touches
  shapeHandle();
}
function setNubbed(nub) {
  if (nubbed === nub) return;
  nubbed = nub;
  animate(0.3, shapeHandle);
}
function startIdle() {
  const id = ++idleId;
  if (pref("shrink")) after(IDLE, () => { if (id === idleId && on && !open && !drag) setNubbed(true); });
}
function show() { if (ui) ui.window.setHidden_(!on || locked || landscape); }

// ---- open ----
function sectionsNow() {
  const list = [], seen = found => found.filter(a => !hidden.includes(a.id));
  if (pref("dock")) list.push({ title: STAR, name: "Dock", apps: seen(dock) });
  if (pref("recents")) list.push({ title: RECENT, name: "Recent", apps: seen(recent) });
  for (const a of apps) {
    if (hidden.includes(a.id)) continue;
    const s = list[list.length - 1];
    if (s && s.title === a.letter) s.apps.push(a);
    else { const known = list.find(x => x.title === a.letter); if (known) known.apps.push(a); else list.push({ title: a.letter, name: a.letter, apps: [a] }); }
  }
  return list.filter(s => s.apps.length);
}
// Everything for opening, still off the edge. At a pull this happens before the handle has moved far enough.
function prepare(y) {
  const now = cls("SBApplicationController").sharedInstance().call("valueForKeyPath:", "allInstalledApplications.@count");
  if (!apps || Number(now) !== count) { read(); readLists(); }
  readHidden();
  const sections = sectionsNow();
  if (!sections.length) return null;
  const step = Math.min(24, (H - 150) / sections.length), all = step * sections.length;
  const top = clamp(H / 2 - all / 2, 75, H - 75 - all);
  const next = { sections, step, top, index: -1, at: -1, stays: false };
  const titles = sections.map(s => s.title).join("");
  if (ui.titles !== titles) {
    ui.bars.forEach(l => l.removeFromSuperview());
    const font = cls("UIFont").call("systemFontOfSize:weight:", Math.min(13, step - 3), 0.3);
    ui.bars = sections.map((s, i) => { const l = label(font, kit.white, [0, top + step * i, LETTERS, step]); l.setText_(s.title); ui.letters.addSubview_(l); return l; });
    ui.titles = titles;
  }
  choose(next, y === null ? 0 : sectionAt(next, y), false);
  return next;
}
function reveal(next) {
  if (!next) return back();
  open = next;
  idleId++;
  tick();
  animate(0.25, () => { shift(ui.panel, 0); shift(ui.handle, right() ? HANDLE[0] : -HANDLE[0]); ui.shade.setAlpha_(1); });
}
function back() {                                             // not pulled far enough
  animate(0.25, () => { shift(ui.handle, 0); ui.shade.setAlpha_(0); });
  startIdle();
}
const sectionAt = (o, y) => clamp(Math.floor((y - o.top) / o.step), 0, o.sections.length - 1);
function pageFor(section) {                                    // its icons may still be missing
  const list = section.apps.slice(0, MOST), key = section.title, ids = list.map(a => a.id).join();
  const old = pages.get(key);
  if (old && old.ids === ids) return old;
  if (old) old.view.removeFromSuperview();
  const rows = Math.max(1, Math.ceil(list.length / COLUMNS)), width = W - LETTERS - 32, cell = (width - 16) / COLUMNS, height = rows * ROW + 48;
  const view = make("UIView").initWithFrame_([0, 0, width, height]), title = label(kit.title, kit.text, [16, 12, width - 32, 20]);
  title.setText_(section.name);
  title.setTextAlignment_(0);
  view.addSubview_(title);
  view.setHidden_(true);
  ui.content.addSubview_(view);
  const page = { view, ids, list, width, height, cell, made: 0 };
  pages.set(key, page);
  return page;
}
function addIcon(page) {
  const i = page.made++, a = page.list[i], x = 8 + page.cell * (i % COLUMNS), y = 40 + ROW * Math.floor(i / COLUMNS);
  const image = make("UIImageView").initWithFrame_([x + (page.cell - ICON) / 2, y + 6, ICON, ICON]), name = label(kit.name, kit.text, [x + 2, y + ICON + 8, page.cell - 4, 15]);
  image.setImage_(picture(a.id));
  name.setText_(a.name);
  page.view.addSubview_(image);
  page.view.addSubview_(name);
}
function pageOf(section) {
  const page = pageFor(section);
  while (page.made < page.list.length) addIcon(page);
  return page;
}
// One icon at a time, with time for SpringBoard in between, and never during a touch.
function warm() {
  if (warming) return;
  warming = true;
  const next = () => {
    if (!on || locked) { warming = false; return; }
    if (open || drag) return after(0.5, next);
    try {
      const section = sectionsNow().find(s => { const p = pages.get(s.title), list = s.apps.slice(0, MOST); return !p || p.ids !== list.map(a => a.id).join() || p.made < p.list.length; });
      if (!section) { warming = false; return; }
      const page = pageFor(section);
      if (page.made < page.list.length) addIcon(page);
    } catch (e) { warming = false; return log("Edge Launcher: icons", String(e)); }
    after(0.03, next);
  };
  after(0.03, next);
}
function choose(o, index, moving) {
  if (index === o.index) return;
  const page = pageOf(o.sections[index]), middle = o.top + o.step * (index + 0.5);
  if (ui.page && ui.page !== page) ui.page.view.setHidden_(true);
  o.index = index;
  o.page = ui.page = page;
  o.x = right() ? 16 : LETTERS + 16;
  o.y = clamp(middle - 60, 60, H - 60 - page.height);
  const place = () => { ui.card.setFrame_([o.x, o.y, page.width, page.height]); ui.spot.setFrame_([LETTERS / 2 - 13, middle - 13, 26, 26]); };
  if (moving) { animate(0.15, place); tick(); } else place();
  page.view.setHidden_(false);
  mark(o, -1);
}
function mark(o, at) {
  if (at === o.at) return;
  o.at = at;
  if (at < 0) return ui.marker.setHidden_(true);
  const page = o.page;
  ui.marker.setFrame_([8 + page.cell * (at % COLUMNS) + 2, 40 + ROW * Math.floor(at / COLUMNS), page.cell - 4, ROW - 2]);
  ui.marker.setHidden_(false);
  tick();
}
// How far from the edge still counts as the letters: a finger that has just pulled the handle is a bit further in.
const onLetters = x => (right() ? W - x : x) < Math.max(LETTERS + 12, drag && drag.reach || 0);
function move(x, y) {
  if (onLetters(x)) { choose(open, sectionAt(open, y), true); return mark(open, -1); }
  const page = open.page, column = Math.floor((x - open.x - 8) / page.cell), row = Math.floor((y - open.y - 40) / ROW), at = row * COLUMNS + column;
  mark(open, column >= 0 && column < COLUMNS && row >= 0 && at < page.list.length ? at : -1);
}
function close() {
  if (!open) return;
  open = null;
  ui.marker.setHidden_(true);
  animate(0.25, () => { shift(ui.panel, away()); shift(ui.handle, 0); ui.shade.setAlpha_(0); });
  startIdle();
}
function closeNow() {                                         // no animation: a setting changed, locked or switched off
  open = null; drag = null; idleId++;
  ui.marker.setHidden_(true);
  ui.shade.setAlpha_(0);
  arrange();
}
function finish(x, y) {
  move(x, y);
  const chosen = open.at < 0 ? null : open.page.list[open.at];
  if (chosen) { close(); return app().call("launchApplicationWithIdentifier:suspended:", chosen.id, false); }
  if (onLetters(x)) { open.stays = true; return; }            // let go on a letter: it stays open, for a tap
  const inside = x >= open.x && x <= open.x + open.page.width && y >= open.y && y <= open.y + open.page.height;
  if (!inside) close();
}

// ---- gestures ----
hook(TARGET, ACTION, (self, orig, recognizer) => {
  if (!recognizer) return orig();
  let step, name;
  if (drag) { step = recognizer.call("state"); if (step !== BEGAN) name = drag.name; }      // a drag asks for as little as it can
  if (!name) name = String(recognizer.name());
  if (!name.startsWith(NAME)) return orig();
  // An error must end here: jinsb would hand the recognizer to iOS's own method.
  try {
    if (!ui || !on || locked) { drag = null; return; }
    touched(name.slice(NAME.length), step || recognizer.call("state"), recognizer);
  } catch (e) { log("Edge Launcher:", String(e)); try { closeNow(); } catch (e2) { open = null; drag = null; } }
});
function touched(name, step, recognizer) {
  if (name === "tap") { if (open) close(); else { setNubbed(false); reveal(prepare(null)); if (open) open.stays = true; } return; }
  if (name === "pan") return panned(step, recognizer);
  if (step === BEGAN) drag = { name: NAME + name, reach: 0 };
  if (step > ENDED) { drag = null; return close(); }
  const [x, y] = recognizer.locationInView_(ui.window);
  if (step === BEGAN && !open) { setNubbed(false); return reveal(prepare(y)); }
  if (open) { if (step === ENDED) finish(x, y); else move(x, y); }
  if (step === ENDED) drag = null;
}
// Sideways pulls the launcher in, up and down moves the handle. The first movement decides.
function panned(step, recognizer) {
  if (step === BEGAN) {
    const [vx, vy] = recognizer.velocityInView_(ui.window);
    idleId++;
    drag = { name: NAME + "pan", sideways: Math.abs(vx) >= Math.abs(vy), y: handleY, reach: 0, at: Date.now() };
    if (drag.sideways && (right() ? -vx : vx) > 0) { setNubbed(false); drag.next = prepare(recognizer.locationInView_(ui.window)[1]); }
    return;
  }
  if (!drag) return;
  const ended = step >= ENDED;
  if (drag.over) { if (ended) drag = null; return; }
  if (open) {
    if (step > ENDED) { drag = null; return close(); }
    const [x, y] = recognizer.locationInView_(ui.window);
    // A quick pull only opens it, wherever the finger comes off.
    if (ended && Date.now() - drag.at < 300) open.stays = true; else if (ended) finish(x, y); else move(x, y);
    if (ended) drag = null;
    return;
  }
  const moved = recognizer.translationInView_(ui.window);
  if (!drag.sideways) {
    placeHandle(drag.y + moved[1]);
    if (ended) { drag = null; state.call("setObject:forKey:", handleY, "handleY"); startIdle(); }
    return;
  }
  const toward = right() ? -1 : 1, pulled = moved[0] * toward;
  if (step <= ENDED && drag.next && pulled >= PULL) {
    const x = recognizer.locationInView_(ui.window)[0];
    drag.reach = Math.min((right() ? W - x : x) + 24, 100);
    reveal(drag.next);
    if (ended) { open.stays = true; drag = null; }
    return;
  }
  if (ended) { drag = null; return back(); }
  if (pulled < -8) return setNubbed(true);
  if (!drag.next) return;
  shift(ui.handle, Math.max(0, pulled) * toward);
  ui.shade.setAlpha_(clamp(pulled / PULL, 0, 1) * 0.5);
}

// ---- when it is not there ----
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => {
  orig();
  const now = self.lockState() !== 0;
  if (now === locked) return;
  locked = now;
  if (!ui) return;
  if (locked) closeNow(); else { startIdle(); listsSoon(); }
  show();
});
// SBWallpaperController is told about every rotation.
hook("SBWallpaperController", "activeInterfaceOrientationDidChangeToOrientation:willAnimateWithDuration:fromOrientation:", (self, orig, to) => {
  orig();
  const now = to >= 3;
  if (now === landscape) return;
  landscape = now;
  if (ui) { closeNow(); show(); startIdle(); }
});
// Out of the way as soon as something else begins: home, the App Switcher, another app, Control Center, Notification Center.
function leave() {
  if (!open) return;
  if (drag) drag.over = true;                                 // the finger may still be down, it opens nothing more
  try { close(); } catch (e) { log("Edge Launcher:", String(e)); }
}
hook("SBFluidSwitcherViewController", "layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:", (self, orig) => { orig(); leave(); });
hook("SBControlCenterController", "_willPresent", (self, orig) => { leave(); orig(); });
hook("SBCoverSheetPresentationManager", "_prepareForPresentationTransitionForUserGesture:", (self, orig) => { leave(); orig(); });
hook("SpringBoard", "frontDisplayDidChange:", (self, orig) => { orig(); if (ui && on) listsSoon(); });
onPrefs(() => { if (ui) { nubbed = false; closeNow(); startIdle(); } });
onSwitch(value => { on = !!value; if (ui) { closeNow(); show(); if (on) { startIdle(); listsSoon(); } } });
after(1.5, () => {
  locked = !!cls("SBLockScreenManager").sharedInstance().isUILocked();
  read();
  readHidden();
  readLists();
  build();
  warm();
  log("Edge Launcher", VERSION, "ready,", apps.length, "apps");
});
