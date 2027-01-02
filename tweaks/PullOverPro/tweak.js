// PullOver Pro for jinsb, iOS 27.
// Original by c1d3r (Will Smillie), GPL-3.0. iOS 15 to 27 port and this version by Jond_ie.
//
// One window with a backdrop and a slider. The slider holds the handle and the app side by side, and moves between
// closed (only the handle on screen) and open. Every message to SpringBoard takes about a millisecond, so a drag
// sends as few as it can.

const VERSION = "1.1.2";
const MARGIN = 50;                          // what stays visible of the screen beside an open app
const HANDLE = [80, 34];                    // its last 30 points are off the edge
const ROW = HANDLE[1];                      // QuickSwitch: one app
const BOX = 100;                            // where a QuickSwitch app is dropped to open it full screen
const HINT = "Drag QuickSwitch Items\nHere To Open";

const shared = (name, accessor) => { const c = cls(name); return c ? c.call(accessor || "sharedInstance") : null; };
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const make = name => cls(name).alloc();
const color = name => cls("UIColor").call(name);
const clamp = (v, low, high) => Math.min(Math.max(v, low), high);
const left = () => !!pref("leftHanded");

let ui = null;                              // the views, the window and the target of the gestures
let state = null;                           // NSUserDefaults: the pinned app and the height of the handle
let W = 0, H = 0, handleY = 0, shownY = 0;    // where the handle belongs, and where it is while a keyboard is up
let keyTop = null;                          // the top edge of the keyboard on screen
let pinned = null, frontApp = null;         // frontApp: null on the Home Screen, or not known yet
let open = false, landscape = false, nubbed = false, on = true;
let menu = null;                            // QuickSwitch: { view, rows, apps, x, y, row, icon, over }
let hosted = null;                          // { app, view, presenter, scene, forward, keyboard }
let openId = 0, idleId = 0, drag = null;

// The block-based animation methods can't be used from a script.
function animate(seconds, curve, change) {
  const view = cls("UIView");
  view.call("beginAnimations:context:", null, null);
  try {
    view.call("setAnimationDuration:", seconds);
    view.call("setAnimationCurve:", curve);                   // 0 ease in and out, 2 ease out
    view.call("setAnimationBeginsFromCurrentState:", true);
    change();
  } finally { view.call("commitAnimations"); }
}

