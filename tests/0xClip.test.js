const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const meta = require('../tweaks/0xClip/package.json');
const js = fs.readFileSync('tweaks/0xClip/tweak.js', 'utf8');
const pkg = require('../source.json').packages.find(p => p.id === meta.id);
assert.equal(pkg.script, js);
assert.deepEqual(pkg.prefs, meta.prefs);
assert.equal(pkg.version, '1.2.1');
const prefs = Object.fromEntries(meta.prefs.filter(p => p.key).map(p => [p.key, p.default]));
for (const p of meta.prefs) if (p.options) assert.ok(p.options.includes(p.default));
assert.equal(prefs.hoi, false);
assert.equal(prefs.moiApp, false);

function part(start, end) {
  const a = js.indexOf(start), b = js.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start);
  return js.slice(a, b);
}

let keyboard, edge, reads = 0;
const hooks = {}, timers = [];
const SBUserNotificationAlert = Symbol('SBUserNotificationAlert');
const ctx = vm.createContext({
  pref: k => prefs[k],
  thu: (_, fn, fallback = null) => { try { return fn(); } catch { return fallback; } },
  cls: name => name === 'SBUserNotificationAlert' ? SBUserNotificationAlert : ({ preferredLanguages: () => ['zh-Hans-CN'] }),
  datVuot: v => keyboard = v,
  datMep: v => edge = v,
  bang: () => { reads++; return { changeCount: () => 1, pasteboardTypes: () => ['org.nspasteboard.ConcealedType'] }; },
  hook: (c, s, fn) => { hooks[c + ' ' + s] = fn; },
  after: (sec, fn) => { timers.push({ sec, fn }); },
  log: () => {},
  onPost: () => {},
});
const run = s => vm.runInContext(s, ctx, { timeout: 500 });
const flushTimers = maxSec => {
  for (let i = 0; i < timers.length;) {
    if (maxSec === undefined || timers[i].sec <= maxSec) {
      const t = timers.splice(i, 1)[0];
      t.fn();
    } else i++;
  }
};

run(part('const CHU =', 'const KHO =') +
    part('function xepCachMo', 'onPost("com.34306') +
    part('let dem =', 'function doc(') +
    part('function xem()', 'function docAnh(') +
    part('const NUT =', '// ---------------- bật, tắt ----------------'));

// Language & gesture checks
for (const [choice, expected] of [['跟随系统', 'zh'], ['英语', 'en'], ['越南语', 'vi'], ['简体中文', 'zh']]) {
  prefs.tieng = choice;
  assert.equal(run('chonTieng(); tieng'), expected);
}
assert.equal(run('N.hoi(2)'), '删除 2 条？');
assert.equal(run('Object.keys(CHU.en).every(k=>typeof CHU.zh[k]===typeof CHU.en[k])'), true);
for (const [mode, value] of [['键盘', 0], ['屏幕右边缘', 1], ['屏幕左边缘', -1], ['右边缘/右边缘', 1]]) {
  prefs.mo = mode;
  run('xepCachMo(true)');
  assert.equal(edge, value);
  assert.equal(keyboard, value === 0);
}
run('xepCachMo(false); bat=false; xem()');
assert.equal(edge, 0);
assert.equal(keyboard, false);
assert.equal(reads, 0);
assert.equal(run('bat=true; xem()'), true);
assert.equal(reads, 1);

// Auto-paste consent checks (SBAlertItemsController)
const makeAlert = ({ source = 'pasted', header = '', message = '', respondThrows = false, isUserAlert = true } = {}) => {
  const rec = { responses: [], reactivated: 0, origCalls: 0 };
  const item = {
    isKindOfClass_: c => isUserAlert && c === SBUserNotificationAlert,
    valueForKey_: k => k === 'alertSource' ? source : k === 'alertHeader' ? header : k === 'alertMessage' ? message : null,
    call: (sel, ...args) => {
      if (sel === 'respondsToSelector:') return args[0] === '_sendResponseAndCleanUp:';
      if (sel === '_sendResponseAndCleanUp:') {
        if (respondThrows) throw new Error('boom');
        rec.responses.push(args[0]);
        return;
      }
      throw new Error('unexpected ' + sel);
    },
  };
  const self = { activateAlertItem_: () => { rec.reactivated++; } };
  const fire = () => {
    hooks['SBAlertItemsController activateAlertItem:'](self, () => { rec.origCalls++; }, item);
    flushTimers();
  };
  return { rec, fire };
};

// 1. Off by default: never intercepts
{
  const a = makeAlert({ header: '“主屏幕”想要从“微信”粘贴' });
  a.fire();
  assert.equal(a.rec.origCalls, 1);
  assert.deepEqual(a.rec.responses, []);
}

