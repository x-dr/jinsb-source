// NetHUD classic (34306/jinsb, tweak_sources/NetHUD/Tweak.x).
// Only style its existing single-line label. No counters, duplicate text or new window.
const linePattern = /^↑\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s\s+↓\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s$/i;
let enabled = false, target = null, wait = 0, misses = 0, warned = false;
let mode, light, dark, white, black;
// Keep only clock candidates. Do not walk all status bar views on every speed update.
let clocks=[], rescan=0, lastAuto=null;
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
  // UIKit can return a semantic color or RGB instead of monochrome black/white.
  let resolved=color;
  try {
    resolved=color.resolvedColorWithTraitCollection_(label.traitCollection()) || color;
    if (same(resolved,white)) return true;
    if (same(resolved,black)) return false;
  } catch (_) {}
  const m=/^(?:UIExtendedGrayColorSpace|UIDeviceWhiteColorSpace|UIExtendedSRGBColorSpace|UIDeviceRGBColorSpace|UIDisplayP3ColorSpace)\s+([\d.\s-]+)$/.exec(String(resolved));
  if (m) {
    const parts=m[1].trim().split(/\s+/).map(Number);
    const alpha=parts.pop();
    if (alpha>=.9 && (parts.length===1 || parts.length===3)) {
      if (parts.every(v=>v<=.25)) return false;
      if (parts.every(v=>v>=.75)) return true;
    }
  }
  return null;
}
function isTime(v) {
  // A two-line clock may have the date below it. Ignore carrier names and rates.
  const text=v.text() || v.attributedText()?.string();
  const first=String(text || '').split(/[\r\n]/,1)[0].replace(/[\u200e\u200f\u061c]/g,'').trim();
  return /^[\p{L}.\s]{0,8}\p{Nd}{1,2}[:.：]\p{Nd}{2}(?:[:.：]\p{Nd}{2})?[\p{L}.\s]{0,8}$/u.test(first);
}
function findClocks() {
  clocks=[];
  try {
    for (const v of views('STUIStatusBarStringView')) {
      try { if (isTime(v)) clocks.push(v); } catch (_) {}
    }
  } catch (_) {}
  rescan=clocks.length ? 60 : 12;
}
function visibleClock(v) {
  const w=v.window();
  if (!w || w.isHidden() || w.alpha()<.5 || v.isHidden() || v.alpha()<.5 || !isTime(v)) return false;
  const [x,y,width,height]=v.convertRect_toView_(v.bounds(),w);
  const bounds=w.bounds();
  if (!(width>0 && height>0 && x+width/2>=0 && x+width/2<bounds[2] &&
        y+height/2>=0 && y+height/2<Math.min(76,bounds[3]))) return false;
  // A switcher snapshot may have a visible label inside a hidden container.
  let parent=v.superview();
  for (let i=0;parent && i<24;i++) {
    if (parent.isHidden() || parent.alpha()<.5) return false;
    parent=parent.superview();
  }
  return !parent;
}
function clockTone() {
  if (rescan<=0) findClocks();
  rescan--;
  let tone=null;
  for (const v of clocks) {
    try {
      if (!visibleClock(v)) continue;
      const value=lightText(v.textColor(),v);
      // Two different styles can coexist while switching apps.
      if (value===null || (tone!==null && value!==tone)) return null;
      tone=value;
    } catch (_) {}
  }
  if (tone===null) rescan=Math.min(rescan,lastAuto!==null ? 0 : 9);
  return tone;
}
function restore() {
  const t=target;
  target=null;
  clocks=[]; rescan=0; lastAuto=null;
  if (!t) return;
  try { if(t.written && same(t.label.textColor(),t.written)) t.label.setTextColor_(t.fg); } catch (_) {}
  try { t.label.setBackgroundColor_(t.bg); } catch (_) {}
  try { t.layer.setCornerRadius_(t.corner); } catch (_) {}
  try { t.layer.setMasksToBounds_(t.clip); } catch (_) {}
}
function apply(t) {
  const live=t.label.textColor();
  const tone=mode==='自动' ? clockTone() : null;
  if (t.applied && tone===lastAuto && same(live,t.applied)) return;
  // NetHUD may set a different color at any time. Preserve its most recent one for disable.
  if (!t.written || !same(live,t.written)) t.fg=live;
  const bright = tone ?? (mode==='白字深底' ? true : mode==='黑字浅底' ? false : lightText(t.fg,t.label));
  // Unknown or low-contrast colors use an explicit white-on-dark pair.
  const foreground=bright===false ? black : white;
  const background=tone!==null ? null : (bright===false ? light : dark);
  if (!same(live,foreground)) t.label.setTextColor_(foreground);
  t.written=same(t.fg,foreground) ? null : foreground;
  if (!t.applied || lastAuto!==tone || !same(t.applied,foreground)) t.label.setBackgroundColor_(background);
  if (mode==='自动' && (!t.applied || (lastAuto===null)!==(tone===null))) {
    log(tone===null ? 'NetHUD Contrast: 时钟不确定，使用对比底色' : 'NetHUD Contrast: 跟随时钟，透明底');
  }
  lastAuto=tone;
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
  const previous=mode;
  preferences();
  if (previous!==mode) { clocks=[]; rescan=0; lastAuto=null; }
  if (target) target.applied=null;
  tick();
}
onSwitch(configure);
onPrefs(()=>{ if(enabled) configure(true); });
every(.5,tick);
configure(true);
