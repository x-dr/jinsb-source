// node tests/FaceSkip.test.js: runs the built script from source.json against a fake lock screen.
const fs = require("fs"), path = require("path"), assert = require("assert");
const sourcePath = process.argv[2] || path.join(__dirname, "..", "source.json");
const pkg = JSON.parse(fs.readFileSync(sourcePath, "utf8")).packages.find(p => p.id === "com.johndie.faceskip");

function world(prefs = {}, state = {}) {
  const w = { prefs: { notifications: true, media: true, flashlight: false, speed: 1.5, ...prefs } };
  const settings = scale => { const v = {}, target = { call: (s, a) => { if (s.startsWith("set")) { v[s[3].toLowerCase() + s.slice(4, -1)] = a; return; } return s in v ? v[s] : v[s] = 0.4 * scale; } }; return { v, target }; };
  const slide = settings(2), icons = settings(2), freshSlide = settings(1), freshIcons = settings(1);
  slide.target.flyInSettings = () => icons.target; freshSlide.target.flyInSettings = () => freshIcons.target;
  w.slide = slide.v; w.icons = icons.v;
  const classes = {
    UIApplication: { sharedApplication: () => ({ windowSceneManager: () => ({ embeddedDisplayWindowScene: () => ({ ambientPresentationController: () => ({ isPresented: () => !!state.standby }) }) }) }) },
    SBMediaController: { sharedInstance: () => ({ isPlaying: () => !!state.playing }) },
    SBUIFlashlightController: { sharedInstance: () => ({ level: () => state.light || 0 }) },
    CSLockScreenDomain: { rootSettings: () => ({ coverSheetTransitionsSettings: () => slide.target }) },
    CSCoverSheetTransitionsSettings: { alloc: () => ({ initWithDefaultValues: () => freshSlide.target }) },
  };
  const manager = { coverSheetViewController: () => state.noScreen ? null : {
    isMainPageVisible: () => !state.camera, isShowingMediaControls: () => !!state.controls,
    mainPageContentViewController: () => ({ combinedListViewController: () => ({ call: (s, k) => { assert.equal(s + k, "valueForKey:_structuredListViewController"); return { hasVisibleContent: () => !!state.notes }; } }) }),
  } };
  const env = { cls: n => { assert(classes[n], n); return classes[n]; }, pref: k => w.prefs[k], log: () => {}, onPrefs: f => { w.changed = f; }, onSwitch: f => { w.turn = f; }, after: (s, f) => { w.start = f; },
    hook: (c, s, f) => { assert.equal(c + s, "SBLockScreenManagerbiometricAuthenticationCoordinator:requestsUnlockWithIntent:"); w.hook = f; } };
  new Function(...Object.keys(env), pkg.script)(...Object.values(env));
  w.match = (intent = 2) => { const calls = []; const got = w.hook(manager, (...a) => { calls.push(a); return true; }, "c", intent); assert.equal(got, true); assert.equal(calls.length, 1); return calls[0].length ? calls[0][1] : intent; };
  return w;
}
assert.equal(world().match(), 3);
for (const other of [0, 1, 3, 4]) assert.equal(world().match(other), other);           // anything else is left alone
for (const state of [{ standby: true }, { noScreen: true }, { camera: true }, { notes: true }, { playing: true }, { controls: true }]) assert.equal(world({}, state).match(), 2, JSON.stringify(state));
assert.equal(world({ notifications: false }, { notes: true }).match(), 3);
assert.equal(world({ media: false }, { playing: true, controls: true }).match(), 3);
assert.equal(world({}, { light: 2 }).match(), 3);
assert.equal(world({ flashlight: true }, { light: 2 }).match(), 2);
const near = (a, b) => assert(Math.abs(a - b) < 1e-9, a + " is not " + b);
const w = world({ speed: 2 }); w.changed(); w.turn(true);     // before the start: nothing to do yet
w.start(); near(w.slide.response, 0.2); near(w.icons.iconFlyAlphaResponse, 0.2); near(w.icons.iconsFlyInTension, 1.6); near(w.icons.iconsFlyInFriction, 0.8);
w.prefs.speed = 99; w.changed(); near(w.slide.response, 0.4 / 3);
w.prefs.speed = 1; w.changed(); near(w.slide.response, 0.4); near(w.icons.iconsFlyInTension, 0.4);
w.prefs.speed = 3; w.changed(); w.turn(false); near(w.slide.response, 0.4); near(w.icons.iconsFlyInFriction, 0.4);
console.log("FaceSkip passed");
