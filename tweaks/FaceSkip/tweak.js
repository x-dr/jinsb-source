// FaceSkip for jinsb, iOS 27: a Face ID match goes straight to the Home Screen or the app that was open.

const VERSION = "1.0.0";
const AUTHENTICATE = 2, DISMISS = 3;        // what SpringBoard is asked for after a match: only unlock, or leave the Lock Screen too
const app = () => cls("UIApplication").sharedApplication();

function reasonToStay(manager) {
  const ambient = app().windowSceneManager().embeddedDisplayWindowScene().ambientPresentationController();
  if (ambient && ambient.isPresented()) return "StandBy";
  const screen = manager.coverSheetViewController();
  if (!screen || !screen.isMainPageVisible()) return "not on the main page";
  if (pref("notifications")) {
    const page = screen.mainPageContentViewController(), combined = page && page.combinedListViewController();
    const list = combined && combined.call("valueForKey:", "_structuredListViewController");
    if (list && list.hasVisibleContent()) return "notifications";
  }
  if (pref("media") && (screen.isShowingMediaControls() || cls("SBMediaController").sharedInstance().isPlaying())) return "media";
  if (pref("flashlight") && Number(cls("SBUIFlashlightController").sharedInstance().level()) > 0) return "flashlight";
  return null;
}
// SpringBoard turns DISMISS back into AUTHENTICATE when the Lock Screen is not visible.
hook("SBLockScreenManager", "biometricAuthenticationCoordinator:requestsUnlockWithIntent:", (self, orig, coordinator, intent) => {
  if (Number(intent) !== AUTHENTICATE) return orig();
  const stay = reasonToStay(self);
  log(stay ? "stays: " + stay : "opens");
  return stay ? orig() : orig(coordinator, DISMISS);
});

// The springs of the Lock Screen as it leaves and of the icons as they arrive. They are written once, and nothing runs
// during the animation. A response is a duration, tension grows with the square of the speed.
const SLIDE = [["response", -1]];
const ICONS = [["iconsFlyInResponse", -1], ["iconFlyZResponse", -1], ["iconFlyAlphaResponse", -1], ["iconsFlyInTension", 2], ["iconsFlyInFriction", 1]];
const setter = name => "set" + name[0].toUpperCase() + name.slice(1) + ":";
let values = null, on = true;                                 // [{ target, name, power, stock }]
function find() {
  const live = cls("CSLockScreenDomain").rootSettings().coverSheetTransitionsSettings();
  // The stock values come from a new object: the live one may still hold values of an earlier run of jinsb.
  const fresh = cls("CSCoverSheetTransitionsSettings").alloc().initWithDefaultValues();
  values = [];
  for (const [target, stock, names] of [[live, fresh, SLIDE], [live.flyInSettings(), fresh.flyInSettings(), ICONS]]) {
    if (target && stock) for (const [name, power] of names) values.push({ target, name, power, stock: Number(stock.call(name)) });
  }
}
function apply() {
  if (!values) return;
  const speed = on ? Math.min(3, Math.max(1, Number(pref("speed")) || 1.5)) : 1;
  for (const { target, name, power, stock } of values) if (stock > 0) target.call(setter(name), stock * Math.pow(speed, power));
}
onPrefs(apply);
onSwitch(value => { on = !!value; apply(); });
after(1, () => { find(); apply(); log("FaceSkip", VERSION, "ready,", values.map(v => v.name + " " + v.stock).join(", ")); });