// 2. hoi=true, moiApp=false: approves 0xClip / Home Screen across zh-Hans, zh-Hant, en, vi
prefs.hoi = true;
prefs.moiApp = false;
for (const header of [
  '“主屏幕”想要从“微信”粘贴',
  '“微信”想要从“主屏幕”粘贴',
  '「主畫面」想要從「LINE」貼上',
  '“Home Screen” would like to paste from “Safari”',
  '“Màn hình chính” muốn dán từ “Safari”',
]) {
  const a = makeAlert({ header });
  a.fire();
  assert.equal(a.rec.origCalls, 0, header);
  assert.deepEqual(a.rec.responses, [1], header);
}

// 3. Third-party app pasting from third-party app still prompts when only hoi=true
{
  const a = makeAlert({ header: '“微信”想要从“Safari”粘贴' });
  a.fire();
  assert.equal(a.rec.origCalls, 1);
  assert.deepEqual(a.rec.responses, []);
}

// 4. Non-pasted alert is never intercepted even when moiApp=true
{
  prefs.moiApp = true;
  const a = makeAlert({ source: 'SpringBoard', header: '“主屏幕”想要访问位置' });
  a.fire();
  assert.equal(a.rec.origCalls, 1);
  assert.deepEqual(a.rec.responses, []);
}

// 5. Third-party paste is allowed when moiApp=true
{
  const a = makeAlert({ header: '“微信”想要从“Safari”粘贴' });
  a.fire();
  assert.equal(a.rec.origCalls, 0);
  assert.deepEqual(a.rec.responses, [1]);
}

// 6. Single-quote prompt uses 5s hoiLuc window when hoi=true, moiApp=false
prefs.moiApp = false;
run('hoiLuc = Date.now()');
{
  const a = makeAlert({ header: '允许粘贴吗？' });
  a.fire();
  assert.equal(a.rec.origCalls, 0);
  assert.deepEqual(a.rec.responses, [1]);
}
run('hoiLuc = Date.now() - 10000');
{
  const a = makeAlert({ header: '允许粘贴吗？' });
  a.fire();
  assert.equal(a.rec.origCalls, 1);
  assert.deepEqual(a.rec.responses, []);
}

// 7. If _sendResponseAndCleanUp: fails, alert falls back to normal presentation
{
  const a = makeAlert({ header: '“主屏幕”想要从“微信”粘贴', respondThrows: true });
  a.fire();
  assert.equal(a.rec.reactivated, 1);
}

// 8. Disabling tweak (bat=false) immediately stops auto-approval even if switches are on
prefs.hoi = true;
prefs.moiApp = true;
run('bat = false');
{
  const a = makeAlert({ header: '“主屏幕”想要从“微信”粘贴' });
  a.fire();
  assert.equal(a.rec.origCalls, 1);
  assert.deepEqual(a.rec.responses, []);
}
run('bat = true');

// 9. UIAlertController fallback matches zh-Hans/zh-Hant/en/vi button titles and restores alpha on failure
const makeController = ({ title = '', message = '', actions = [], canDismiss = true } = {}) => {
  let alpha = 1, dismissedWith = null, onScreen = true;
  const container = { setAlpha_: v => { alpha = v; } };
  const hop = {
    title: () => title,
    message: () => message,
    actions: () => actions.map(t => ({ title: () => t })),
    presentationController: () => ({ containerView: () => container }),
    view: () => ({ window: () => (onScreen ? {} : null), setAlpha_: v => { alpha = v; } }),
    viewIfLoaded: () => ({}),
    isBeingDismissed: () => false,
    call: (sel, ...args) => {
      if (sel === 'respondsToSelector:') return canDismiss && args[0] === '_dismissWithAction:';
      if (sel === '_dismissWithAction:') { dismissedWith = args[0].title(); onScreen = false; return; }
      throw new Error('unexpected ' + sel);
    },
  };
  return { hop, state: () => ({ alpha, dismissedWith }) };
};

prefs.hoi = true;
prefs.moiApp = false;
for (const [title, btn] of [
  ['“主屏幕”想要从“微信”粘贴', '允许粘贴'],
  ['「主畫面」想要從「LINE」貼上', '允許貼上'],
  ['“Home Screen” would like to paste from “Safari”', 'Allow Paste'],
  ['“Màn hình chính” muốn dán từ “Safari”', 'Cho phép dán'],
]) {
  const c = makeController({ title, actions: ['不允许粘贴', btn] });
  hooks['UIAlertController viewWillAppear:'](c.hop, () => {});
  assert.equal(c.state().alpha, 0, title);
  hooks['UIAlertController viewDidAppear:'](c.hop, () => {});
  flushTimers();
  assert.equal(c.state().dismissedWith, btn, title);
}

// Restores visibility if dismissal selector is unavailable
{
  const c = makeController({ title: '“主屏幕”想要从“微信”粘贴', actions: ['允许粘贴'], canDismiss: false });
  hooks['UIAlertController viewDidAppear:'](c.hop, () => {});
  flushTimers();
  assert.equal(c.state().alpha, 1);
  assert.equal(c.state().dismissedWith, null);
}

console.log('0xClip settings, language, gestures, disabled state, concealed types and opt-in auto-paste passed');
