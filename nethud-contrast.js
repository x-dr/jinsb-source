// NetHUD classic (34306/jinsb, tweak_sources/NetHUD/Tweak.x).
// Only style its existing single-line label. No counters, duplicate text or new window.
const linePattern = /^↑\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s\s+↓\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s$/i;
let enabled = false, target = null, wait = 0, misses = 0, warned = false;
let mode, light, dark, white, black;
function preferences() {
  const n = Number(pref('opacity') ?? 72);
  const alpha = (Number.isFinite(n) ? Math.min(100, Math.max(60,n)) : 72) / 100;
  mode = pref('style') || '自动';
  const colors = cls('UIColor');
  white = colors.whiteColor();
  black = colors.blackColor();
  light = white.colorWithAlphaComponent_(alpha);
  dark = black.colorWithAlphaComponent_(alpha);
}
function same(a,b) {
  return a === b || !!(a && b && a.isEqual_(b));
}
function matches(label) {
  return linePattern.test(String(label.text() || '').trim());
}
function findLine() {
  let windows;
  try {
    windows = cls('UIWindow').allWindowsIncludingInternalWindows_onlyVisibleWindows_(true,true);
  } catch (_) {}
  if (!windows?.length) windows = views('UIWindow');
  for (const win of windows) {
    try {
      // NetHUD puts the label directly under a noninteractive root controller.
      if (win.windowLevel() !== 100000000 || win.isHidden() || win.isUserInteractionEnabled()) continue;
      const root = win.rootViewController()?.viewIfLoaded();
      if (!root || root.isUserInteractionEnabled()) continue;
      for (const label of root.subviews()) {
        if (!label.isKindOfClass_('UILabel') || label.numberOfLines() !== 1 ||
            label.textAlignment() !== 1 || !matches(label)) continue;
        const layer = label.layer();
        return {win,label,layer,fg:label.textColor(),bg:label.backgroundColor(),
                corner:layer.cornerRadius(),clip:layer.masksToBounds(),written:null,applied:null};
      }
    } catch (_) {}
  }
  return null;
}
function lightText(color,label) {
  if (same(color,white)) return true;
  if (same(color,black)) return false;
  // Resolve semantic colors only when the native text color changes.
  try {
    const resolved=color.resolvedColorWithTraitCollection_(label.traitCollection());
    if (same(resolved,white)) return true;
    if (same(resolved,black)) return false;
  } catch (_) {}
  return null;
}
function restore() {
  const t=target;
  target=null;
  if (!t) return;
  try { if(t.written && same(t.label.textColor(),t.written)) t.label.setTextColor_(t.fg); } catch (_) {}
  try { t.label.setBackgroundColor_(t.bg); } catch (_) {}
  try { t.layer.setCornerRadius_(t.corner); } catch (_) {}
  try { t.layer.setMasksToBounds_(t.clip); } catch (_) {}
}
function apply(t) {
  const live=t.label.textColor();
  if (t.applied && same(live,t.applied)) return;
  // NetHUD may set a different color at any time. Preserve its most recent one for disable.
  if (!t.written || !same(live,t.written)) t.fg=live;
  const bright = mode==='白字深底' ? true : mode==='黑字浅底' ? false : lightText(t.fg,t.label);
  // Unknown or low-contrast colors use an explicit white-on-dark pair.
  const foreground=bright===false ? black : white;
  const background=bright===false ? light : dark;
  if (!same(live,foreground)) t.label.setTextColor_(foreground);
  t.written=same(t.fg,foreground) ? null : foreground;
  t.label.setBackgroundColor_(background);
  t.applied=foreground;
}
function tick() {
  if (!enabled) return;
  if (wait>0) { wait--; return; }
  try {
    if (target && (target.win.isHidden() || !same(target.label.window(),target.win) ||
                   !matches(target.label))) restore();
    if (!target) {
      target=findLine();
      if (!target) {
        if (++misses===6) log('NetHUD Contrast: 未找到顶部单行网速，请检查内置 NetHUD 是否已运行');
        wait=misses<6 ? 1 : 29;
        return;
      }
      misses=0;
      target.layer.setCornerRadius_(3);
      target.layer.setMasksToBounds_(true);
      log('NetHUD Contrast: 已找到顶部单行网速');
    }
    apply(target);
    warned=false;
  } catch (e) {
    restore();
    wait=9;
    if (!warned) log('NetHUD Contrast: '+e);
    warned=true;
  }
}
function configure(on) {
  enabled=!!on;
  wait=misses=0;
  if (!enabled) return restore();
  preferences();
  if (target) target.applied=null;
  tick();
}
onSwitch(configure);
onPrefs(()=>{ if(enabled) configure(true); });
every(.5,tick);
configure(true);
