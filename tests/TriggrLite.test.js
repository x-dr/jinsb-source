// node tests/TriggrLite.test.js: runs the built script from source.json against a mock of the jinsb script API with a fake clock.
const fs = require("fs"), path = require("path"), assert = require("assert");
const sourcePath = process.argv[2] || path.join(__dirname, "..", "source.json");
const pkg = JSON.parse(fs.readFileSync(sourcePath, "utf8")).packages.find(p => p.id === "com.johndie.triggrlite"), code = pkg.script;

function world(prefs, state = {}) {
  let t = 1000, timers = [], sent = [], hooks = {}, logs = [];
  const defaults = Object.fromEntries(pkg.prefs.filter(p => p.key).map(p => [p.key, p.default]));
  const values = { ringing: false, level: 0, muted: false, locked: false, presented: false, ...state };
  const obj = name => {
    const call = (sel, ...a) => {
      if (sel === "respondsToSelector:") return true;
      const n = (sel.match(/:/g) || []).length; assert.strictEqual(a.length, n, sel + " argument count");
      const get = { incomingCallExists: values.ringing, level: values.level, isUserLocked: values.locked, isPresented: values.presented, isButtonDown: values.lockDown, screenIsOn: !values.dark, hasConsumersForLockButtonDoublePressUp: !!values.pay, brightness: 0.5, count: 0, wiFiEnabled: true, enabled: true, isInAirplaneMode: false, getPowerMode: 0, userInterfaceStyle: 2, incomingCall: values.ringing ? obj('call') : null, bundleIdentifier: 'p.p', recentAppLayouts: [obj('layout')], allItems: ['a.a', 'b.b', 'p.p', 'q.q'].map(id => ({ call: s => s === 'respondsToSelector:' ? true : id })), _loadFlashlightLevel: 3 };
      if (sel === "captureHardwareButton") return w.capture || null;
      if (sel === "processInfo") return obj(sel);
      if (sel === "systemUptime") return t;
      if (sel in get) return get[sel];
      if (sel === "valueForKey:") return values.muted;
      if (sel.startsWith("acquire")) sent.push([sel, ...a]);
      if (sel.startsWith("acquire")) return obj(sel);
      if (/^(shared|activeDisplay|volumeControl|ringerControl|lockHardwareButton|buttonActions|switcherController|controlCenterController|reachabilityController|wifiManager|airplaneMode|idleTimer|mainScreen|traitCollection|nowPlayingApplication|serviceFor|userRequested|alloc|initWith|URLWithString|new$)/.test(sel)) return obj(sel);
      sent.push([sel, ...a]); return null;
    };
    return new Proxy({}, { get: (_, k) => k === "call" ? call : typeof k === "string" ? (...a) => call(k.replace(/_$/, ":"), ...a) : undefined });
  };
  const env = {
    cls: n => obj(n), log: (...a) => logs.push(a.join(' ')), device: { model: state.model || "t", system: "27" }, pref: k => ({ ...defaults, ...prefs })[k],
    hook: (c, s, f) => { hooks[c + " " + s] = f; return true; }, onSwitch: () => {}, onPrefs: () => {}, views: () => [], whenGone: () => {}, every: () => {},
    after: (s, f) => timers.push({ at: t + s, f }), Date: { now: () => t * 1000 },
  };
  new Function(...Object.keys(env), code)(...Object.values(env));
  const ivars = { _inhibitActions: 0, _buttonActiveAssertion: null, _systemActionPreviewingAssertion: null, _systemActionPerformedInteractionAssertion: null }, dead = [];
  const assertion = name => ({ call: s => s === "respondsToSelector:" ? true : (dead.push(name), null) });
  const act = { call: (s, a, b) => { if (s === "valueForKey:") { assert(a in ivars, a); return ivars[a]; } assert.equal(s, "setValue:forKey:"); assert(b in ivars, b); ivars[b] = a; } };
  const actions = { call: (s, ...a) => { if (s === "respondsToSelector:") return true; sent.push(["ios " + s]); } };
  const side = { isButtonDown: () => values.lockDown, buttonActions: () => actions };
  const w = {
    logs, ivars, dead, hint: 0, iosHold: 0,
    // iOS's own three methods, as disassembled: down takes assertions, up ends the active one and, unless inhibited, shows the hint
    actDown() { hooks["SBActionHardwareButton performActionsForButtonDown:"](act, () => { assert(!ivars._systemActionPreviewingAssertion, "a live preview assertion was replaced"); ivars._inhibitActions = 0; ivars._buttonActiveAssertion = assertion("active"); const shown = hooks["SBSystemActionPreviewCoordinator showPreviewForAction:withContext:"](null, () => "preview", null, null); assert.notStrictEqual(shown, undefined); if (shown) w.hint++; ivars._systemActionPreviewingAssertion = assertion("preview"); }, null); },
    actLong() { hooks["SBActionHardwareButton performActionsForButtonLongPress:"](act, () => { w.iosHold++; }, null); },
    actUp() { hooks["SBActionHardwareButton performActionsForButtonUp:"](act, () => { ivars._buttonActiveAssertion = null; if (!ivars._inhibitActions) ivars._systemActionPreviewingAssertion = null; }, null); },
    act(len = 0.1) { w.actDown(); if (len > 0.5) { w.wait(0.5); w.actLong(); len -= 0.5; } w.wait(len); w.actUp(); },
    lockHook(m, st) { let o = 0; hooks["SBLockHardwareButton " + m](side, () => { o++; }, { state: () => st }); return o; },
    lockDown() { values.lockDown = true; assert.equal(w.lockHook("buttonDown:", 1), 1); }, lockUp() { values.lockDown = false; assert.equal(w.lockHook("buttonDown:", 3), 1); },
    lock(n = 1) { let o = 0; for (let i = 1; i <= n; i++) { w.lockDown(); w.wait(0.08); w.lockUp(); if (i <= 3) o += w.lockHook(["", "singlePress:", "doublePress:", "triplePress:"][i], 3); w.wait(0.12); } return o; },
    chordShot() { let o = 0; hooks["SBCombinationHardwareButtonActions performTakeScreenshotAction"](null, () => { o++; }); return o; }, hooks, values,
    sent, wait(s) { const end = t + s; for (;;) { timers.sort((a, b) => a.at - b.at); if (!timers.length || timers[0].at > end + 1e-9) break; const x = timers.shift(); t = Math.max(t, x.at); x.f(); } t = end; },
    vol(which, st) { let o = 0; hooks["SBVolumeHardwareButton volume" + (which === "up" ? "Increase" : "Decrease") + "Press:"](null, () => { o++; }, { state: () => st }); return o; },
    press(which, len = 0.1, end = 3) { const a = w.vol(which, 1); w.wait(len); return a + w.vol(which, end); },
    front(id) { hooks["SpringBoard frontDisplayDidChange:"](null, () => {}, id && { call: () => true, bundleIdentifier: () => id }); },
    names: () => sent.map(s => s[0]),
  };
  return w;
}
const SHOT = "takeScreenshot", STEP = "changeVolumeByDelta:";
let n = 0; const test = (name, f) => { try { f(); n++; } catch (e) { console.error("FAIL", name, "\n ", e.message); process.exitCode = 1; } };