// ---- hosting ----
function setForeground(scene, value) {
  const settings = scene.settings().mutableCopy();
  settings.call("setForeground:", value);
  if (value) settings.call("setOccluded:", false);
  scene.call("updateSettings:withTransitionContext:", settings, null);
}
// While a script waits for SpringBoard's answer, jinsb runs hooks that fire in the meantime inside that wait: a finger let
// go while an app is being hosted would host it a second time. So hosting and its end happen one after the other.
const steps = [];
let busy = false, made = 0;
function inTurn(step) {
  steps.push(step);
  if (busy) return;
  busy = true;
  while (steps.length) { try { steps.shift()(); } catch (e) { log("hosting", String(e)); } }
  busy = false;
}
function stopHosting() {
  openId++;                                 // a wait for a scene ends here too
  inTurn(unhost);
}
function unhost() {
  endKeyboard();
  const h = hosted; hosted = null;
  if (!h) return;
  if (on) after(0.4, unfitKeyboard); else unfitKeyboard();    // full size again once the keyboard is gone
  if (h.view) h.view.removeFromSuperview();
  h.presenter.deactivate();
  h.presenter.invalidate();
  // Only if this tweak brought it forward, and not if it was opened for real since.
  if (h.forward && h.app !== frontApp && h.scene.isValid()) setForeground(h.scene, false);
}
// null while the app has no process yet. SpringBoard ends if it is asked to lock the keyboard to nothing.
const focusTarget = scene => cls("SBKeyboardFocusTarget").call("targetForFBScene:", scene);
// SpringBoard keeps the keyboard from an app that is not on screen by its own doing. Its overlays that need a keyboard
// lock the keyboard focus to one scene for as long as they are open, and so does this.
function lockKeyboard(scene) {
  const focus = cls("UIApplication").sharedApplication().keyboardFocusController(), target = focusTarget(scene);
  if (!target || !has(focus, "deferFromSBWindowScene:toTarget:lockReason:")) { log("no keyboard for", pinned); return null; }
  const lock = focus.call("deferFromSBWindowScene:toTarget:lockReason:", ui.scene, target, cls("SBKeyboardFocusLockReason").transientOverlayOwningKeyboard());
  if (lock) whenGone(lock, "invalidate", 0);
  return lock;
}
// iOS draws the keyboard in a window of its own over the whole screen, and the pulled-over app leaves room for it as if it
// had the whole screen too. The same scale and offset as the app's put it in its place. They are animations that never
// end, so the window itself stays unchanged and SpringBoard can take them off without jinsb.
let keys = null;                            // the layer of the keyboard window while it is scaled
function keyboardWindow() {
  const focus = cls("UIApplication").sharedApplication().keyboardFocusController();
  const input = has(focus, "inputUISceneController") && focus.inputUISceneController();
  return input ? input.hostingWindow() : null;
}
function fitKeyboard(window) {
  if (!hosted) return;
  window = window || keyboardWindow();
  if (!window) return;                      // made when an app first needs it: the hook below comes back
  const layer = keys = window.layer();
  for (const [path, value] of [["transform.scale", travel() / W], ["transform.translation.x", (left() ? -1 : 1) * MARGIN / 2]]) {
    const a = cls("CABasicAnimation").call("animationWithKeyPath:", path);
    a.call("setFromValue:", value);
    a.call("setToValue:", value);
    a.call("setDuration:", 1e9);
    a.call("setRemovedOnCompletion:", false);
    layer.call("addAnimation:forKey:", a, "pullover." + path);
  }
  whenGone(layer, "removeAllAnimations", 0);
  if (!hosted) { keys = layer; unfitKeyboard(); }             // closed in the meantime
}
function unfitKeyboard() {
  if (!keys || hosted) return;
  const layer = keys;
  keys = null;
  for (const path of ["transform.scale", "transform.translation.x"]) layer.call("removeAnimationForKey:", "pullover." + path);
  if (hosted) fitKeyboard();                                  // opened in the meantime
}
hook("SBInputUISceneController", "scenePresenter:didPresentScene:", (self, orig, presenter, scene) => {
  orig();
  if (!hosted) return;
  // Here SpringBoard has not noted the new window as the keyboard's yet, only its presenter knows it.
  fitKeyboard(has(presenter, "hostingWindowForScene:") ? presenter.call("hostingWindowForScene:", scene) : null);
});
function endKeyboard() {
  if (!hosted || !hosted.keyboard) return;
  hosted.keyboard.invalidate();
  hosted.keyboard = null;
}
function sceneOf(app) {
  const usual = shared("FBSceneManager").call("sceneWithIdentifier:", "sceneID:" + app + "-default");
  if (usual && usual.isValid()) return usual;
  let found = null;                         // an app with several windows names its scenes differently
  each(cls("UIApplication").sharedApplication().sceneManager().call("externalApplicationSceneHandlesForBundleIdentifiers:", [app]).allObjects(), handle => {
    const scene = found ? null : handle.sceneIfExists();
    if (scene && scene.isValid()) found = scene;
  });
  return found;
}
function host(app, scene) {
  const forward = !scene.settings().isForeground();
  if (forward) setForeground(scene, true);
  const presenter = scene.uiPresentationManager().call("createPresenterWithIdentifier:", "com.johndie.pullover." + ++made);    // SpringBoard ends if a name is in use
  if (!presenter) { if (forward) setForeground(scene, false); return false; }
  hosted = { app, presenter, scene, forward, view: null, keyboard: null };
  presenter.activate();
  const view = hosted.view = presenter.presentationView();
  if (!view) { unhost(); return false; }
  if (has(view, "setCurrentPresentationContext:")) {          // what modifyPresentationContext: does with its block's result
    const context = presenter.presentationContext().mutableCopy();
    context.call("setAppearanceStyle:", 2);                   // live content, not a snapshot
    context.call("setBackgroundColorWhileNotHosting:", color("clearColor"));
    context.call("setBackgroundColorWhileHosting:", color("clearColor"));
    view.call("setCurrentPresentationContext:", context);
  }
  const scale = travel() / W;
  view.call("setTransform:", [scale, 0, 0, scale, 0, 0]);
  view.call("setFrame:", [0, 0, travel(), H * scale]);
  view.call("setAlpha:", 0);
  ui.content.addSubview_(view);
  const h = hosted;
  after(SETTLE, () => reveal(h, SETTLE));
  if (open && !h.keyboard) takeKeyboard();
  return true;
}
// The view is black until the app has drawn its first frame. contentState 2 = ready.
const SETTLE = 0.08, GIVE_UP = 1.5;
function reveal(h, waited) {
  if (h !== hosted) return;
  if (waited < GIVE_UP && h.scene.contentState() !== 2) { after(0.03, () => reveal(h, waited + 0.03)); return; }
  ui.spinner.stopAnimating();
  animate(0.15, 2, () => h.view.call("setAlpha:", 1));
}
// Not before the app is open: while it is being dragged, the keyboard still belongs to the app behind it.
function takeKeyboard() {
  hosted.keyboard = lockKeyboard(hosted.scene);
  fitKeyboard();
  const id = openId;
  after(1, () => { if (id === openId) fitKeyboard(); });      // the focus moves a little later
}
function say(text) { ui.message.setText_(text); ui.message.setHidden_(false); ui.symbol.setHidden_(false); ui.spinner.stopAnimating(); }
// An app that is not running has no scene, or an old one without a process: start it and look for up to 6 seconds.
function waitForScene(app, id, attempt) {
  if (id !== openId || !(open || drag) || hosted) return;
  const scene = sceneOf(app);
  if (id !== openId) return;                // closed, or let go, while it was looking
  if (scene && focusTarget(scene) && host(app, scene)) return;
  if (attempt === 0) cls("UIApplication").sharedApplication().call("launchApplicationWithIdentifier:suspended:", app, true);
  if (attempt >= 20) { log(app, scene ? "has a scene but no process" : "has no scene"); say("This app did not start. Open it once, then pull it over."); return; }
  after(0.3, () => inTurn(() => waitForScene(app, id, attempt + 1)));
}
function beginHosting() {
  if (hosted && !steps.length) return;
  ui.message.setHidden_(true); ui.symbol.setHidden_(true);
  if (frontApp === pinned) return say("This app is already open on screen, so it can't be pulled over right now.");
  ui.spinner.startAnimating();
  const app = pinned, id = ++openId;
  inTurn(() => waitForScene(app, id, 0));
}

