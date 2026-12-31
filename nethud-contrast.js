// NetHUD classic (34306/jinsb, tweak_sources/NetHUD/Tweak.x).
// Style existing single-line labels only. No counters, duplicate text or new window.
const linePattern = /^↑\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s\s+↓\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s$/i;
let enabled=false, target=null, lines=[], scanIn=0, wait=0, misses=0, warned=false;
let mode, dedupe, light, dark, white, black, report='';
let clocks=[], bars=null, rescan=0, lastAuto=null, source='';
function preferences() {
  const n = Number(pref('opacity') ?? 72);
  const alpha = (Number.isFinite(n) ? Math.min(100, Math.max(60,n)) : 72) / 100;
  mode = pref('style') || '自动';
  dedupe = !!(pref('dedupe') ?? true);
  const colors = cls('UIColor');
  white = colors.whiteColor();
  black = colors.blackColor();
  light = white.colorWithAlphaComponent_(alpha);
  dark = black.colorWithAlphaComponent_(alpha);
}
function same(a,b) {
  return a === b || !!(a && b && a.isEqual_?.(b));
}
function findLines() {
  let windows;
  try {
    windows = cls('UIWindow').allWindowsIncludingInternalWindows_onlyVisibleWindows_(true,true);
  } catch (_) {}
  if (!windows?.length) windows = views('UIWindow');
  for (const win of windows) {
    try {
      if (win.windowLevel() !== 100000000 || win.isHidden() || win.isUserInteractionEnabled()) continue;
      const root = win.rootViewController()?.viewIfLoaded();
      if (!root || root.isUserInteractionEnabled()) continue;
      for (const label of root.subviews()) {
        if (!label.isKindOfClass_('UILabel') || label.numberOfLines() !== 1 ||
            label.textAlignment() !== 1 || label.isHidden() ||
            !linePattern.test(String(label.text() || '').trim())) continue;
        // A second lookup may return another JS proxy for the same UILabel.
        if (!lines.some(t=>same(label,t.label))) lines.push({win,root,label,hidden:false,changes:0});
      }
    } catch (_) {}
  }
}
function valid(t) {
  try {
    const {win,root,label}=t;
    if (win.isHidden() || win.alpha()<.5 || root.isHidden() || root.alpha()<.5 ||
        label.alpha()<.5 || (!t.hidden && label.isHidden()) || !same(label.window(),win) ||
        !same(label.superview(),root) || label.numberOfLines()!==1 || label.textAlignment()!==1) return false;
    const text=String(label.text() || '').trim();
    if (!linePattern.test(text)) return false;
    if (t.previous && text!==t.previous) t.changes++;
    t.previous=text;
    return true;
  } catch (_) { return false; }
}
// NetHUD lays out its one-line label at the top centre of a full-screen window.
// Only suppress coincident labels in the same scene, never a window or a sibling control.
function overlaps(a,b) {
  try {
    const scene=a.win.windowScene();
    if (!scene || !same(scene,b.win.windowScene())) return false;
    function position(t) {
      const [wx,wy,ww]=t.win.frame();
      const [x,y,w,h]=t.label.convertRect_toView_(t.label.bounds(),t.win);
      if (!(w>0 && h>0 && y>=-1 && y<60 && Math.abs(x+w/2-ww/2)<=3)) return null;
      return [wx+x+w/2,wy+y,h];
    }
    const left=position(a), right=position(b);
    if (!left || !right) return false;
    const [x,y,h]=left, [cx,cy,ch]=right;
    return Math.abs(x-cx)<=3 && Math.min(y+h,cy+ch)-Math.max(y,cy)>=Math.min(h,ch)*.6;
  } catch (_) { return false; }
}
function suppress(t,hide) {
  if (!hide && !t.hidden) return;
  if (hide && !t.registered && typeof whenGone==='function') {
    whenGone(t.label,'setHidden:',0);
    t.registered=true;
  }
  if (t.label.isHidden()!==hide) t.label.setHidden_(hide);
  t.hidden=hide;
}
function selectLine() {
  if (!lines.length || scanIn--<=0) {
    findLines();
    // A previous instance may already be visible before NetHUD finishes startup.
    scanIn=!target ? 5 : 23;
  }
  lines=lines.filter(t=>{
    if (valid(t)) return true;
    suppress(t,false);
    return false;
  });
  let next=lines.includes(target) ? target : lines[lines.length-1];
  if (next && dedupe && lines.length>1) {
    // Two actual changes on the other line while ours stands still suggest a stale copy.
    if (next.changes) for (const t of lines) t.changes=0;
    const active=lines.find(t=>t!==next && t.changes>=2 && overlaps(next,t));
    if (active) next=active;
  }
  if (next!==target) {
    restoreStyle(target);
    target=next || null;
    for (const t of lines) t.changes=0;
  }
  for (const t of lines) suppress(t,dedupe && t!==target && overlaps(target,t));
  return target;
}
function lightText(color,label) {
  if (!color) return null;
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
  const first=String(text || '').split(/[\r\n]/,1)[0].replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim();
  return /^[\p{L}.\s]{0,8}\p{Nd}{1,2}[:.：∶]\p{Nd}{2}(?:[:.：∶]\p{Nd}{2})?[\p{L}.\s]{0,8}$/u.test(first);
}
function findClocks() {
  clocks=[];
  bars=null;
  try {
    for (const v of views('STUIStatusBarStringView')) {
      try { if (isTime(v)) clocks.push(v); } catch (_) {}
    }
  } catch (_) {}
  rescan=clocks.length ? 60 : 12;
}
function visible(v) {
  const w=v.window();
  if (!w || w.isHidden() || w.alpha()<.5 || v.isHidden() || v.alpha()<.5) return false;
  const [x,y,width,height]=v.convertRect_toView_(v.bounds(),w);
  const bounds=w.bounds();
  if (!(width>0 && height>0 && x+width/2>=0 && x+width/2<bounds[2] &&
        y+height/2>=0 && y+height/2<Math.min(76,bounds[3]))) return false;
  // Ignore switcher snapshots and views inside a hidden status bar.
  let parent=v.superview();
  for (let i=0;parent && i<24;i++) {
    if (parent.isHidden() || parent.alpha()<.5) return false;
    if (same(parent,w)) return true;
    parent=parent.superview();
  }
  return !parent;
}
function findBars() {
  bars=[];
  try { bars=Array.from(views('STUIStatusBar')); } catch (_) {}
  if (bars.length) return;
  // Same path as DuoBar. Its original battery view may be hidden but still mounted.
  try {
    for (const battery of views('_UIBatteryView')) {
      try {
        let v=battery.superview();
        for (let i=0;v && i<14;i++,v=v.superview()) {
          if (v.isKindOfClass_('STUIStatusBar')) {
            if (!bars.some(b=>same(b,v))) bars.push(v);
            break;
          }
        }
      } catch (_) {}
    }
  } catch (_) {}
}
function capsuleTone(bar) {
  // DuoBar tints the first image (ink) and percentage alike. The next image
  // is the green/red charge ring, which must never drive the speed colour.
  const panel=bar.viewWithTag_(26083200);
  if (!panel || !visible(panel)) return null;
  const parts=panel.subviews();
  if (parts.length!==5 || !parts[0].isKindOfClass_('UIImageView') ||
      !parts[2].isKindOfClass_('UILabel') || !parts[3].isKindOfClass_('UILabel')) return null;
  const pct=parts[2];
  if (!pct.isHidden() && pct.alpha()>=.5) {
    const tone=lightText(pct.textColor(),pct);
    if (tone!==null) return tone;
  }
  return lightText(parts[0].tintColor(),parts[0]);
}
function autoTone() {
  if (rescan--<=0) findClocks();
  const values=new Set();
  let visibleClocks=0;
  for (const v of clocks) {
    try {
      if (!isTime(v) || !visible(v)) continue;
      visibleClocks++;
      values.add(lightText(v.textColor(),v));
    } catch (_) {}
  }
  if (values.size===1 && !values.has(null)) {
    source='时钟';
    return values.values().next().value;
  }
  const reason=!clocks.length ? '未找到时钟' : !visibleClocks ? '时钟不可见' :
    values.size>1 ? '时钟颜色冲突' : '时钟颜色未知';
  // Cache candidate views, never their tint. Re-read on every appearance change.
  if (bars===null) findBars();
  const capsules=new Set(), foregrounds=new Set();
  for (const bar of bars) {
    try {
      const tint=capsuleTone(bar);
      if (tint!==null) capsules.add(tint);
      else if (visible(bar) && bar.respondsToSelector_('foregroundColor')) {
        const fg=lightText(bar.foregroundColor(),bar);
        if (fg!==null) foregrounds.add(fg);
      }
    } catch (_) {}
  }
  const tones=capsules.size ? capsules : foregrounds;
  rescan=Math.min(rescan,source==='时钟' ? 0 : 11);
  if (tones.size===1 && (capsules.size || values.size<2)) {
    source=(capsules.size ? '双卡胶囊' : '状态栏')+'（'+reason+'）';
    return tones.values().next().value;
  }
  if (lastAuto!==null) rescan=0;
  source='对比底色（'+(tones.size>1 ? '状态栏颜色冲突' : reason)+'）';
  return null;
}
function restoreStyle(t) {
  if (!t?.layer) return;
  try { if(t.written && same(t.label.textColor(),t.written)) t.label.setTextColor_(t.fg); } catch (_) {}
  try { t.label.setBackgroundColor_(t.bg); } catch (_) {}
  try { t.layer.setCornerRadius_(t.corner); } catch (_) {}
  try { t.layer.setMasksToBounds_(t.clip); } catch (_) {}
  t.layer=t.written=t.applied=null;
}
function restore() {
  restoreStyle(target);
  for (const t of lines) {
    try { suppress(t,false); } catch (_) {}
  }
  target=null; lines=[]; scanIn=0; report='';
  clocks=[]; bars=null; rescan=0; lastAuto=null; source='';
}
function apply(t) {
  const live=t.label.textColor();
  if (!t.layer) {
    const layer=t.label.layer();
    t.bg=t.label.backgroundColor();
    t.corner=layer.cornerRadius();
    t.clip=layer.masksToBounds();
    t.layer=layer;
    layer.setCornerRadius_(3);
    layer.setMasksToBounds_(true);
  }
  const tone=mode==='自动' ? autoTone() : null;
  const state='网速行='+lines.length+' 隐藏='+lines.filter(v=>v.hidden).length+
    ' 取色='+(mode==='自动' ? source : mode)+(tone===null ? '' : tone ? ' 白字透明底' : ' 黑字透明底');
  if (state!==report) {
    report=state;
    log('NetHUD Contrast 1.2.0: '+state);
  }
  if (t.applied && tone===lastAuto && same(live,t.applied)) return;
  // NetHUD may set a different color at any time. Preserve its most recent one for disable.
  if (!t.written || !same(live,t.written)) t.fg=live;
  const bright = tone ?? (mode==='白字深底' ? true : mode==='黑字浅底' ? false : lightText(t.fg,t.label));
  const foreground=bright===false ? black : white;
  const background=tone!==null ? null : (bright===false ? light : dark);
  if (!same(live,foreground)) t.label.setTextColor_(foreground);
  t.written=same(t.fg,foreground) ? null : foreground;
  if (!t.applied || lastAuto!==tone || !same(t.applied,foreground)) t.label.setBackgroundColor_(background);
  lastAuto=tone;
  t.applied=foreground;
}
function tick() {
  if (!enabled) return;
  if (wait>0) { wait--; return; }
  try {
    if (!selectLine()) {
      restore();
      if (++misses===6) log('NetHUD Contrast: 未找到顶部单行网速，请检查内置 NetHUD 是否已运行');
      wait=misses<6 ? 1 : 29;
      return;
    }
    misses=0;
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
  if (previous!==mode) { clocks=[]; bars=null; rescan=0; lastAuto=null; source=''; }
  if (target) target.applied=null;
  tick();
}
onSwitch(configure);
onPrefs(()=>{ if(enabled) configure(true); });
every(.5,tick);
configure(true);