test("nothing assigned: iOS gets down and up", () => { const w = world({}); assert.equal(w.press("up"), 2); w.wait(2); assert.deepEqual(w.sent, []); });
test("press runs the action, iOS gets nothing", () => { const w = world({ volumeUp: "Screenshot" }); assert.equal(w.press("up"), 0); w.wait(1); assert.deepEqual(w.names(), [SHOT]); });
test("the other button stays iOS's", () => { const w = world({ volumeUp: "Screenshot" }); assert.equal(w.press("down"), 2); w.wait(1); assert.deepEqual(w.sent, []); });
test("hold runs once, no press after it", () => { const w = world({ volumeUp: "Lock", volumeUpHold: "Screenshot" }); w.press("up", 1.2); w.wait(1); assert.deepEqual(w.names(), [SHOT]); });
test("only hold set: a short press steps the volume", () => { const w = world({ volumeDownHold: "Screenshot" }); w.press("down"); w.wait(1); assert.deepEqual(w.sent, [[STEP, -1 / 16]]); });
test("a hold timer of an earlier press does not fire in the next", () => { const w = world({ volumeUpHold: "Screenshot" }); w.press("up", 0.3); w.wait(0.1); w.press("up", 0.3); w.wait(1); assert.deepEqual(w.names(), [STEP, STEP]); });
test("Up then Down: only the sequence", () => { const w = world({ volumeUp: "Lock", volumeDown: "Home Screen", volumeUpDown: "Screenshot" }); w.press("up"); w.wait(0.1); w.press("down"); w.wait(1); assert.deepEqual(w.names(), [SHOT]); });
test("Up then Down too slow: two presses in order", () => { const w = world({ volumeUp: "Lock", volumeDown: "Screenshot", volumeUpDown: "Siri" }); w.press("up"); w.wait(0.6); w.press("down"); w.wait(1); assert.deepEqual(w.names(), ["_simulateLockButtonPress", SHOT]); });
test("Up, Up with a sequence set: two volume steps", () => { const w = world({ volumeUpDown: "Screenshot" }); w.press("up"); w.wait(0.1); w.press("up"); w.wait(1); assert.deepEqual(w.names(), [STEP, STEP]); });
test("a cancelled press (screenshot chord) does nothing", () => { const w = world({ volumeUp: "Lock" }); w.press("up", 0.1, 4); w.wait(1); assert.deepEqual(w.sent, []); });
test("ringing: the button silences the call", () => { const w = world({ volumeUp: "Lock" }, { ringing: true }); assert.equal(w.press("up"), 2); w.wait(1); assert.deepEqual(w.sent, []); });
test("Camera keeps its shutter", () => { const w = world({ volumeUp: "Lock" }); w.front("com.apple.camera"); assert.equal(w.press("up"), 2); w.front(null); assert.equal(w.press("up"), 0); });
const clean = w => { assert.equal(w.ivars._systemActionPreviewingAssertion, null); assert.equal(w.ivars._buttonActiveAssertion, null); assert.equal(w.ivars._inhibitActions, 0); };
test("Action button unassigned: all iOS", () => { const w = world({}); w.act(); w.act(1); assert.equal(w.iosHold, 1); assert.equal(w.hint, 2); assert.deepEqual(w.sent, []); clean(w); });
test("Action button press: action, no hint, no assertion left", () => { const w = world({ actionPress: "Screenshot" }); for (let i = 0; i < 3; i++) { w.act(); w.wait(1); clean(w); } assert.equal(w.hint, 0); assert.deepEqual(w.names(), [SHOT, SHOT, SHOT]); });
test("Action button press set: hold is still iOS's", () => { const w = world({ actionPress: "Screenshot" }); w.act(1); assert.equal(w.iosHold, 1); });
test("Action button hold replaces iOS's and is no press", () => { const w = world({ actionHold: "Screenshot", actionPress: "Lock", actionDouble: "Lock" }); w.act(1); w.wait(1); assert.equal(w.iosHold, 0); assert.deepEqual(w.names(), [SHOT]); clean(w); });
test("Action button: no prompt from the first moment, whatever is assigned", () => { for (const k of ["actionPress", "actionDouble", "actionHold"]) { const w = world({ [k]: "Screenshot" }); w.actDown(); assert.equal(w.hint, 0, k); assert.equal(w.ivars._systemActionPreviewingAssertion, null, k); w.wait(0.4); w.actUp(); clean(w); } });
const coach = w => w.hooks["SBSystemActionControl systemActionCoachingController:canPresentCoachingForAction:"](null, () => true, null, null);
test("coaching banner is off only while an action is set", () => { assert.equal(coach(world({ actionHold: "Lock" })), false); assert.equal(coach(world({ volumeUp: "Lock" })), true); });
test("iOS can still show previews outside the press", () => { const w = world({ actionPress: "Lock" }); w.act(); assert.equal(w.hooks["SBSystemActionPreviewCoordinator showPreviewForAction:withContext:"](null, () => "p", null, null), "p"); });
test("Action button hold set: a short press does nothing", () => { const w = world({ actionHold: "Screenshot" }); w.act(); w.wait(1); assert.equal(w.hint, 0); assert.deepEqual(w.sent, []); });
test("Action button twice, and once while twice is set", () => { const w = world({ actionDouble: "Screenshot", actionPress: "Lock" }); w.act(); w.wait(0.1); w.act(); w.wait(1); assert.deepEqual(w.names(), [SHOT]); w.act(); w.wait(1); assert.deepEqual(w.names(), [SHOT, "_simulateLockButtonPress"]); clean(w); });
test("Action button: leftovers of a lost release are ended", () => { const w = world({ actionPress: "Screenshot" }); w.actDown(); w.ivars._buttonActiveAssertion = null; w.act(); assert(w.dead.includes("preview")); clean(w); });
test("lock button unassigned: iOS at once", () => { const w = world({}); assert.equal(w.lock(2), 2); w.wait(1); assert.deepEqual(w.sent, []); });
test("lock twice runs once", () => { const w = world({ lockDouble: "Screenshot" }); assert.equal(w.lock(2), 0); w.wait(1); assert.deepEqual(w.names(), [SHOT]); });
test("lock twice set: one press still locks", () => { const w = world({ lockDouble: "Screenshot" }); assert.equal(w.lock(1), 0); w.wait(1); assert.deepEqual(w.names(), ["ios performSinglePressAction"]); });
test("lock three times is not twice", () => { const w = world({ lockDouble: "Lock", lockTriple: "Screenshot" }); w.lock(3); w.wait(1); assert.deepEqual(w.names(), [SHOT]); });
test("five lock presses run nothing", () => { const w = world({ lockPress: "Lock", lockDouble: "Lock", lockTriple: "Lock" }); w.lock(5); w.wait(1); assert.deepEqual(w.sent, []); });
test("lock press that wakes the screen, or pays, is iOS's", () => { for (const s of [{ dark: true }, { pay: true }]) { const w = world({ lockDouble: "Screenshot" }, s); assert.equal(w.lock(2), 2); w.wait(1); assert.deepEqual(w.sent, []); } });
test("lock hold replaces Siri, whole hold", () => { const w = world({ lockHold: "Screenshot" }); w.lockDown(); assert.equal(w.lockHook("longPress:", 1) + w.lockHook("longPress:", 3), 0); w.wait(1); assert.deepEqual(w.names(), [SHOT]); const v = world({}); v.lockDown(); assert.equal(v.lockHook("longPress:", 1) + v.lockHook("longPress:", 3), 2); });
test("Lock + Up replaces the screenshot only when set", () => { let w = world({}); assert.equal(w.chordShot(), 1); w = world({ lockVolumeUp: "Lock" }); assert.equal(w.chordShot(), 0); w.wait(1); assert.deepEqual(w.names(), ["_simulateLockButtonPress"]); });
test("Lock + Down, either first: once, no volume step, no lock", () => { for (const first of ["lock", "volume"]) { const w = world({ lockVolumeDown: "Screenshot", volumeDown: "Siri" });
  if (first === "lock") { w.lockDown(); assert.equal(w.vol("down", 1), 0); } else { w.vol("down", 1); w.lockDown(); }
  w.wait(0.1); assert.equal(w.vol("down", 3), 0); w.lockUp(); assert.equal(w.lockHook("singlePress:", 3), 0); w.wait(1); assert.deepEqual(w.names(), [SHOT], first); } });