// ---- moving ----
const travel = () => W - MARGIN;
function move(progress) {                   // 0 closed, 1 open
  const x = travel() * progress;
  ui.slider.call("setTransform:", [1, 0, 0, 1, left() ? x : -x, 0]);
  ui.backdrop.call("setAlpha:", progress);
}
function setNubbed(nub, idle) {             // idle, or pushed outwards: only the edge of the handle stays
  if (nubbed === nub) return;
  nubbed = nub;
  if (!idle) state.call("setObject:forKey:", nub, "nubbed");
  animate(0.3, 0, shapeHandle);
}
function startIdle() {
  const id = ++idleId;
  if (pref("autoNub")) after(Number(pref("autoNubTime")) || 5, () => { if (id === idleId && on && !open && !menu) setNubbed(true, true); });
}
function show() {
  if (!pinned) return;
  idleId++;
  endMenu();
  setNubbed(false);
  open = true;
  animate(0.3, 2, () => move(1));
  if (hosted && !hosted.keyboard) takeKeyboard();             // loaded during the drag, or opened again while closing
  beginHosting();
}
function close() {
  endMenu();
  open = false;
  const id = ++openId;
  endKeyboard();
  animate(0.3, 2, () => move(0));
  after(0.32, () => {
    if (open || id !== openId) return;
    stopHosting();
    ui.spinner.stopAnimating();
    settle();
  });
  startIdle();
}
function closeNow() {                       // no animation: a setting changed, or the tweak was switched off
  endMenu();
  open = false; drag = null; idleId++;
  stopHosting();
  ui.spinner.stopAnimating();
  ui.backdrop.call("setAlpha:", 0);
}
const iconOf = app => cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", app, 2, device.scale);
function pin(app) {
  pinned = app;
  state.call("setObject:forKey:", app, "pinned");
  ui.icon.setImage_(iconOf(app));
}

