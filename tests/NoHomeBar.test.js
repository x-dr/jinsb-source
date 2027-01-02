// node tests/NoHomeBar.test.js: the tweak adds and removes its own reason and leaves the reasons of others alone.
const assert = require("assert"), { obj, view, load } = require("./fake");
const make = () => { const reasons = new Set(), v = view("SBHomeGrabberView", { "setHidden:forReason:withAnimationSettings:": (h, r) => { h ? reasons.add(r) : reasons.delete(r); } }); return { v, reasons }; };
const lock = view("CSHomeAffordanceView"), later = view("CSHomeAffordanceView");
const a = make(), b = make(), w = load("com.johndie.nohomebar", { views: { SBHomeGrabberView: [a.v], CSHomeAffordanceView: [lock] } });
a.reasons.add("video");
w.run(); assert.equal(a.reasons.size, 2);
let orig = 0; w.hooks["SBHomeGrabberView didMoveToWindow"](b.v, () => orig++);
assert.equal(orig, 1); assert.equal(b.reasons.size, 1);
w.turn(false); assert.deepEqual([...a.reasons], ["video"]);
w.turn(true); assert.equal(a.reasons.size, 2);
assert.equal(lock.state.hidden, true);
const page = bar => obj("controller", { homeAffordanceView: () => bar }), hook = s => w.hooks["CSHomeAffordanceViewController " + s];
hook("viewDidLoad")(page(null), () => orig++); hook("viewDidLoad")(page(later), () => orig++); assert.equal(later.state.hidden, true);
w.turn(false); assert.equal(lock.state.hidden, false);
w.turn(true); hook("viewDidAppear:")(page(later), () => orig++, true); assert.equal(later.state.hidden, true); assert.equal(orig, 4);
console.log("NoHomeBar passed");
