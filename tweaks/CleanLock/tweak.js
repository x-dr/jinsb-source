// CleanLock for jinsb, iOS 27: hides the flashlight and camera buttons, the time, the date and the status bar of the
// Lock Screen, each with its own switch.
const VERSION = "1.1.1";
let on = true;
const hides = key => on && !!pref(key);

// ---- the buttons ----
// iOS can hide these buttons itself: refreshSupportedButtons hides them when _hidesButtonsForWidgetControls says yes,
// and shows them again when it says no.
const BUTTONS = "CSQuickActionsView";
const turn = always(BUTTONS, "_hidesButtonsForWidgetControls", 1);
hook("CSQuickActionsViewController", "viewWillAppear:", (self, orig) => {
  orig();
  const view = self.quickActionsViewIfLoaded();
  if (view) view.refreshSupportedButtons();
});
function refreshButtons() {
  turn(hides("buttons"));
  const all = views(BUTTONS);
  for (const view of all) view.refreshSupportedButtons();
  return all.length;
}

// ---- the time and the date ----
// iOS sets how much of each is visible whenever the Lock Screen changes. The clock itself can be made later than its view.
const CLOCK = "SBFLockScreenDateView";
hook(CLOCK, "setTimeAlpha:subtitleAlpha:", (self, orig, time, date) =>
  hides("time") || hides("date") ? orig(hides("time") ? 0 : time, hides("date") ? 0 : date) : orig());
hook(CLOCK, "setProminentDisplayViewController:", (self, orig) => {
  orig();
  if (hides("time") || hides("date")) self.call("_updateLabelAlpha");
});
function refreshClock() {
  const all = views(CLOCK);
  for (const view of all) { view.call("setTimeAlpha:subtitleAlpha:", hides("time") ? 0 : 1, hides("date") ? 0 : 1); view.call("_updateLabelAlpha"); }
  return all.length;
}
hook("CSCoverSheetView", "setDateView:", (self, orig, view) => {
  orig();
  if (view && (hides("time") || hides("date"))) view.call("setTimeAlpha:subtitleAlpha:", hides("time") ? 0 : 1, hides("date") ? 0 : 1);
});

// ---- the status bar ----
// iOS forgets the alpha between sleep and wake, so the bar is also hidden the way iOS does it, for a reason of our own,
// from locking to unlocking. On waking iOS shows a stand-in for the bar, which is a view of its own.
hook("SBDashBoardStatusBarController", "setStatusBarAlpha:style:legibilitySettings:", (self, orig, alpha, style, settings) =>
  hides("status") ? orig(0, style, settings) : orig());
const manager = () => cls("SBLockScreenManager").sharedInstance();
let held = false;
function hold(sheet, wanted) {
  if (wanted === held || !sheet) return;
  sheet.coverSheetContext().statusBarController().call("setStatusBarHidden:forReason:", wanted, "CleanLock");
  held = wanted;
}
function guarded(run) { try { run(); } catch (e) { log("CleanLock: status bar", String(e)); } }
const SHEET = "CSCoverSheetViewController";
function standIn(sheet) {
  const view = sheet.coverSheetView(), bar = view && view.fakeStatusBar();
  if (bar) bar.setHidden_(hides("status"));
}
hook(SHEET, "updateStatusBarForLockScreenComeback", (self, orig) => {
  guarded(() => { if (hides("status") && manager().isUILocked()) hold(self, true); });
  orig();
});
hook(SHEET, "updateStatusBarForLockScreenTeardown", (self, orig) => {
  guarded(() => hold(self, false));
  orig();
});
hook(SHEET, "_setFakeStatusBarEnabled:", (self, orig) => {
  orig();
  guarded(() => standIn(self));
});
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => {
  orig();
  if (held || hides("status")) guarded(() => hold(manager().coverSheetViewController(), hides("status") && self.lockState() !== 0));      // never hidden in apps
});
function refreshBar() {
  guarded(() => {
    const sheet = manager().coverSheetViewController(), locked = manager().isUILocked();
    if (!sheet) return;
    hold(sheet, locked && hides("status"));
    standIn(sheet);
    if (locked) sheet.call("_updateStatusBar");
  });
}

function refresh() {
  const buttons = refreshButtons(), clocks = refreshClock();
  refreshBar();
  return `${buttons} views refreshed, ${clocks} clocks`;
}
onPrefs(refresh);
onSwitch(value => { on = !!value; refresh(); });
after(1, () => log("CleanLock", VERSION, "ready,", refresh()));