// ---- QuickSwitch ----
function each(list, fn) {
  if (Array.isArray(list)) list.forEach(fn);
  else if (list) for (let i = 0, n = list.count(); i < n; i++) fn(list.call("objectAtIndex:", i));
}
// Favorites are names as on the Home Screen, or bundle identifiers.
let favorites = null;
function readFavorites() {
  const wanted = String(pref("favorites") || "").split(",").map(s => s.trim()).filter(Boolean), found = new Set(), missing = [];
  let names = null, ids = null;
  for (const text of wanted) {
    if (/^[\w-]+(\.[\w-]+)+$/.test(text)) { found.add(text); continue; }
    if (!names) {
      const all = shared("SBApplicationController"), get = key => all.call("valueForKeyPath:", "allInstalledApplications." + key);
      ids = get("bundleIdentifier"); names = get("displayName");
      if (!Array.isArray(ids) || !Array.isArray(names) || ids.length !== names.length) { ids = []; names = []; }
      names = names.map(n => typeof n === "string" ? n.toLowerCase() : "");
    }
    const at = names.indexOf(text.toLowerCase());
    if (at < 0) missing.push(text); else found.add(ids[at]);
  }
  if (missing.length) log("PullOver Pro: no app called", missing.join(", "));
  return [...found];
}
function quickSwitchApps() {
  if (pref("style") === "Favorites") return favorites = favorites || readFavorites();
  const apps = new Set(), count = Number(pref("recentApps")) || 5;
  each(shared("SBMainSwitcherControllerCoordinator").recentAppLayouts(), layout => {
    if (apps.size >= count) return;
    let first = true;
    each(layout.allItems(), item => { if (first && has(item, "bundleIdentifier")) apps.add(item.bundleIdentifier()); first = false; });
  });
  return [...apps].filter(Boolean);
}
function appName(app) {
  const found = shared("SBApplicationController").call("applicationWithBundleIdentifier:", app);
  return (has(found, "displayName") && found.displayName()) || app;
}
function showMenu() {
  if (menu || open) return;
  const reach = H * travel() / W, apps = quickSwitchApps().slice(0, Math.floor(reach / ROW));
  if (!apps.length) return;
  idleId++;
  setNubbed(false);
  const height = apps.length * ROW, up = shownY + height > H;          // no room below: grow upwards
  if (up) apps.reverse();
  const y = up ? shownY + ROW - height : shownY, x = left() ? travel() - 30 : 0;
  const view = make("UIView").call("initWithFrame:", [x, y, HANDLE[0], height]);
  view.setBackgroundColor_(color("secondarySystemBackgroundColor"));
  shadow(view);
  const rows = apps.map((app, i) => {
    const row = make("UIView").call("initWithFrame:", [0, i * ROW, HANDLE[0], ROW]);
    row.setBackgroundColor_(color("secondarySystemBackgroundColor"));
    row.layer().call("setCornerRadius:", ROW / 2);
    const icon = make("UIImageView").call("initWithFrame:", [left() ? HANDLE[0] - 26 : 8, 8, 18, 18]);
    icon.setImage_(iconOf(app));
    icon.setContentMode_(1);                                  // aspect fit
    row.addSubview_(icon);
    view.addSubview_(row);
    return row;
  });
  view.call("setAlpha:", 0);
  ui.slider.call("insertSubview:aboveSubview:", view, ui.handle);
  menu = { view, rows, apps, x: left() ? -30 : W - MARGIN, y, row: -1, icon: null, over: false };
  const label = pref("hideLabels") ? 0 : 1;
  ui.hint.setText_(HINT);
  animate(0.3, 0, () => { view.call("setAlpha:", 1); ui.backdrop.call("setAlpha:", 1); ui.box.call("setAlpha:", 1); ui.hint.call("setAlpha:", label); });
  tick();
}
function tick() { if (pref("haptics")) ui.haptic.impactOccurred(); }
function zoom(i, big) {
  const row = menu.rows[i]; if (!row) return;
  const scale = big ? Number(pref("quickSwitchScale")) || 1.75 : 1;
  row.layer().call("setZPosition:", big ? 3 : 2);
  animate(0.2, 2, () => row.call("setTransform:", [scale, 0, 0, scale, 0, 0]));
}
// The finger that holds the handle also picks: over the list it chooses an app, beside it it carries that app along.
function slideMenu(recognizer) {
  const p = recognizer.call("locationInView:", ui.backdrop), m = menu;
  const beside = left() ? p[0] > m.x + HANDLE[0] : p[0] < m.x;
  if (!beside) {
    const i = Math.floor((p[1] - m.y) / ROW), row = m.rows[i] ? i : -1;
    if (m.icon) dropIcon();
    else if (row === m.row) return;
    zoom(m.row, false); m.row = row; zoom(row, true);
    if (row >= 0) tick();
    return;
  }
  if (m.row < 0) return;
  if (!m.icon) {
    zoom(m.row, false);
    m.icon = make("UIImageView").call("initWithFrame:", [p[0] - 40, p[1] - 40, 80, 80]);
    m.icon.setImage_(iconOf(m.apps[m.row]));
    m.icon.setContentMode_(1);
    m.icon.call("setTransform:", [0.01, 0, 0, 0.01, 0, 0]);
    ui.backdrop.addSubview_(m.icon);
    animate(0.2, 0, () => m.icon.call("setTransform:", [1, 0, 0, 1, 0, 0]));
  }
  m.icon.call("setCenter:", p);
  const over = Math.abs(p[0] - W / 2) <= BOX / 2 && Math.abs(p[1] - H / 2) <= BOX / 2;
  if (over !== m.over) overBox(over);
}
function overBox(over) {
  menu.over = over;
  ui.hint.setText_(over ? "Open " + appName(menu.apps[menu.row]) : HINT);
  const s = over ? 1.3 : 1;
  animate(0.3, 0, () => ui.box.call("setTransform:", [s, 0, 0, s, 0, 0]));
}
function dropIcon() {
  const icon = menu.icon; menu.icon = null;
  if (menu.over) overBox(false);
  animate(0.2, 0, () => icon.call("setTransform:", [0.01, 0, 0, 0.01, 0, 0]));
  after(0.22, () => icon.removeFromSuperview());
}
function endMenu() {
  if (!menu) return;
  if (menu.icon) dropIcon();
  const view = menu.view; menu = null;
  animate(0.3, 0, () => { [view, ui.box, ui.hint].forEach(v => v.call("setAlpha:", 0)); if (!open) ui.backdrop.call("setAlpha:", 0); });
  after(0.32, () => { view.removeFromSuperview(); settle(); });
}
function letGo() {
  const app = menu.apps[menu.row], carried = !!menu.icon, over = menu.over;
  endMenu();
  startIdle();
  if (!app) return;
  const sb = cls("UIApplication").sharedApplication();
  if (carried) { if (over) sb.call("launchApplicationWithIdentifier:suspended:", app, false); return; }
  pin(app);
  // The app on screen can't be pulled over itself: put it on the handle and go home.
  if (app === frontApp) sb.call("_simulateHomeButtonPressWithCompletion:", null); else show();
}

