// Floating Dock for jinsb, iOS 27: more apps in the dock, then recent apps and the App Library.
// The idea is from FloatingDockXVI by nahtedetihw. This version is written from scratch.
//
// iOS makes the iPad's dock only while SpringBoard starts, which is before a script runs. So this is the iPhone's own
// dock: its icon list gets more columns and less width, iOS shrinks the icons to fit, and the rest stands beside it.
const VERSION = "1.1.0";
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const app = () => cls("UIApplication").sharedApplication();
const manager = () => cls("SBIconController").sharedInstance().iconManager();
const number = (key, low, high) => Math.min(high, Math.max(low, Math.round(Number(pref(key)) || 0)));
const ICON = 60, PITCH = 1.3, GAP = 0.3;                                 // icon to icon, in icons, and the divider's room, in pitches
let on = true, ui = null, editing = false, serial = 0;
let part = null;                                              // [x, width] of iOS's icon list, null for all of the dock

// ---- iOS's part of the dock ----
const iconsIn = list => { const icons = list.model().icons(); return Array.isArray(icons) ? icons : []; };
const extras = () => !on || editing ? 0 : number("recents", 0, 3) + (pref("library") ? 1 : 0);
function setColumns(count) {
  const most = Math.max(on ? number("icons", 4, 6) : ui.stock, count);          // never fewer than there are icons
  if (ui.list.model().gridSize()[0] !== most) ui.list.model().setGridSize_([most, 1]);
  // While icons are moved every place counts, otherwise only the ones in use, so the icons are as large as they can be
  const columns = editing || !on ? most : extras() ? Math.max(1, count) : Math.max(ui.stock, count);
  const layout = ui.list.layout().layoutConfiguration();
  if (Number(layout.numberOfPortraitColumns()) !== columns) layout.setNumberOfPortraitColumns_(columns);
  ui.list.setAutomaticallyAdjustsLayoutMetricsToFit_(on ? true : ui.fits);
  return columns;
}
function narrow() { if (on && part) ui.list.setFrame_([part[0], ui.full[1], part[1], ui.full[3]]); }
hook("SBDockView", "layoutSubviews", (self, orig) => {
  orig();
  if (!ui || String(self.hash()) !== ui.hash) return;           // iOS makes other docks for its animations
  ui.full = ui.list.frame();                                    // iOS has just set it
  narrow();
});

// ---- recent apps ----
function each(list, fn) {
  if (Array.isArray(list)) list.forEach(fn);
  else if (list) for (let i = 0, n = list.count(); i < n; i++) fn(list.call("objectAtIndex:", i));
}
function recentApps(count, inDock) {
  const found = [];
  each(count ? cls("SBMainSwitcherControllerCoordinator").sharedInstance().recentAppLayouts() : [], layout => {
    if (found.length >= count) return;
    let id = null;
    each(layout.allItems(), item => { if (!id && has(item, "bundleIdentifier")) id = item.bundleIdentifier(); });
    if (!id || inDock.has(id) || found.includes(id)) return;
    const guarded = cls("APApplication") && cls("APApplication").applicationWithBundleIdentifier_(id);
    if (guarded && guarded.isHidden()) return;                // hidden apps stay hidden
    found.push(id);
  });
  return found;
}

