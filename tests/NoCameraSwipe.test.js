// node tests/NoCameraSwipe.test.js: iOS's own answer is replaced while the tweak is on, and only then.
const assert = require("assert"), { load } = require("./fake");
const w = load("com.johndie.nocameraswipe");
w.run(); assert.deepEqual(w.fixed.cameraSwipeBlocked, [1, true]);
w.turn(false); assert.equal(w.fixed.cameraSwipeBlocked[1], false);
w.turn(true); assert.equal(w.fixed.cameraSwipeBlocked[1], true);
console.log("NoCameraSwipe passed");