// ---- window ----
function placeHandle(y) {
  const height = H * travel() / W;
  handleY = clamp(y, (H - height) / 2, (H + height) / 2 - HANDLE[1]);
  shownY = placeFor(handleY);
  const l = left(), x = (l ? travel() - 30 : 0) + (nubbed ? (l ? -40 : 40) : 0);
  ui.handle.call("setFrame:", [x, shownY, HANDLE[0], HANDLE[1]]);
}
// Above the keyboard while there is one. The handle's own place stays as it is, and it goes back there after.
const ABOVE = 10;
const placeFor = y => keyTop === null || !pref("aboveKeyboard") ? y : Math.max(60, Math.min(y, keyTop - HANDLE[1] - ABOVE));
function settle() {
  if (!ui || open || menu || drag || placeFor(handleY) === shownY) return;
  animate(0.25, 2, () => placeHandle(handleY));
}
// The keyboard arbiter runs in SpringBoard and is told about the keyboard of every app. The app switcher gets a frame for
// some of them too. A keyboard that floats or has only its bar left is nothing to avoid.
const heard = {};
function keyboardAt(source, up, frame) {
  const [, , w, h] = frame || [0, 0, 0, 0];
  if (!heard[source]) { heard[source] = true; log("PullOver Pro: keyboard from the", source + ",", up ? "up" : "down", (frame || []).map(Math.round).join(" ")); }
  if (!ui || !on || !pref("aboveKeyboard")) return;
  keyTop = up && !landscape && w >= W - 1 && h > 100 && h < H - 100 ? H - h : null;
  settle();
}
hook("_UIKeyboardArbiterClientInputDestination", "_didHandleKeyboardClientChange:shouldConsiderSnapshottingKeyboard:isLocalEvent:", (self, orig, info) => {
  const handled = orig();
  try { if (info) keyboardAt("arbiter", !!info.keyboardOnScreen() && !info.isFloating(), info.keyboardPosition()); } catch (e) { log("PullOver Pro: keyboard", String(e)); }
  return handled;
});
hook("SBFluidSwitcherViewController", "_handleKeyboardFrameWillChange:", (self, orig, note) => {
  orig();
  try {
    const value = note.call("valueForKeyPath:", "userInfo.UIKeyboardFrameEndUserInfoKey"), frame = !value || Array.isArray(value) ? value : value.CGRectValue();
    if (frame) keyboardAt("switcher", frame[1] < H - 100 && frame[1] + frame[3] >= H - 1, frame);
  } catch (e) { log("PullOver Pro: keyboard", String(e)); }
});
function shapeHandle() {                    // for this side and state
  const l = left(), inset = nubbed ? 5 : 14;
  placeHandle(handleY);
  ui.blur.layer().call("setCornerRadius:", nubbed ? 6 : HANDLE[1] / 2);
  ui.icon.call("setFrame:", [l ? HANDLE[0] - 24 - inset : inset, 5, 24, 24]);
}
function shadow(view) {
  const layer = view.layer();
  layer.call("setCornerRadius:", HANDLE[1] / 2);
  layer.call("setShadowOpacity:", 0.4);
  layer.call("setShadowRadius:", 4);
  layer.call("setShadowOffset:", [0, 0]);
}
function layout() {                         // sizes and sides, again when a setting changes
  const l = left(), height = H * travel() / W;
  ui.slider.call("setTransform:", [1, 0, 0, 1, 0, 0]);
  ui.slider.call("setFrame:", [l ? -travel() : travel(), 0, W, H]);
  ui.content.call("setFrame:", [l ? 0 : MARGIN, (H - height) / 2, travel(), height]);
  ui.spinner.call("setCenter:", [travel() / 2, height / 2]);
  ui.symbol.call("setFrame:", [travel() / 2 - 60, height / 2 - 120, 120, 120]);
  ui.message.call("setFrame:", [16, height / 2 + 20, travel() - 32, 80]);
  ui.blur.setEffect_(cls("UIBlurEffect").call("effectWithStyle:", pref("darkHandle") ? 2 : 4));     // dark, regular
  nubbed = !!Number(state.call("objectForKey:", "nubbed") || 0);
  shapeHandle();
}
const locked = () => shared("SBLockScreenManager").isUILocked();
function updateVisibility(isLocked) {
  if (!ui) return;
  const hide = !on || isLocked || (landscape && !!pref("hideInLandscape"));
  if (hide && (open || menu)) close();
  if (hide && keyTop !== null) { keyTop = null; placeHandle(handleY); }
  if (ui.hidden !== hide) { ui.hidden = hide; ui.window.setHidden_(hide); }
}
// Where a QuickSwitch app is dropped to open it full screen. The box is a picture because Core Graphics colors and
// paths can't be kept from a script: SpringBoard frees them before they are used.
function dropBox() {
  const data = make("NSData").call("initWithBase64EncodedString:options:", BOX_PICTURE, 0);
  ui.box = make("UIImageView").call("initWithFrame:", [(W - BOX) / 2, (H - BOX) / 2, BOX, BOX]);
  ui.box.setImage_(cls("UIImage").call("imageWithData:", data));
  ui.hint = make("UILabel").call("initWithFrame:", [(W - 200) / 2, (H + BOX) / 2 + 16, 200, 44]);
  ui.hint.setTextColor_(color("whiteColor"));
  ui.hint.setTextAlignment_(1);                               // center
  ui.hint.setNumberOfLines_(2);
  [ui.box, ui.hint].forEach(v => { v.call("setAlpha:", 0); ui.backdrop.addSubview_(v); });
}
function gesture(kind, name, view) {
  const g = make(kind).call("initWithTarget:action:", ui.target, ACTION);
  g.setName_(name);
  view.addGestureRecognizer_(g);
  return g;
}
function build() {
  if (ui) return;
  const app = cls("UIApplication").sharedApplication(), scene = app.windowSceneManager().embeddedDisplayWindowScene();
  if (!scene) return log("no window scene");
  const size = scene.screen().bounds();
  W = Math.min(size[2], size[3]); H = Math.max(size[2], size[3]);
  state = make("NSUserDefaults").call("initWithSuiteName:", "com.johndie.pullover.jinsb");

  // Touches that hit nothing of ours go to what is below: both classes are made for that.
  const window = make("SBFTouchPassThroughWindow").call("initWithWindowScene:role:debugName:", scene, null, "PullOver");
  ui = { window, scene, hidden: true, target: make(TARGET) };
  window.setHidden_(true);
  window.call("setFrame:", [0, 0, W, H]);
  window.call("setWindowLevel:", 1999);                       // below alerts
  window.setBackgroundColor_(color("clearColor"));
  whenGone(window, "setHidden:", 1);

  ui.backdrop = make("UIView").call("initWithFrame:", [0, 0, W, H]);
  ui.backdrop.setBackgroundColor_(color("blackColor").call("colorWithAlphaComponent:", 0.5));
  ui.backdrop.call("setAlpha:", 0);
  gesture("UITapGestureRecognizer", "backdrop", ui.backdrop);
  window.addSubview_(ui.backdrop);
  dropBox();

  ui.slider = make("SBFTouchPassThroughView").call("initWithFrame:", [0, 0, W, H]);
  window.addSubview_(ui.slider);

  ui.content = make("UIView").call("initWithFrame:", [0, 0, 0, 0]);
  ui.content.setBackgroundColor_(color("secondarySystemBackgroundColor"));
  ui.content.layer().call("setCornerRadius:", 12);
  ui.content.setClipsToBounds_(true);
  ui.slider.addSubview_(ui.content);
  ui.spinner = make("UIActivityIndicatorView").call("initWithActivityIndicatorStyle:", 101);      // large
  ui.content.addSubview_(ui.spinner);
  ui.message = make("UILabel").call("initWithFrame:", [0, 0, 0, 0]);
  ui.symbol = make("UIImageView").call("initWithImage:", cls("UIImage").call("systemImageNamed:", "rectangle.on.rectangle.slash"));
  ui.symbol.setTintColor_(color("secondaryLabelColor"));
  ui.symbol.setContentMode_(1);
  ui.symbol.setHidden_(true);
  ui.content.addSubview_(ui.symbol);
  ui.message.setNumberOfLines_(3);
  ui.message.setTextAlignment_(1);                            // center
  ui.message.setHidden_(true);
  ui.content.addSubview_(ui.message);

  ui.handle = make("UIView").call("initWithFrame:", [0, 0, HANDLE[0], HANDLE[1]]);
  ui.handle.setBackgroundColor_(color("whiteColor").call("colorWithAlphaComponent:", 0.1));
  shadow(ui.handle);
  ui.handle.setIsAccessibilityElement_(true);
  ui.handle.setAccessibilityLabel_("PullOver");
  ui.handle.setAccessibilityTraits_(1);                       // button
  ui.blur = make("UIVisualEffectView").call("initWithEffect:", null);
  ui.blur.call("setFrame:", [0, 0, HANDLE[0], HANDLE[1]]);
  ui.blur.setUserInteractionEnabled_(false);
  ui.blur.setClipsToBounds_(true);
  ui.handle.addSubview_(ui.blur);
  ui.icon = make("UIImageView").call("initWithFrame:", [14, 5, 24, 24]);
  ui.icon.setContentMode_(1);
  ui.handle.addSubview_(ui.icon);
  ui.slider.call("insertSubview:belowSubview:", ui.handle, ui.content);
  ui.haptic = make("UIImpactFeedbackGenerator").call("initWithStyle:", 1);
  gesture("UITapGestureRecognizer", "tap", ui.handle);
  gesture("UIPanGestureRecognizer", "pan", ui.handle);
  gesture("UILongPressGestureRecognizer", "hold", ui.handle).call("setMinimumPressDuration:", 0.3);

  handleY = Number(state.call("objectForKey:", "handleY")) || H * 0.6;
  layout();
  pin(state.call("stringForKey:", "pinned") || "com.apple.MobileSMS");
  landscape = app.activeInterfaceOrientation() >= 3;
  updateVisibility(locked());
  startIdle();
  log("PullOver Pro", VERSION, "ready, screen", W + " x " + H);
}

