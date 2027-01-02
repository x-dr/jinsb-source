// dotto+ for jinsb, iOS 27: notification dots instead of badges, in the colour of each app's icon.
// Original by ConorTheDev and Mirac. This version is written from scratch.
//
// The dot is iOS's own badge with other values: blank text, a small round size, the original's place and the colour of
// the app. iOS still makes, animates and reuses the badges.
const VERSION = "1.2.0";
const BADGE = "SBIconBadgeView";
const BLANK = "\u2002";                                       // a space of its own, so badges with other text are left alone
const OUT = 3.3;                                              // the original's dot is centred this far outside the icon's corner
const COLOURS = { Red: [1, 0.23, 0.19], Orange: [1, 0.58, 0], Yellow: [1, 0.8, 0], Green: [0.2, 0.78, 0.35], Teal: [0.19, 0.69, 0.78],
                  Blue: [0, 0.48, 1], Purple: [0.69, 0.32, 0.87], Pink: [1, 0.18, 0.33], White: [1, 1, 1] };
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const uicolour = c => cls("UIColor").call("colorWithRed:green:blue:alpha:", c[0], c[1], c[2], 1);
let on = true;

// ---- the colour of an icon ----
// The icon is read as a grid. Its squares are grouped by hue and weighted by how vivid they are, and the strongest
// group wins, so a white background does not. An icon without real colour gives its average.
function strongest(samples) {
  const bins = Array.from({ length: 12 }, () => [0, 0, 0, 0]), sum = [0, 0, 0];
  for (const [r, g, b] of samples) {
    [r, g, b].forEach((v, i) => sum[i] += v / samples.length);
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b), weight = max ? (d / max) ** 2 * max : 0;
    if (weight < 0.05) continue;
    const hue = ((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 6) % 6;
    const bin = bins[Math.min(11, Math.floor(hue * 2))];
    [weight, r * weight, g * weight, b * weight].forEach((v, i) => bin[i] += v);
  }
  const best = bins.reduce((a, b) => b[0] > a[0] ? b : a);
  return best[0] < samples.length * 0.02 ? sum : best.slice(1).map(v => v / best[0]);
}
// "UIExtendedSRGBColorSpace 0.1 0.2 0.3 1" or "UIExtendedGrayColorSpace 0.5 1": one message instead of four
function components(colour) {
  const n = (String(colour).match(/ColorSpace((?: -?[\d.]+(?:e-?\d+)?)+)/) || ["", ""])[1].trim().split(" ").map(Number);
  const rgb = n.length === 4 ? n.slice(0, 3) : n.length === 2 ? [n[0], n[0], n[0]] : null;
  return rgb && rgb.map(v => Math.min(1, Math.max(0, v)));
}
const known = {};                                             // bundle id -> colour
function appColour(id) {
  if (known[id]) return known[id];
  const image = cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", id, 2, 2);
  const boxes = image && cls("PLKColorBoxes") && cls("PLKColorBoxes").colorBoxesForImage_(image);
  if (!boxes) return COLOURS.Red;
  const [w, h] = image.size(), GRID = 6, samples = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const c = components(boxes.averageColorInRect_([x * w / GRID, y * h / GRID, w / GRID, h / GRID]));
    if (c) samples.push(c);
  }
  return known[id] = samples.length ? strongest(samples) : COLOURS.Red;
}
// the app a badge is for: of a folder, the first app inside that has a badge
function appOf(icon) {
  if (!icon) return null;
  if (icon.isFolderIcon()) {
    const inside = icon.folder().allIcons().allObjects();
    icon = inside.find(i => !i.isFolderIcon() && Number(i.badgeValue()) !== 0);
  }
  return has(icon, "applicationBundleID") ? icon.applicationBundleID() : null;
}

// ---- the dot ----
hook(BADGE, "accessoryTextForIcon:infoProvider:", (self, orig) => orig() ? BLANK : null);
hook(BADGE, "intrinsicContentSizeForTextImage:", (self, orig) => {
  if (self.text() !== BLANK) return orig();                   // the badges in notifications keep their number
  const size = Number(pref("size")) || 12;
  return [size, size];
});
hook(BADGE, "accessoryCenterForIconBounds:", (self, orig, icon) => [icon[0] + icon[2] + OUT, icon[1] - OUT]);

const waiting = new Map();                                    // badge -> { badge, icon }: a badge moves on to other icons, the last one counts
function paint() {
  for (const [key, { badge, icon }] of [...waiting]) {
    waiting.delete(key);
    let colour = COLOURS.Red;
    try { const id = appOf(icon); if (id) colour = appColour(id); } catch (e) { log("dotto+:", String(e)); }
    if (on && !waiting.has(key)) badge.setOverrideBadgeBackgroundColor_(uicolour(colour));      // not configured again while the icon was read
  }
}
function tint(badge, icon) {
  const key = String(badge.hash()), fixed = COLOURS[pref("colour")];
  waiting.delete(key);
  const id = !fixed && !icon.isFolderIcon() && has(icon, "applicationBundleID") ? icon.applicationBundleID() : null;
  const colour = fixed || known[id];
  if (colour) return badge.setOverrideBadgeBackgroundColor_(uicolour(colour));
  waiting.set(key, { badge, icon });                          // reading an icon takes many messages: SpringBoard does not wait for it
  after(0.02, paint);
}
for (const selector of ["configureForIcon:infoProvider:", "configureAnimatedForIcon:infoProvider:animator:"]) {
  hook(BADGE, selector, (self, orig, icon) => { if (icon) tint(self, icon); orig(); });
}
// Has iOS set up every badge again, with the values above or with its own.
function applyAll() {
  let count = 0;
  for (const view of views("SBIconView")) {
    const badge = view.accessoryView();
    if (!has(badge, "setOverrideBadgeBackgroundColor:")) continue;
    if (!on) badge.setOverrideBadgeBackgroundColor_(null);
    view.call("_updateAccessoryViewAnimated:", false);
    count++;
  }
  return count;
}
onPrefs(applyAll);
onSwitch(value => { on = !!value; waiting.clear(); applyAll(); });
after(1, () => log("dotto+", VERSION, "ready,", applyAll(), "dots"));