test("Lock + Down unassigned: iOS gets both", () => { const w = world({ volumeDown: "Siri" }); w.lockDown(); assert.equal(w.press("down"), 2); w.lockUp(); assert.equal(w.lockHook("singlePress:", 3), 1); });
test("toggles flip the current state", () => { const go = a => { const w = world({ volumeUp: a }); w.press("up"); w.wait(1); return w.sent[0]; };
  assert.deepEqual(go("Toggle Wi-Fi"), ["setWiFiEnabled:", false]); assert.deepEqual(go("Toggle Airplane Mode"), ["setInAirplaneMode:", true]); assert.deepEqual(go("Toggle Low Power Mode"), ["setPowerMode:fromSource:", 1, "Settings"]); assert.deepEqual(go("Toggle Dark Mode"), ["setModeValue:", 1]); });
test("Close Background Apps keeps the front and the playing app", () => { const w = world({ volumeUp: "Close Background Apps" }); w.front("b.b"); w.press("up"); w.wait(1); assert.deepEqual(w.sent.map(x => x[1]), ["a.a", "q.q"]); });
test("Action button answers or declines a ringing call", () => { for (const [a, sel] of [["Answer Call", "answerCall:"], ["End or Decline Call", "disconnectCall:"]]) { const w = world({ actionPress: a }, { ringing: true }); w.act(); w.wait(1); assert.deepEqual(w.names(), [sel]); } });
test("the log names the version and the hooks", () => { const w = world({ actionPress: "Flashlight" }); assert(w.logs.some(l => l.includes(pkg.version) && l.includes(Object.keys(w.hooks).length + " hooks in place"))); });
test("Keep Screen Awake: on, then off", () => { const w = world({ volumeUp: "Toggle Keep Screen Awake" }); w.press("up"); w.wait(1); w.press("up"); w.wait(1); assert.deepEqual(w.names(), ["acquireIdleTimerDisableAssertionForReason:", "invalidate"]); });
test("Last App", () => { const w = world({ volumeUp: "Last App" }); w.front("a.a"); w.front("b.b"); w.press("up"); w.wait(1); assert.deepEqual(w.sent, [["launchApplicationWithIdentifier:suspended:", "a.a", false]]); });
test("Quit Current App does nothing on the Home Screen", () => { const w = world({ volumeUp: "Quit Current App" }); w.front("a.a"); w.front(null); w.press("up"); w.wait(1); assert.deepEqual(w.sent, []); });
test("Flashlight on uses the stored level, off cools down", () => { let w = world({ volumeUp: "Flashlight" }); w.press("up"); w.wait(1); assert.deepEqual(w.sent, [["warmUp"], ["setLevel:", 3]]); w = world({ volumeUp: "Flashlight" }, { level: 2 }); w.press("up"); w.wait(1); assert.deepEqual(w.sent, [["setLevel:", 0], ["coolDown"]]); });
test("Silent Mode toggles", () => { const w = world({ volumeUp: "Silent Mode" }, { muted: true }); w.press("up"); w.wait(1); assert.equal(w.sent[0][1], false); });
test("Apple Pay: iOS's double press, from any button", () => { const w = world({ actionPress: "Apple Pay" }); w.act(); w.wait(1); assert.deepEqual(w.names(), ["performDoublePressActions"]); const has = p => p.prefs.some(x => (x.options || []).includes("Apple Pay")); assert(has(pkg)); });
test("Camera opens the Camera app", () => { const w = world({ actionPress: "Camera" }); w.act(); w.wait(1); assert.deepEqual(w.sent, [["launchApplicationWithIdentifier:suspended:", "com.apple.camera", false]]); for (const p of [pkg]) assert(p.prefs[0].options.includes("Camera")); });
function camControl(count) {                                  // presses the action against a mock button
  const w = world({ actionPress: "Camera Control" }), got = [];
  w.capture = count && { call: (s, ...a) => { if (s === "respondsToSelector:") return true; if (s === "valueForKey:") { assert.equal(a[0], "_clickCountToActivateApp"); return count; } got.push([s, ...a]); return null; } };
  w.act(); w.wait(1); return { w, got };
}
test("Camera Control: down then up, marked as an accessibility press", () => { const { got } = camControl(1); assert.deepEqual(got.map(g => g[0]), ["_handleButtonDownAtTimestamp:isAccessibilityEvent:", "_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:"]); const [d, u] = got; assert(Number.isInteger(d[1]) && u[1] > d[1] && u[2] === d[1] && d[2] === true && u[3] === true); });
test("Camera Control: two clicks when Settings says Double Click", () => assert.equal(camControl(2).got.length, 4));
test("Camera Control: nothing but a log line without the button", () => { const { w, got } = camControl(0); assert.equal(got.length, 0); assert.deepEqual(w.sent, []); assert(w.logs.some(l => l.includes("no Camera Control"))); const has = p => p.prefs.some(x => (x.options || []).includes("Camera Control")); assert(has(pkg)); assert(!/cameraPress|cameraHold/.test(JSON.stringify(pkg))); });
test("no status bar or shortcut left, and an old assignment goes to iOS", () => { for (const p of [pkg]) assert(!/status|shortcut/i.test(JSON.stringify(p))); const w = world({ volumeUp: "Run Shortcut" }); assert.equal(w.press("up"), 2); w.wait(1); assert.deepEqual(w.sent, []); });
test("every action in the menu runs without an error", () => { for (const a of pkg.prefs[0].options.slice(1)) { const w = world({ volumeUp: a, app2: "x.y", app3: "x.z", url: "https://example.com" }, { ringing: false }); if (/^Answer/.test(a)) continue; w.front("a.a"); w.front("b.b"); w.capture = { call: (s, ...a) => s === "respondsToSelector:" ? true : s === "valueForKey:" ? 1 : (w.sent.push([s, ...a]), null) }; w.press("up"); w.wait(2); if (a !== "Do Nothing") assert(w.sent.length, a + " sent nothing"); } });
console.log(n + " passed");
