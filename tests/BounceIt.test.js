// node tests/BounceIt.test.js: runs the built script from source.json against fake springs.
const fs = require("fs"), path = require("path"), assert = require("assert");
const sourcePath = process.argv[2] || path.join(__dirname, "..", "source.json");
const pkg = JSON.parse(fs.readFileSync(sourcePath, "utf8")).packages.find(p => p.id === "com.johndie.bounceit");

function world({ missing, live = 0.9 } = {}) {
  const w = { damping: 0.46, asked: new Set() };
  const settings = value => { const made = {}; return { made, call: (s, a) => {
    if (s === "respondsToSelector:") return a !== missing;
    assert.notEqual(s, missing); w.asked.add(s);
    return made[s] = made[s] || { ratio: s === "wallpaperScaleSettings" ? 0.4 : value, dampingRatio() { return this.ratio; }, call(m, v) { assert.equal(m, "setDampingRatio:"); this.ratio = v; } };
  } }; };
  const current = w.live = settings(live), env = {
    cls: name => name === "SBAppSwitcherDomain" ? { rootSettings: () => ({ animationSettings: () => current }) } : { alloc: () => ({ initWithDefaultValues: () => settings(0.9) }) },
    pref: () => w.damping, onPrefs: f => { w.prefs = f; }, onSwitch: f => { w.turn = f; }, after: (s, f) => { w.start = f; }, log: () => {},
  };
  new Function(...Object.keys(env), pkg.script)(...Object.values(env));
  w.ratios = () => [...new Set(Object.values(current.made).map(s => s.ratio))].sort();
  return w;
}
const ratio = (w, name) => w.live.made[name + "Settings"].ratio, POSITION = "homeGestureTopRowZoomDownPosition";
const SIZES = ["TopRow", "BottomRow", "LargeWidget"].flatMap(p => ["Layout", "Scale"].map(k => "homeGesture" + p + "ZoomDown" + k));
let w = world();
w.prefs(); w.turn(true);                                      // before the start: nothing to do yet
w.start();
for (const name of [POSITION, "zoomUp", "homeGestureEdgeRowZoomUp"]) assert.equal(ratio(w, name), 0.46);
for (const name of SIZES) assert.equal(ratio(w, name), 0.9);  // the size of a swiped away app never bounces
for (const name of ["iconZoomDown", "centerZoom"]) assert.equal(ratio(w, name), 0.8);
assert.equal(ratio(w, "wallpaperScale"), 0.4);
w.damping = undefined; w.prefs(); assert.equal(ratio(w, POSITION), 0.6);
w.damping = 0.9; w.prefs(); assert.equal(ratio(w, "iconZoomDown"), 0.9);
w.damping = 0.4; w.prefs(); assert.equal(ratio(w, "iconZoomDown"), 0.8);
// Even with the lowest damping an app of 932 points stays bigger than half of its 68 point icon.
const z = ratio(w, "iconZoomDown"); assert(68 - (932 - 68) * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) > 34);
w.turn(false); assert.deepEqual(w.ratios(), [0.4, 0.9]);
w.turn(true); assert.equal(ratio(w, POSITION), 0.4);
assert(![...w.asked].some(s => /witcher|layoutSettings|swipeToKill|cardFlyIn/.test(s)));
w = world({ live: 0.46 }); w.start(); for (const name of SIZES) assert.equal(ratio(w, name), 0.9);        // left over from 1.0.0
w.turn(false); assert.deepEqual(w.ratios(), [0.4, 0.9]);
w = world({ missing: "slideUpSettings" }); w.start(); assert.equal(ratio(w, POSITION), 0.46);
console.log("Bounce It! passed");
