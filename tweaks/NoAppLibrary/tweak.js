// No App Library for jinsb, iOS 27: the Home Screen ends with its last page.
const VERSION = "1.0.0";
const none = always("SBRootFolderView", "trailingCustomPageCount", 0);
const root = () => cls("SBIconController").sharedInstance().iconManager().rootFolderController();
function refresh() {
  const controller = root(), view = controller.rootFolderView();
  const last = Number(view.iconListViewCount()) + Number(view.leadingCustomPageCount()) - 1;
  if (Number(view.currentPageIndex()) > last) controller.call("setCurrentPageIndex:animated:", last, false);
  view.call("_updatePageControlNumberOfPages");
  view.setNeedsLayout();
  view.layoutIfNeeded();
}
onSwitch(on => { none(!!on); refresh(); });
after(0.5, () => { refresh(); log("No App Library", VERSION, "ready"); });
