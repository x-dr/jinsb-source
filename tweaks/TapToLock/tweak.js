// Tap to Lock for jinsb, iOS 27: double tap an empty spot on the Home Screen to lock.
const VERSION = "1.0.0";
// A recognizer needs an object to call. This one belongs to the iPad's menu bar, and the hook takes the call.
const TARGET = "SBMenuBarManager", ACTION = "_handleMenuBarActivationTapGesture:", NAME = "taptolock";
const BUSY = ["SBIconView", "SBDockView", "UIControl"];
const manager = () => cls("SBIconController").sharedInstance().iconManager();
let target = null, tap = null;

function empty(view, point) {                                 // not on an icon, a widget, the dock or a button
  let hit = view.call("hitTest:withEvent:", point, null);
  for (let i = 0; hit && i < 12; i++) {
    for (const name of BUSY) if (cls(name) && hit.isKindOfClass_(cls(name))) return false;
    hit = hit.superview();
  }
  return true;
}
hook(TARGET, ACTION, (self, orig, recognizer) => {
  if (!recognizer || String(recognizer.name()) !== NAME) return orig();
  try {
    const view = recognizer.view();
    if (manager().isEditing() || !empty(view, recognizer.locationInView_(view))) return;
    cls("UIApplication").sharedApplication().call("_simulateLockButtonPress");
  } catch (e) { log("Tap to Lock:", String(e)); }
});
after(1, () => {
  const view = manager().rootFolderController().rootFolderView();
  target = cls(TARGET).alloc();
  tap = cls("UITapGestureRecognizer").alloc().call("initWithTarget:action:", target, ACTION);
  tap.setName_(NAME);
  tap.setNumberOfTapsRequired_(2);
  tap.setCancelsTouchesInView_(false);
  tap.setDelaysTouchesEnded_(false);
  view.addGestureRecognizer_(tap);
  whenGone(tap, "setEnabled:", 0);
  log("Tap to Lock", VERSION, "ready");
});
onSwitch(on => { if (tap) tap.setEnabled_(!!on); });