// ---- gestures ----
// A script can't make a class, so the recognizers call a method of one SpringBoard already has. The object is only
// ever a target. The recognizer's name says which gesture it is, and iOS's own Camera Control passes through.
const TARGET = "SBCaptureHardwareButton", ACTION = "_captureButtonGestureRecognizerAction:";
hook(TARGET, ACTION, (self, orig, recognizer) => {
  const name = drag ? "pan" : recognizer.name();              // a drag asks for as little as it can
  if (!["tap", "pan", "hold", "backdrop"].includes(name)) return orig();
  // An error must end here: jinsb would hand the recognizer to iOS's own method, which takes SpringBoard down with it.
  try { gestured(name, recognizer); } catch (e) { log(name, String(e)); }
});
function gestured(name, recognizer) {
  if (name === "tap") { if (open) close(); else show(); }
  else if (name === "pan") panned(recognizer);
  else if (name === "hold") held(recognizer);
  else if (name === "backdrop") close();
}
function held(recognizer) {
  const step = recognizer.state();
  if (step === 1) showMenu();
  else if (!menu) return;
  else if (step === 2) slideMenu(recognizer);
  else if (step === 3) letGo();
  else { endMenu(); startIdle(); }
}
// Sideways pulls the app over or pushes it back, up and down moves the handle. The first movement decides.
function panned(recognizer) {
  const step = recognizer.state();
  if (!drag) {
    if (step !== 1) return true;
    const speed = recognizer.call("velocityInView:", ui.window);
    const sideways = open || Math.abs(speed[0]) > Math.abs(speed[1]);
    idleId++;
    endMenu();
    drag = { sideways, y: shownY };
    return true;
  }
  const ended = step === 3, cancelled = step > 3;
  const moved = recognizer.call("translationInView:", ui.window);
  if (!drag.sideways) {
    placeHandle(drag.y + moved[1]);
    if (ended || cancelled) { drag = null; state.call("setObject:forKey:", handleY, "handleY"); startIdle(); }
    return true;
  }
  const toward = left() ? 1 : -1, pulled = moved[0] * toward, progress = clamp((open ? 1 : 0) + pulled / travel(), 0, 1);
  if (!open && pulled < -8) setNubbed(true); else if (pulled > 0) setNubbed(false);
  if (!ended && !cancelled) {
    move(progress);
    if (!open && !drag.loading && pulled > 8) {               // ready by the time it is let go
      drag.loading = true;
      after(0.01, () => { if (open || drag) beginHosting(); });                 // not in here, the drag would stutter
    }
    return true;
  }
  drag = null;
  const speed = recognizer.call("velocityInView:", ui.window)[0] * toward;
  if (cancelled ? open : Math.abs(speed) > 300 ? speed > 0 : progress > 0.5) show(); else close();
  return true;
}

