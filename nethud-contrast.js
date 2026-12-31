// NetHUD classic (34306/jinsb, tweak_sources/NetHUD/Tweak.x).
// Style existing single-line labels only. No counters, duplicate text or new window.
const linePattern = /^↑\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s\s+↓\s*\d+(?:[.,]\d+)?\s*[KMGT]?B\/s$/i;
let enabled=false, target=null, lines=[], scanIn=0, stableScans=0, wait=0, misses=0, warned=false;
let mode, dedupe, light, dark, white, black, report='';
function preferences() {
  const n = Number(pref('opacity') ?? 72);
  const alpha = (Number.isFinite(n) ? Math.min(100, Math.max(20,n)) : 72) / 100;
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
function traitStyle(label) {
  try {
    const tc = label.traitCollection?.();
    if (tc && (!tc.respondsToSelector_ || tc.respondsToSelector_('userInterfaceStyle'))) {
      const style = tc.userInterfaceStyle?.();
      if (Number.isInteger(style)) return style;
    }
  } catch (_) {}
  return null;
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
function valid(t, deep) {
  try {
    const {win,root,label}=t;
    if (win.isHidden() || (!t.hidden && label.isHidden()) || !same(label.window(),win)) return false;
    if (deep) {
      if (win.alpha()<.5 || root.isHidden() || root.alpha()<.5 || label.alpha()<.5 ||
          !same(label.superview(),root) || label.numberOfLines()!==1 || label.textAlignment()!==1) return false;
    }
    const text=String(label.text() || '').trim();
    if (!linePattern.test(text)) return false;
    t.textChanged=text!==t.previous;
    t.lenChanged=t.prevLen!==undefined && text.length!==t.prevLen;
    if (t.previous && t.textChanged) t.changes++;
    t.previous=text;
    t.prevLen=text.length;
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
  let scanned=false;
  if (!lines.length || (dedupe && scanIn--<=0)) {
    const prevCount=lines.length;
    findLines();
    scanned=true;
    // A previous instance may already be visible before NetHUD finishes startup.
    // Once a single line stays stable across consecutive checks, back off to 5 minutes.
    if (!target) {
      stableScans=0;
      scanIn=2;
    } else if (lines.length>1 || lines.length!==prevCount) {
      stableScans=0;
      scanIn=11;
    } else {
      stableScans=Math.min(stableScans+1,2);
      scanIn=stableScans>=2 ? 299 : 11;
    }
  }
  lines=lines.filter(t=>{
    if (valid(t,scanned || t!==target)) return true;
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
    stableScans=0;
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
  const m=/^(?:UIExtendedGrayColorSpace|UIDeviceWhiteColorSpace|UIExtendedSRGBColorSpace|UIDeviceRGBColorSpace|UIDisplayP3ColorSpace)\s+([\d.eE+\s-]+)$/.exec(String(resolved));
  if (m) {
    const parts=m[1].trim().split(/\s+/).map(Number);
    const alpha=parts.pop();
    if (Number.isFinite(alpha) && alpha>=.9 && (parts.length===1 || parts.length===3) && parts.every(Number.isFinite)) {
      const luma=parts.length===1 ? parts[0] : .2126*parts[0]+.7152*parts[1]+.0722*parts[2];
      if (luma<=.35) return false;
      if (luma>=.65) return true;
    }
  }
  return null;
}
// Keep the original NetHUD label and its layout. Ask UIKit to clear its own
// backing before drawing a new value, including when the text width changes.
function prepare(t) {
  const {label}=t;
  const layer=label.layer();
  t.bg=label.backgroundColor();
  t.corner=layer.cornerRadius();
  t.clip=layer.masksToBounds();
  t.layer=layer;
  layer.setCornerRadius_(3);
  layer.setMasksToBounds_(true);
  t.opaque=t.clears=undefined;
  try {
    if (label.isOpaque()) {
      label.setOpaque_(false);
      t.opaque=true;
    }
  } catch (_) {}
  try {
    if (!label.clearsContextBeforeDrawing()) {
      label.setClearsContextBeforeDrawing_(true);
      t.clears=false;
    }
  } catch (_) {}
}
function redraw(label) {
  try { label.setNeedsDisplay(); } catch (_) {}
}
function restoreStyle(t) {
  if (!t?.layer) return;
  try { if(t.written && same(t.label.textColor(),t.written)) t.label.setTextColor_(t.fg); } catch (_) {}
  try { t.label.setBackgroundColor_(t.bg ?? cls('UIColor').clearColor()); } catch (_) {}
  try { t.layer.setCornerRadius_(t.corner); } catch (_) {}
  try { t.layer.setMasksToBounds_(t.clip); } catch (_) {}
  try { if (t.opaque!==undefined) t.label.setOpaque_(t.opaque); } catch (_) {}
  try { if (t.clears!==undefined) t.label.setClearsContextBeforeDrawing_(t.clears); } catch (_) {}
  redraw(t.label);
  t.layer=t.written=t.applied=t.backdrop=null;
  t.traitStyle=undefined;
}
function restore() {
  restoreStyle(target);
  for (const t of lines) {
    try { suppress(t,false); } catch (_) {}
  }
  target=null; lines=[]; scanIn=0; stableScans=0; report='';
}
function apply(t) {
  if (!t.layer) prepare(t);
  const {label}=t;
  const live=label.textColor();
  const isDynamic=Boolean(t.written && t.fg && !same(t.fg,white) && !same(t.fg,black));
  const uiStyle=isDynamic ? traitStyle(label) : null;
  const dynamicTrait=isDynamic && uiStyle!==null && t.traitStyle!==undefined && uiStyle!==t.traitStyle;
  const restyle=!t.applied || !same(live,t.applied) || dynamicTrait;
  if (restyle) {
    if (!t.written || !same(live,t.written)) t.fg=live;
    // Same pairing as 1.0.0. Old “始终加底色” preferences use auto too.
    const bright=mode==='白字深底' ? true : mode==='黑字浅底' ? false : lightText(t.fg,label);
    const foreground=bright===false ? black : white;
    t.backdrop=bright===false ? light : dark;
    if (!same(live,foreground)) label.setTextColor_(foreground);
    t.written=same(t.fg,foreground) ? null : foreground;
    t.applied=foreground;
    t.traitStyle=(t.fg && !same(t.fg,white) && !same(t.fg,black)) ? (uiStyle ?? traitStyle(label)) : undefined;
  }
  // Never pass nil as a transparent colour. Repair a stale background even
  // when the native foreground hasn't changed.
  const repaint=!same(label.backgroundColor(),t.backdrop);
  if (repaint) label.setBackgroundColor_(t.backdrop);
  if (restyle || repaint || t.lenChanged) redraw(label);
  const state='网速行='+lines.length+' 隐藏='+lines.filter(v=>v.hidden).length+
    ' 经典配色='+(t.applied===white ? '白字深底' : '黑字浅底');
  if (state!==report) {
    report=state;
    log('NetHUD Contrast 1.3.2: '+state);
  }
}
function tick() {
  if (!enabled) return;
  if (wait>0) { wait--; return; }
  try {
    if (!selectLine()) {
      restore();
      if (++misses===3) log('NetHUD Contrast: 未找到顶部单行网速，请检查内置 NetHUD 是否已运行');
      wait=misses<3 ? 0 : misses<6 ? 14 : 59;
      return;
    }
    misses=0;
    apply(target);
    warned=false;
  } catch (e) {
    restore();
    wait=4;
    if (!warned) log('NetHUD Contrast: '+e);
    warned=true;
  }
}
function configure(on) {
  enabled=!!on;
  wait=misses=0;
  if (!enabled) return restore();
  preferences();
  scanIn=0;
  stableScans=0;
  if (target) target.applied=null;
  tick();
}
onSwitch(configure);
onPrefs(()=>{ if(enabled) configure(true); });
every(1,tick);
configure(true);
