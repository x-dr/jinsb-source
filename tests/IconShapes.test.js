// node tests/IconShapes.test.js: every shape, reused views, folders, widgets, other masks, sizes and off.
const assert = require("assert"), { obj, view, load } = require("./fake");
const app = obj("icon", { isFolderIcon: () => false }), folder = obj("folderIcon", { isFolderIcon: () => true });
let w, decoded = 0;
const zoomView = () => { const hidden = {}; return Object.assign(obj("zoom", { "setValue:forKeyPath:": (v, k) => { hidden[k] = v; } }), { hiddenLights: hidden }); }, card = zoomView();
const icon = (size = 68, what = app, h = size) => { const v = view("SBIconImageView", { icon: () => v.what, iconImageInfo: () => [v.size, v.high, 3, 18] }, { maskView: null }); return Object.assign(v, { what, size, high: h }); };
const make = (all, prefs) => load("com.johndie.iconshapes", { prefs, views: { SBIconImageView: all, SBSwitcherGenieEffectView: [card] }, classes: { UIImageView: { alloc: () => view("UIImageView") },
  NSData: { alloc: () => ({ call: (s, b) => { assert.equal(s, "initWithBase64EncodedString:options:"); return Buffer.from(b, "base64"); } }) },
  UIImage: { "imageWithData:": d => { decoded++; assert.equal(d.subarray(1, 4).toString(), "PNG"); assert.equal(d.readUInt32BE(16), 240); return d; } } } });
const a = icon(), b = icon(60), f = icon(68, folder), wide = icon(170), odd = icon(80, app, 40), other = icon(), none = icon(68, null);
other.state.maskView = view("another"); const kept = other.state.maskView;
w = make([a, b, f, wide, odd, other, none]); w.run();
const mask = v => v.state.maskView, set = (v, i, s = v.size) => { v.what = i; v.size = v.high = s; w.hooks["SBIconImageView setIcon:location:animated:"](v, () => {}, i, null, false); };
assert.deepEqual(mask(a).state.frame, [0, 0, 68, 68]); assert.deepEqual(mask(b).state.frame, [0, 0, 60, 60]);
for (const v of [f, wide, odd, none]) assert.equal(mask(v), null); assert.equal(mask(other), kept, "a mask of iOS or another tweak");
assert.equal(decoded, 1, "one picture for all"); assert.ok(/2 icons cut/.test(w.logs[0]));
const first = mask(a); set(a, app); assert.equal(mask(a), first, "the same mask again"); set(a, folder); assert.equal(mask(a), null, "now a folder"); set(a, app, 64); assert.deepEqual(mask(a).state.frame, [0, 0, 64, 64]);
a.size = a.high = 56; w.hooks["SBIconImageView iconImageInfoDidChange"](a, () => {}); assert.deepEqual(mask(a).state.frame, [0, 0, 56, 56]);
const seen = new Set([mask(a).state.image.toString("base64")]), pkg = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../tweaks/IconShapes/package.json")));
for (const s of pkg.prefs[0].options) { w.set("shape", s); seen.add(mask(a).state.image.toString("base64")); assert.equal(mask(b).state.image, mask(a).state.image); }
assert.equal(seen.size, 9, "nine different shapes");
assert.equal(Object.keys(card.hiddenLights).length, 4, "a card that was already there");
for (const m of ["setChildContentView:", "setPortaledContentViews:"]) { const v = zoomView(); let ran = 0; w.hooks["SBSwitcherGenieEffectView " + m](v, () => { ran++; assert.equal(Object.keys(v.hiddenLights).length, 0); }, null); assert.equal(ran, 1); assert.deepEqual(Object.values(v.hiddenLights), [true, true, true, true]); }
w.set("edge", true); { const [x, y, mw, mh] = mask(b).state.frame; assert.ok(x > 1.6 && x < 1.7 && x === y && Math.abs(mw + 2 * x - 60) < 1e-9 && mw === mh, "inside the glass edge"); } w.set("edge", false); assert.deepEqual(mask(b).state.frame, [0, 0, 60, 60]);
w.set("shape", "Nothing"); assert.ok(mask(a), "an unknown shape is a circle");
assert.equal(w.fixed["_setGlassHighlight:"][1], true, "no rim"); w.turn(false); assert.equal(w.fixed["_setGlassHighlight:"][1], false); assert.equal(mask(a), null); assert.equal(mask(other), kept); set(a, app); assert.equal(mask(a), null, "off"); { const v = zoomView(); w.hooks["SBSwitcherGenieEffectView setChildContentView:"](v, () => {}, null); assert.deepEqual(v.hiddenLights, {}, "off"); } w.turn(true); assert.ok(mask(a));
assert.ok(!w.logs.some(l => /Error/.test(l)), w.logs.join()); console.log("IconShapes passed");
