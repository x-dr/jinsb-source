// No Home Bar for jinsb, iOS 27: hides the home indicator. The swipe up gesture is not part of the bar and still works.
//
// SpringBoard keeps a list of reasons to hide each bar and asks it on every update, so the tweak adds a reason of its
// own. The Lock Screen has a separate bar, which is hidden as a view.
const VERSION = "1.1.0";
const REASON = "com.johndie.nohomebar";
const setHidden = (bar, hidden) => bar.call("setHidden:forReason:withAnimationSettings:", hidden, REASON, null);
let on = true;
const LOCK = "CSHomeAffordanceView", CONTROLLER = "CSHomeAffordanceViewController";
function applyAll() {
  const bars = views("SBHomeGrabberView"), lock = views(LOCK);
  for (const bar of bars) setHidden(bar, on);
  for (const bar of lock) bar.setHidden_(on);
  return `${bars.length} bars and ${lock.length} on the Lock Screen`;
}
function hideLock(self) { const bar = self.call("homeAffordanceView"); if (bar) bar.setHidden_(on); }

hook("SBHomeGrabberView", "didMoveToWindow", (self, orig) => { orig(); setHidden(self, on); });      // every app has a new bar
hook(CONTROLLER, "viewDidLoad", (self, orig) => { orig(); hideLock(self); });
hook(CONTROLLER, "viewDidAppear:", (self, orig) => { orig(); hideLock(self); });
onSwitch(value => { on = !!value; applyAll(); });
after(1, () => log("No Home Bar", VERSION, "ready,", "hidden:", applyAll()));