// ---- our part of the dock ----
// A recognizer needs an object to call. This one belongs to the iPad's dock, which an iPhone never uses, and the
// method does nothing there. The hook takes the call.
const TARGET = "SBFloatingDockController", ACTION = "_handleDismissFloatingDockHoverGesture:", NAME = "floatingdock.";
hook(TARGET, ACTION, (self, orig, recognizer) => {
  const name = recognizer ? String(recognizer.name()) : "";
  if (!name.startsWith(NAME)) return orig();
  try { tapped(Number(name.slice(NAME.length))); } catch (e) { log("Floating Dock:", String(e)); }
});
function tapped(index) {
  const id = ui && on && !editing ? ui.apps[index] : null;
  if (!id) return;
  if (id !== "library") return app().call("launchApplicationWithIdentifier:suspended:", id, false);
  const home = app().windowSceneManager().embeddedDisplayWindowScene().homeScreenController();
  home.call("presentLibraryFromOverlayControllerAnimated:completion:", true, null);
}
// The App Library's icon as on an iPad: a few apps on a piece of glass
function tile() {
  const view = cls("UIView").alloc().initWithFrame_([0, 0, 0, 0]), minis = [];
  view.setUserInteractionEnabled_(false);
  try { view.sbh_applyAppLibraryPodGlass(); } catch (e) { view.setBackgroundColor_(cls("UIColor").tertiarySystemFillColor()); }
  for (let i = 0; i < 4; i++) { minis.push(cls("UIImageView").alloc().initWithFrame_([0, 0, 1, 1])); view.addSubview_(minis[i]); }
  return { view, minis, apps: "" };
}
const picture = id => cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", id, 2, device.scale);
function build() {
  const dock = manager().rootFolderController().rootFolderView().dockView(), list = dock && dock.dockListView();
  if (!list) throw new Error("no dock");
  const box = cls("UIView").alloc().initWithFrame_([0, 0, 0, 0]), divider = cls("UIView").alloc().initWithFrame_([0, 0, 1, 1]);
  const made = { list, dock, hash: String(dock.hash()), full: list.frame(), box, divider, target: cls(TARGET).alloc(), slots: [], apps: [],
                 stock: Number(list.model().gridSize()[0]) || 4, fits: !!list.automaticallyAdjustsLayoutMetricsToFit() };
  divider.setBackgroundColor_(cls("UIColor").labelColor());
  divider.setAlpha_(0.25);
  box.addSubview_(divider);
  for (let i = 0; i < 4; i++) {
    const slot = cls("UIImageView").alloc().initWithFrame_([0, 0, 1, 1]), tap = cls("UITapGestureRecognizer").alloc().call("initWithTarget:action:", made.target, ACTION);
    tap.setName_(NAME + i);
    slot.setUserInteractionEnabled_(true);
    slot.setHidden_(true);
    slot.setIsAccessibilityElement_(true);
    slot.addGestureRecognizer_(tap);
    box.addSubview_(slot);
    made.slots.push(slot);
  }
  made.tile = tile();
  box.setHidden_(true);
  list.superview().addSubview_(box);                            // the dock's glass, which holds the icons on iOS 27
  whenGone(box, "setHidden:", 1);
  ui = made;
}
function dress(slot, id) {
  const library = id === "library", found = library ? null : cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id);
  slot.setImage_(library ? null : picture(id));
  slot.setContentMode_(1);                                    // fitted
  if (library) slot.addSubview_(ui.tile.view);
  slot.setAccessibilityLabel_(library ? "App Library" : (has(found, "displayName") && found.displayName()) || id);
}
// Sets up both parts. The icons of iOS are laid out a moment later, and ours take their size and height from them.
function refresh() {
  if (!ui) return;
  const turn = ++serial, icons = iconsIn(ui.list), count = icons.length;
  setColumns(count);
  const inDock = new Set();
  if (extras()) for (const icon of icons) if (has(icon, "applicationBundleID")) inDock.add(icon.applicationBundleID());
  const recents = extras() ? number("recents", 0, 3) : 0, library = extras() && !!pref("library");
  const latest = recentApps(recents + (library ? 4 : 0), inDock);
  const wanted = [...latest.slice(0, recents), ...(library ? ["library"] : [])];
  if (library) {
    const ids = [...latest.slice(recents), ...inDock].slice(0, 4);
    if (ui.tile.apps !== ids.join()) ui.tile.minis.forEach((mini, i) => mini.setImage_(ids[i] ? picture(ids[i]) : null));
    ui.tile.apps = ids.join();
  }
  if (!wanted.length) { part = null; ui.box.setHidden_(true); }
  else {
    const [x, , w] = ui.full, width = Math.min(w * count / (count + wanted.length), count * ICON * PITCH + 24);
    part = [part ? part[0] : x, Math.max(width, 1)];
  }
  if (ui.apps.indexOf("library") !== wanted.indexOf("library")) ui.tile.view.removeFromSuperview();
  wanted.forEach((id, i) => { if (ui.apps[i] !== id) dress(ui.slots[i], id); });
  ui.apps = wanted;
  ui.dock.setNeedsLayout();
  ui.dock.layoutIfNeeded();
  ui.list.layoutIconsNow();
  if (wanted.length) after(0.05, () => { if (turn === serial && on) place(icons); });
}
// iOS has laid out its icons. Ours get the same size and distance, and both parts together are centred in the dock.
function place(icons) {
  const [x, y, w, h] = ui.full, count = ui.apps.length;
  const views = icons.length ? [icons[0], icons[icons.length - 1]].map(icon => ui.list.iconViewForIcon_(icon)) : [];
  const frames = views.every(Boolean) ? views.map(view => view.frame()) : [];
  const known = frames.length === 2, centre = f => f[0] + f[2] / 2;
  // An icon keeps its full frame when iOS makes it smaller, the scale is apart
  const size = known ? Math.min(frames[0][2], frames[0][3]) * (views[0].effectiveIconContentScale() || 1) : Math.min(ICON, w / count / PITCH);
  const left = known ? Math.min(...frames.map(centre)) : 0, stock = known ? Math.abs(centre(frames[1]) - centre(frames[0])) : 0;
  const pitch = stock ? stock / (icons.length - 1) : size * PITCH;
  const gap = known && pref("divider") ? pitch * GAP : 0, all = known ? stock + gap + count * pitch : (count - 1) * pitch;
  const start = x + (w - all) / 2, next = known ? start + stock + gap + pitch : start;      // the centres of the first icon and of our first
  const middle = known ? frames[0][1] + frames[0][3] / 2 : h / 2, from = next - (pitch + gap) / 2;
  part = [start - left, part[1]];
  narrow();
  ui.box.setFrame_([from, y, x + w - from, h]);
  ui.divider.setFrame_([0, middle - size * 0.38, 1, size * 0.76]);
  ui.divider.setHidden_(!gap);
  ui.slots.forEach((slot, i) => {
    slot.setHidden_(i >= count);
    if (i < count) slot.setFrame_([next - from + pitch * i - size / 2, middle - size / 2, size, size]);
  });
  const mini = size * 0.33, edge = size * 0.13;
  ui.tile.view.setFrame_([0, 0, size, size]);
  ui.tile.view.call("_setContinuousCornerRadius:", size * 0.26);
  ui.tile.minis.forEach((view, i) => view.setFrame_([i % 2 ? size - edge - mini : edge, i > 1 ? size - edge - mini : edge, mini, mini]));
  ui.box.setHidden_(false);
}

// ---- when to look again ----
// Hooks run while a script waits for SpringBoard's answer, so a second refresh could start inside the first one.
const steps = [];
let busy = false;
function inTurn(step) {
  steps.push(step);
  if (busy) return;
  busy = true;
  while (steps.length) { try { steps.shift()(); } catch (e) { log("Floating Dock:", String(e)); } }
  busy = false;
}
const again = () => inTurn(refresh);
hook("SBHIconManager", "editingDidChangeWithFeedbackBehavior:location:", (self, orig) => {
  orig();
  if (ui && on) { editing = !!self.isEditing(); after(0.05, again); }
});
let waiting = false;
hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {        // an app opened, or the Home Screen is back
  orig();
  if (!ui || !on || waiting || !number("recents", 0, 3)) return;
  waiting = true;
  after(display ? 1 : 0.4, () => { waiting = false; again(); });
});
onPrefs(again);
onSwitch(value => { on = !!value; if (!on) editing = false; again(); });
after(1, () => inTurn(() => {
  build();
  editing = !!manager().isEditing();
  refresh();
  log("Floating Dock", VERSION, "ready,", iconsIn(ui.list).length, "apps in the dock,", ui.apps.length, "beside them, stock columns", ui.stock);
}));