// ---- when to close ----
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); if (ui) updateVisibility(self.lockState() !== 0); });
// SBWallpaperController is told about every rotation.
hook("SBWallpaperController", "activeInterfaceOrientationDidChangeToOrientation:willAnimateWithDuration:fromOrientation:", (self, orig, to) => {
  orig();
  landscape = to >= 3;
  if (ui) updateVisibility(locked());
});
// As the trip home starts, together with iOS's own animation. unlockedEnvironmentMode 1 = Home Screen.
hook("SBFluidSwitcherViewController", "layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:", (self, orig, coordinator, context) => {
  orig();
  if (!open || !pref("closeOnHome")) return;
  const mode = state => has(state, "unlockedEnvironmentMode") ? state.unlockedEnvironmentMode() : 0;
  const to = mode(context.toLayoutState());
  if (to === 1) return close();
  const from = mode(context.fromLayoutState());
  if (from > 1 && to > 1 && from !== to) close();             // between an app and the App Switcher
});
hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  orig();
  frontApp = has(display, "bundleIdentifier") ? display.bundleIdentifier() : null;
  if (!open) return;
  if (frontApp === pinned || (!frontApp && pref("closeOnHome"))) return close();
  if (frontApp) return;
  // Going home sends every app to the background, the pulled-over one too: attach it again.
  after(0.5, () => { if (open) { stopHosting(); beginHosting(); } });
});
hook("SBControlCenterController", "_willPresent", (self, orig) => { if (open || menu) close(); orig(); });
hook("SBCoverSheetPresentationManager", "_prepareForPresentationTransitionForUserGesture:", (self, orig) => { if (open || menu) close(); orig(); });
hook("SBApplication", "_didExitWithContext:", (self, orig) => { orig(); if (open && hosted && self.bundleIdentifier() === pinned) close(); });

function refresh() { if (!ui) return; favorites = null; closeNow(); layout(); updateVisibility(locked()); if (on) startIdle(); }
onPrefs(refresh);
onSwitch(value => { on = !!value; refresh(); });
after(1, build);

// The box of the original with its rocket, 300 x 300.
const BOX_PICTURE = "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";
