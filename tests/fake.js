// A small stand-in for SpringBoard for the tests: objects keep what setters give them, and a message an object does not
// know throws, as it does on a phone. Tests check the logic only, not whether a tweak works on iOS.
const fs = require("fs"), path = require("path");
const sourcePath = process.argv[2] || path.join(__dirname, "..", "source.json");
let serial = 1;
function obj(kind, known = {}, state = {}) {
  const self = { kind, state };
  const send = (sel, args) => {
    if (sel in known) return known[sel](...args);
    let m = /^set([A-Z])(\w*):$/.exec(sel);
    if (m) { state[m[1].toLowerCase() + m[2]] = args[0]; return undefined; }
    if (!sel.includes(":") && sel in state) return state[sel];
    if (sel === "respondsToSelector:") { const set = /^set([A-Z])(\w*):$/.exec(args[0]); return args[0] in known || args[0] in state || !!set && set[1].toLowerCase() + set[2] in state; }
    if (sel === "hash") return self.id;
    throw new Error(`no method ${sel} on ${kind}`);
  };
  self.id = serial++;
  self.known = known;
  self.proxy = new Proxy(self, { get: (t, k) => {
    if (k in t) return t[k];
    if (k === "call") return (sel, ...a) => send(sel, a);
    if (k === Symbol.toPrimitive || k === "toString") return () => state.description || kind;
    if (typeof k !== "string" || k === "then" || k === "toJSON") return undefined;
    return (...a) => { const sel = a.length ? k.replace(/_$/, ":") : k; if ((sel.match(/:/g) || []).length !== a.length) throw new Error(`${k} takes other arguments`); return send(sel, a); };
  } });
  return self.proxy;
}
function layer() {
  const animations = {}, l = obj("CALayer", { "addAnimation:forKey:": (a, k) => { animations[k] = a; } });
  l.state.animations = animations;
  return l;
}
function view(kind = "UIView", known = {}, state = {}) {
  const v = obj(kind, {}, { tag: 0, hidden: false, frame: [0, 0, 0, 0], subviews: [], superview: null, layer: layer(), ...state });
  const anchor = name => obj("anchor", { "constraintEqualToConstant:": c => obj("constraint", {}, { name, c }), "constraintEqualToAnchor:": () => obj("constraint", {}, { name }) });
  Object.assign(v.known, {
    init: () => v, "initWithFrame:": f => { v.state.frame = f; return v; }, bounds: () => [0, 0, v.state.frame[2], v.state.frame[3]],
    "addSubview:": s => { v.state.subviews = [...v.state.subviews, s]; s.state.superview = v; },
    removeFromSuperview: () => { const p = v.state.superview; if (p) p.state.subviews = p.state.subviews.filter(s => s !== v); v.state.superview = null; },
    "viewWithTag:": t => v.state.tag === t ? v : v.state.subviews.map(s => s.call("viewWithTag:", t)).find(Boolean) || null,
    widthAnchor: () => anchor("w"), heightAnchor: () => anchor("h"), centerXAnchor: () => anchor("x"), centerYAnchor: () => anchor("y"),
  }, known);
  return v;
}
function load(id, { classes = {}, views = {}, prefs = {}, model = "test" } = {}) {
  const pkg = JSON.parse(fs.readFileSync(sourcePath, "utf8")).packages.find(p => p.id === id);
  const values = Object.fromEntries((pkg.prefs || []).filter(p => p.key).map(p => [p.key, p.default]));
  Object.assign(values, prefs);
  const w = { hooks: {}, fixed: {}, timers: [], repeats: [], logs: [], gone: [], values };
  const stock = { UIView: { alloc: () => view() }, UIColor: { "colorWithRed:green:blue:alpha:": (...c) => c, "colorWithHue:saturation:brightness:alpha:": (...c) => c,
    clearColor: () => "clear", whiteColor: () => "white", blackColor: () => "black" } };
  const env = {
    cls: n => { const k = { ...stock, ...classes }[n]; return k ? obj(n, k) : null; }, views: n => views[n] || [],
    hook: (c, s, f) => { w.hooks[c + " " + s] = f; }, always: (c, s, v) => { w.fixed[s] = [v, true]; return t => { w.fixed[s][1] = t; }; },
    after: (s, f) => w.timers.push(f), every: (s, f) => { w.repeats.push(f); return () => {}; }, pref: k => values[k], onPrefs: f => { w.prefs = f; },
    onSwitch: f => { w.turn = v => { f(v); w.run(); }; }, whenGone: (...a) => w.gone.push(a), log: (...a) => w.logs.push(a.join(" ")), device: { model },
  };
  w.run = () => { for (let i = 0; w.timers.length; i++) { if (i > 500) throw new Error("endless timers"); w.timers.shift()(); } };
  w.set = (k, v) => { values[k] = v; w.prefs(); w.run(); };
  new Function(...Object.keys(env), pkg.script)(...Object.values(env));
  return w;
}
module.exports = { obj, view, load };
