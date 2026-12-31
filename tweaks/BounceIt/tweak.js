// Bounce It! for jinsb, iOS 27: apps bounce as they open and close.
// Original by Jake James. This version is written from scratch.
//
// SpringBoard keeps its springs in one settings object, so they are written once and nothing runs during an
// animation. The app switcher keeps its own springs: with a bounce its cards wander while you drag them.

const VERSION = "1.0.1";
const SETTINGS = "SBFluidSwitcherAnimationSettings";
const PLACES = ["TopRow", "BottomRow", "SmallWidget", "MediumWidget", "LargeWidget"];
const zoomDown = part => PLACES.map(place => "homeGesture" + place + "ZoomDown" + part + "Settings");
const BOUNCE = [
  "zoomUpSettings", "slideUpSettings", "dosidoSettings", "homeGestureCenterRowZoomUpSettings", "homeGestureEdgeRowZoomUpSettings",
  "genieFullScreenCenterRowZoomUpSettings", "genieFullScreenEdgeRowZoomUpSettings", ...zoomDown("Position"),
  "homeScreenScaleSettings", "coverSheetFlyInScaleSettings", "bannerUnfurlSettings", "siriSwipeDismissalSettings",
];
// These move an app and shrink it with one spring. An app is over ten times as tall as its icon, so a real bounce takes
// the size below zero and the icon shrinks to a dot. At 0.8 it goes 1.5 % too far, which is about 13 points.
const SHRINK = ["iconZoomDownSettings", "centerZoomSettings"], SHRINK_DAMPING = 0.8;
// The size of an app that is swiped away has springs of its own, and the wallpaper would show its edges. They stay stock,
// and are written because 1.0.0 changed them.
const STOCK = [...zoomDown("Layout"), ...zoomDown("Scale"), "wallpaperScaleSettings"];
const SPRINGS = [...BOUNCE, ...SHRINK, ...STOCK];

let springs = null, on = true;                                // [{ name, spring, stock }]
function find() {
  const settings = cls("SBAppSwitcherDomain").rootSettings().animationSettings();
  // The stock values come from a new object: the live one may still hold values of an earlier run of jinsb.
  const fresh = cls(SETTINGS).alloc().initWithDefaultValues();
  springs = [];
  for (const name of SPRINGS) {
    if (!settings.call("respondsToSelector:", name)) { log("no", name); continue; }
    const spring = settings.call(name), original = fresh.call(name);
    if (spring && original) springs.push({ name, spring, stock: original.dampingRatio() });
  }
}
function apply() {
  if (!springs) return;
  const damping = Number(pref("damping")) || 0.6;
  for (const { name, spring, stock } of springs) {
    const wanted = !on || STOCK.includes(name) ? stock : SHRINK.includes(name) ? Math.max(damping, SHRINK_DAMPING) : damping;
    spring.call("setDampingRatio:", Math.min(stock, wanted));
  }
}
onPrefs(apply);
onSwitch(value => { on = !!value; apply(); });
after(1, () => { find(); apply(); log("Bounce It!", VERSION, "ready,", springs.length, "springs"); });
