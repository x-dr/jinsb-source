// node tests/DottoPlus.test.js: iOS's own badge gets the values of a dot, whenever iOS makes or reuses one.
const assert = require("assert"), { obj, view, load } = require("./fake");
const colours = { "app.blue": [0.1, 0.3, 0.9], "app.green": [0.2, 0.8, 0.3], "app.grey": [0.5, 0.5, 0.5] };
const icon = (id, count = 3) => obj("SBApplicationIcon", { isFolderIcon: () => false, applicationBundleID: () => id, badgeValue: () => count });
const folder = icons => obj("SBFolderIcon", { isFolderIcon: () => true, badgeValue: () => 2, folder: () => obj("folder", { allIcons: () => obj("set", { allObjects: () => icons }) }) });
const classes = { UIImage: { "_applicationIconImageForBundleIdentifier:format:scale:": id => obj("image", { size: () => [60, 60] }, { id }) },
  PLKColorBoxes: { "colorBoxesForImage:": image => obj("boxes", { "averageColorInRect:": ([x, y]) => { const c = x >= 20 && x < 40 && y >= 20 && y < 40 ? colours[image.state.id] : [1, 1, 1];
    return obj("UIColor", {}, { description: c.every(v => v === c[0]) ? `UIExtendedGrayColorSpace ${c[0]} 1` : `UIExtendedSRGBColorSpace ${c.join(" ")} 1` }); } }) } };
const near = (got, want) => want.forEach((v, i) => assert.ok(Math.abs(got[i] - v) < 0.01, `${got} is not ${want}`));
let w, active = true;
// iOS's side: what a badge does with an icon, through the hooked methods while the tweak is on.
const run = (sel, badge, orig, ...args) => active ? w.hooks["SBIconBadgeView " + sel](badge, orig, ...args) : orig();
const newBadge = () => view("SBIconBadgeView", {}, { text: null, overrideBadgeBackgroundColor: null });
function configure(badge, i, animated = false) {
  run(animated ? "configureAnimatedForIcon:infoProvider:animator:" : "configureForIcon:infoProvider:", badge, () => {
    badge.state.text = run("accessoryTextForIcon:infoProvider:", badge, () => i.badgeValue() ? String(i.badgeValue()) : null, i, null);
    badge.state.size = run("intrinsicContentSizeForTextImage:", badge, () => [26, 26], "image");
  }, i, null, null);
  badge.state.center = run("accessoryCenterForIconBounds:", badge, () => [58, 2], [0, 0, 60, 60]);
}
const iconView = (i, badge = newBadge()) => { const v = view("SBIconView", { accessoryView: () => badge, "_updateAccessoryViewAnimated:": () => configure(badge, i) }); configureStock(badge, i); return { v, s: badge.state, badge }; };
function configureStock(badge, i) { active = false; configure(badge, i); active = true; }
const blue = iconView(icon("app.blue")), inFolder = iconView(folder([icon("app.blue", 0), icon("app.green", 2)])), grey = iconView(icon("app.grey"));
const plain = view("SBIconView", { accessoryView: () => null });
assert.deepEqual(blue.s.size, [26, 26]);
w = load("com.johndie.dotbadges", { classes, views: { SBIconView: [blue.v, inFolder.v, grey.v, plain] } });
w.run();
for (const { s } of [blue, inFolder, grey]) { assert.deepEqual(s.size, [12, 12]); assert.equal(s.text.trim(), ""); near(s.center, [63.3, -3.3]); }
near(blue.s.overrideBadgeBackgroundColor, colours["app.blue"]);                      // the blue, not the white around it
near(inFolder.s.overrideBadgeBackgroundColor, colours["app.green"]);                 // the app in the folder that has the badge
assert.ok(grey.s.overrideBadgeBackgroundColor[0] > 0.9);

// An app is opened and closed: iOS resets the badge and sets it up again, the same one or another.
for (const badge of [blue.badge, newBadge()]) {
  Object.assign(badge.state, { text: null, size: null, center: null, overrideBadgeBackgroundColor: null });
  configure(badge, icon("app.blue"), true);
  near(badge.state.overrideBadgeBackgroundColor, colours["app.blue"]); assert.deepEqual(badge.state.size, [12, 12]);        // at once, without the timer
}
const b = newBadge(), other = icon("app.new"); colours["app.new"] = [0.9, 0.1, 0.6];
configure(b, other); configure(b, icon("app.green")); w.run();                       // reused before the first colour was read
near(b.state.overrideBadgeBackgroundColor, colours["app.green"]);
configure(b, icon("app.blue", 0)); assert.equal(b.state.text, null);                 // no notifications, no dot
const notification = view("SBIconBadgeView", {}, { text: "4" });
assert.deepEqual(run("intrinsicContentSizeForTextImage:", notification, () => [26, 26], "image"), [26, 26]);
w.set("colour", "Pink"); near(blue.s.overrideBadgeBackgroundColor, [1, 0.18, 0.33]);
w.set("size", 16); assert.deepEqual(blue.s.size, [16, 16]);
active = false; w.turn(false);
assert.deepEqual([blue.s.text, blue.s.size, blue.s.center, blue.s.overrideBadgeBackgroundColor], ["3", [26, 26], [58, 2], null]);
active = true; w.turn(true); assert.deepEqual(blue.s.size, [16, 16]);
console.log("DottoPlus passed");
