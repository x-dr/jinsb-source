// No Dock Background for jinsb, iOS 27: the dock's icons without the glass behind them.
//
// The icons are inside the glass view, so hiding that view would hide them too. The glass is taken off it instead.
const VERSION = "1.0.0";
let on = true, dock = null;
const clear = view => { const glass = view.backgroundView(); if (glass && glass.sbh_hasGlass()) glass.sbh_removeGlass(); };
function safely(fn) { try { fn(); } catch (e) { log("No Dock Background:", String(e)); } }
// iOS puts the glass on when it makes a dock, also the ones for its animations, and again for dark mode and icon tints
const again = (self, orig) => { orig(); if (on) safely(() => clear(self)); };
hook("SBDockView", "_applyGlass", again);
hook("SBDockView", "_updateBackgroundUserInterfaceStyle", again);
onSwitch(value => { on = !!value; if (dock) safely(() => on ? clear(dock) : dock._applyGlass()); });
after(1, () => safely(() => {
  dock = cls("SBIconController").sharedInstance().iconManager().rootFolderController().rootFolderView().dockView();
  whenGone(dock, "_applyGlass", 0);
  if (on) clear(dock);
  log("No Dock Background", VERSION, "ready");
}));
