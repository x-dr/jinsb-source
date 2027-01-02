// node tests/AppData.test.js: the menu item, the swipe, the alerts, and what Clear Caches may touch.
const assert = require("assert"), { obj, view, load } = require("./fake");
const ROOT = "/private/var/mobile/Containers/Data/Application/12345678-1234-1234-1234-123456789ABC";
function make({ root = ROOT, running = false, readable = true, prefs } = {}) {
  const t = { alerts: [], pasted: null, urls: [], launched: [], front: "com.apple.Preferences", item: 42, badge: 3, removed: [], items: [] };
  const big = Array.from({ length: 300 }, (_, i) => "f" + i);
  t.tree = { [ROOT + "/Library/Caches"]: ["a", "dir", "link", "big", "stuck"], [ROOT + "/tmp"]: ["t"], [ROOT + "/Library/Caches/dir"]: ["x"], [ROOT + "/Library/Caches/big"]: big, "/elsewhere": ["keep"] };
  const files = obj("NSFileManager", { "contentsOfDirectoryAtPath:error:": p => readable ? (p.endsWith("/link") ? t.tree["/elsewhere"] : t.tree[p] || null) : null,
    "destinationOfSymbolicLinkAtPath:error:": p => p.endsWith("/link") ? "/elsewhere" : null, "removeItemAtPath:error:": p => p.endsWith("stuck") ? 0 : (t.removed.push(p), 1) });
  const app = obj("SBApplication", { processState: () => running ? obj("state", { isRunning: () => 1 }) : null, "setBadgeValue:": v => { t.badge = v; } });
  t.homeView = view("home", { "addGestureRecognizer:": g => { t.gesture = g; }, "hitTest:withEvent:": () => t.hit });
  const home = obj("home", { view: () => t.homeView, "presentViewController:animated:completion:": a => t.alerts.push(a) });
  const scene = obj("scene", { homeScreenController: () => obj("hsc", { homeScreenViewController: () => home }) });
  const UIApp = obj("SpringBoard", { windowSceneManager: () => obj("m", { embeddedDisplayWindowScene: () => scene }), "applicationOpenURL:": u => { t.urls.push(u); t.w.hooks["SpringBoard frontDisplayDidChange:"](null, () => {}, t.front ? obj("front", { bundleIdentifier: () => t.front }) : null); },
    "launchApplicationWithIdentifier:suspended:": id => t.launched.push(id) });
  const thing = name => ({ alloc: () => { const o = obj(name, { init: () => o, "initWithSystemImageName:": () => o, "initWithTarget:action:": () => o }); return o; } });
  t.w = load("com.johndie.appdata", { prefs, classes: { UIApplication: { sharedApplication: () => UIApp }, NSURL: { "URLWithString:": s => s },
    SBApplicationController: { sharedInstance: () => obj("c", { "applicationWithBundleIdentifier:": id => { app.known.id = id; app.wanted = id; return app; } }) },
    LSApplicationProxy: { "applicationProxyForIdentifier:": id => obj("proxy", { localizedName: () => "Test", shortVersionString: () => "1.2", itemID: () => t.item, bundleVersion: () => "77", staticDiskUsage: () => 5e6, minimumSystemVersion: () => "17.0", UIBackgroundModes: () => ["audio"],
      claimedURLSchemes: () => obj("set", { allObjects: () => ["test"] }), bundleURL: () => obj("url", { path: () => "/bundle/Test.app" }), groupContainerURLs: () => ({ "group.test": obj("url", { path: () => "/groups/1" }) }), dataContainerURL: () => root && obj("url", { path: () => root }) }) },
    NSByteCountFormatter: { "stringFromByteCount:countStyle:": n => n / 1e6 + " MB" }, NSFileManager: { defaultManager: () => files }, UIPasteboard: { generalPasteboard: () => obj("pb", { "setString:": s => { t.pasted = s; } }) },
    UIAlertAction: { "actionWithTitle:style:handler:": title => obj("action", { title: () => title }) },
    UIAlertController: { "alertControllerWithTitle:message:preferredStyle:": (title, message) => { const fields = [], a = obj("alert", { "addAction:": x => a.titles.push(x.title()), "addTextFieldWithConfigurationHandler:": () => fields.push(obj("field", {}, { text: "" })), textFields: () => fields }, { title, message }); a.titles = []; return a; } },
    SBSApplicationShortcutItem: thing("item"), SBSApplicationShortcutSystemIcon: thing("icon"), UISwipeGestureRecognizer: thing("swipe"), SBFloatingDockController: thing("target") } });
  t.w.run();
  t.last = () => t.alerts[t.alerts.length - 1];
  t.tap = title => { const a = t.last(); assert.ok(a.titles.includes(title), `${title} in ${a.titles}`); t.w.hooks["UIAlertController _invokeHandlersForAction:"](a, () => {}, obj("action", { title: () => title })); t.w.run(); };
  t.icon = id => obj("SBIconView", { applicationBundleIdentifierForShortcuts: () => id }, { superview: null });
  t.open = () => { t.hit = t.icon("app.test"); const g = t.gesture; g.known.view = () => t.homeView; g.known["locationInView:"] = () => [1, 1]; t.w.hooks["SBFloatingDockController _gestureRecognizerFailed:"](null, () => assert.fail("orig"), g); t.w.run(); };
  return t;
}
const LIST = "SBHomeScreenController iconManager:applicationShortcutItemsForIconView:", RUN = "SBHomeScreenController iconManager:shouldActivateApplicationShortcutItem:atIndex:forIconView:";
let t = make();
// the menu
const items = t.w.hooks[LIST](null, () => ["remove"], null, t.icon("app.test"));
assert.equal(items.length, 2);
assert.deepEqual(t.w.hooks[LIST](null, () => ["remove"], null, t.icon(null)), ["remove"], "folders and widgets");
assert.equal(t.w.hooks[RUN](null, () => assert.fail("iOS must not open the app"), null, items[1], 1, t.icon("app.test")), 0);
t.w.run(); assert.equal(t.last().state.title, "Test"); assert.ok(t.last().state.message.includes("app.test"));
assert.equal(t.w.hooks[RUN](null, () => 1, null, obj("other", { type: () => "com.apple.x" }), 0, null), 1);
t.tap("Copy Bundle ID"); assert.equal(t.pasted, "app.test");
// another alert's button is not ours
const n = t.alerts.length; t.w.hooks["UIAlertController _invokeHandlersForAction:"](obj("else"), () => {}, obj("a", { title: () => "OK" })); assert.equal(t.alerts.length, n);
// the badge
t.open(); t.tap("Edit Badge"); t.last().textFields()[0].state.text = "12"; t.tap("Set"); assert.equal(t.badge, 12);
t.open(); t.tap("Edit Badge"); t.tap("Set"); assert.equal(t.badge, null);
t.open(); t.tap("Edit Badge"); t.last().textFields()[0].state.text = "x"; t.badge = 5; t.tap("Cancel"); assert.equal(t.badge, 5);
// caches: asked first, only inside the two folders, links are not followed
t.open(); t.tap("Clear Caches"); assert.equal(t.removed.length, 0); t.tap("Cancel"); assert.equal(t.removed.length, 0);
t.open(); t.tap("Clear Caches"); t.tap("Clear");
assert.ok(t.removed.every(p => p.startsWith(ROOT + "/Library/Caches/") || p.startsWith(ROOT + "/tmp/")));
for (const p of ["/Library/Caches/a", "/Library/Caches/dir/x", "/Library/Caches/dir", "/Library/Caches/link", "/Library/Caches/big", "/tmp/t"]) assert.ok(t.removed.includes(ROOT + p), p);
assert.ok(!t.removed.some(p => p.includes("link/") || p.includes("big/"))); assert.ok(/kept 1/.test(t.last().state.message));
for (const [o, text] of [[{ root: "/private/var/mobile" }, /no data folder/], [{ root: ROOT + "/.." }, /no data folder/], [{ root: null }, /no data folder/], [{ running: true }, /Close the app/], [{ readable: false }, /doesn't let/]]) {
  t = make(o); t.open(); t.tap("Clear Caches"); t.tap("Clear"); assert.ok(text.test(t.last().state.message), t.last().state.message); assert.equal(t.removed.length, 0); }
// Settings, and off
t = make(); t.open(); t.tap("App Settings"); assert.equal(t.urls[0], "app-prefs:app.test"); assert.deepEqual(t.launched, []);
t.open(); t.tap("App Store Page"); assert.equal(t.urls[1], "itms-apps://apps.apple.com/app/id42");
t.front = null; t.open(); t.tap("iPhone Storage"); assert.equal(t.urls[2], "prefs:root=General&path=STORAGE_MGMT"); assert.deepEqual(t.launched, ["com.apple.Preferences"], "Settings opens at least");
t.item = null; t.open(); assert.ok(!t.last().titles.includes("App Store Page"), "not from the App Store");
// more info: every line that can be read; a missing one (sdkVersion here) hides nothing
t.tap("More Info"); const m = t.last().state.message;
for (const x of ["Build: 77", "App size: 5 MB", "Needs iOS: 17.0", "audio", "URL schemes: test", "/bundle/Test.app", ROOT, "group.test: /groups/1"]) assert.ok(m.includes(x), x + " in " + m);
t.tap("Copy Data Folder"); assert.equal(t.pasted, ROOT); t.open(); t.tap("More Info"); t.tap("Copy All"); assert.ok(t.pasted.startsWith("Test\napp.test\nBuild"));
assert.equal(t.gesture.state.enabled, true); t.w.set("swipe", false); assert.equal(t.gesture.state.enabled, false);
t.w.set("swipe", true); t.w.turn(false); assert.equal(t.gesture.state.enabled, false); assert.equal(t.w.hooks[LIST](null, () => ["remove"], null, t.icon("a")).length, 1);
console.log("AppData passed");
