// Run node test-nethud.cjs. Exercises only the packaged script with local mock UIKit objects.
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const pkg=require('./duobar-dual.json').packages.find(p=>p.id==='local.nethud.contrast');
assert.equal(pkg.script,fs.readFileSync(__dirname+'/nethud-contrast.js','utf8'));
const prefs=Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let tick,changed,toggle,windows=[],fallback=false,scans=0,clockViews=[],clockScans=0;
const logs=[];
let barViews=[], batteryViews=[], barScans=0;
const scene={}, cleanup=new Set();
const color=(v,alpha=1)=>({
  v,alpha,isEqual_(other){return v===other?.v && alpha===other?.alpha},
  colorWithAlphaComponent_:a=>color(v,a)
});
const palette={whiteColor:()=>color(1),blackColor:()=>color(0)};
const windowClass={allWindowsIncludingInternalWindows_onlyVisibleWindows_(){
  scans++;if(fallback)throw Error('window list unavailable');return windows;
}};
function make(speed='↑ 0 B/s  ↓ 4.0 KB/s',level=1e8) {
  const layer={radius:0,clip:false,cornerRadius(){return this.radius},masksToBounds(){return this.clip},
    setCornerRadius_(v){this.radius=v},setMasksToBounds_(v){this.clip=v}};
  const label={speed,fg:color(1),bg:null,lines:1,align:1,writes:0,x:163,y:2,width:76,hidden:false,
    isHidden(){return this.hidden},setHidden_(v){this.hidden=v;this.writes++},alpha:()=>1,
    superview:()=>root,bounds(){return [0,0,this.width,11]},
    convertRect_toView_(){return [this.x,this.y,this.width,11]},
    text(){return this.speed},window(){return this.detached?null:win},layer:()=>layer,
    numberOfLines(){return this.lines},textAlignment(){return this.align},
    isKindOfClass_:t=>t==='UILabel',textColor(){return this.fg},backgroundColor(){return this.bg},
    setTextColor_(v){this.fg=v;this.writes++},setBackgroundColor_(v){this.bg=v;this.writes++},
    traitCollection:()=>({})};
  const root={isUserInteractionEnabled:()=>false,subviews:()=>[label],isHidden:()=>false,alpha:()=>1};
  const win={isHidden(){return !!this.hidden},windowLevel:()=>level,isEqual_:o=>o===win,
    alpha:()=>1,scene,windowScene(){return this.scene},frame:()=>[0,0,402,874],
    isUserInteractionEnabled(){return !!this.interactive},rootViewController:()=>({viewIfLoaded:()=>root})};
  return {label,layer,win};
}
const context=vm.createContext({
  cls:name=>name==='UIWindow'?windowClass:palette,views:name=>{
    if (name==='STUIStatusBarStringView') { clockScans++;return clockViews; }
    if (name==='STUIStatusBar') { barScans++;return barViews; }
    if (name==='_UIBatteryView') return batteryViews;
    assert.equal(name,'UIWindow');return windows;
  },
  whenGone:(v,sel,x)=>{assert.equal(sel,'setHidden:');assert.equal(x,0);cleanup.add(v)},
  every:(dt,fn)=>{assert.equal(dt,.5);tick=fn},pref:key=>prefs[key],
  onPrefs:fn=>changed=fn,onSwitch:fn=>toggle=fn,log:s=>logs.push(s)
});
function check(t,fg,alpha=.72) {
  assert.equal(t.label.fg.v,fg);assert.equal(t.label.bg.v,1-fg);
  assert.equal(t.label.bg.alpha,alpha);assert.equal(t.layer.radius,3);assert.equal(t.layer.clip,true);
}
function restored(t){
  assert.equal(t.label.bg,null);assert.equal(t.layer.radius,0);assert.equal(t.layer.clip,false);
}
const decoys=[make('13:28'),make(undefined,999),make(),make(),make(),make('↑ 0 B/s')];
decoys[2].win.interactive=true;decoys[3].label.lines=2;decoys[4].win.hidden=true;
windows=decoys.map(d=>d.win);
vm.runInContext(pkg.script,context);
for(const d of decoys)assert.equal(d.label.writes,0);
const a=make();windows.push(a.win);tick();tick();check(a,1);
const before=[a.label.writes,scans];
a.label.speed='↑ 2,7 MB/s  ↓ 3.20 MB/s';
for(let i=0;i<10;i++)tick();
assert.deepEqual([a.label.writes,scans],[before[0],before[1]+1]); // One delayed startup lookup.
a.label.fg=color(0);tick();check(a,0);
a.label.fg=color(1);tick();check(a,1);
prefs.style='黑字浅底';prefs.opacity=84;changed();check(a,0,.84);
a.label.fg=color(1);tick();check(a,0,.84);
toggle(false);restored(a);assert.equal(a.label.fg.v,1);
tick();restored(a);
prefs.style='白字深底';prefs.opacity=-1;a.label.fg=color(0);toggle(true);check(a,1,.6);
prefs.opacity=101;changed();check(a,1,1);
a.win.hidden=true;tick();restored(a);assert.equal(a.label.fg.v,0);
fallback=true;const b=make();windows=[b.win];tick();tick();check(b,1,1);
b.label.speed='Not a speed';tick();restored(b);
prefs.style='自动';prefs.opacity=72;
const c=make();c.label.fg={isEqual_:()=>false,resolvedColorWithTraitCollection_:()=>color(0)};
const dynamic=c.label.fg;windows=[c.win];changed();check(c,0);
toggle(false);restored(c);assert.equal(c.label.fg,dynamic);
c.label.fg=color(.5);toggle(true);check(c,1);toggle(false);assert.equal(c.label.fg.v,.5);
assert.ok(!logs.some(s=>s.includes('Error')));
assert.ok(!logs.some(s=>s.includes('B/s')));
assert.ok(decoys.every(t=>t.label.writes===0));
console.log('NetHUD: delayed startup, matching, tint changes, overrides, opacity, fallback, replacement and restore passed.');

function clock(first,tone) {
  const container={hidden:false,opacity:1,isHidden(){return this.hidden},alpha(){return this.opacity},
    superview:()=>null,bounds:()=>[0,0,402,874]};
  return {container,first,fg:color(tone),x:51,y:24,
    window(){return this.detached?null:container},text(){return this.first},textColor(){return this.fg},
    isHidden(){return !!this.hidden},alpha:()=>1,traitCollection:()=>({}),bounds:()=>[0,0,45,20],
    convertRect_toView_(){return [this.x,this.y,45,20]},superview(){return this.parent||container}};
}
function transparent(t,fg) {
  assert.equal(t.label.fg.v,fg);
  assert.equal(t.label.bg,null);
}
const phone=make(), time=clock('13:42',0), other=clock('1:42 PM',1);
other.hidden=true;
windows=[phone.win];fallback=false;
clockViews=[clock('5G',1),clock('1.25 MB/s',1),other,time];
toggle(true);
transparent(phone,0); // The reported mismatch: white native NetHUD, black clock.
const writes=phone.label.writes, lookups=clockScans;
for (let n=0;n<8;n++) tick();
assert.deepEqual([phone.label.writes,clockScans],[writes,lookups]);
time.fg=color(1);time.first='下午 1:43\n周四';tick();transparent(phone,1);
time.first=null;time.attributedText=()=>({string:()=>'13:43\n周四'});tick();transparent(phone,1);
prefs.opacity=64;changed();transparent(phone,1);
prefs.opacity=72;changed();assert.equal(clockScans,lookups);
time.first='1.43.25 PM';time.fg=color(0);tick();transparent(phone,0);
phone.label.fg=color(1);tick();transparent(phone,0);
other.hidden=false;tick();check(phone,1); // Transition, conflicting clocks
other.parent={isHidden:()=>true,alpha:()=>1,superview:()=>other.container};
tick();transparent(phone,0);
time.y=350;tick();check(phone,1);
time.y=20;time.x=-100;tick();check(phone,1);
time.x=51;time.container.opacity=0;tick();check(phone,1);
time.container.opacity=1;time.fg={isEqual_:()=>false,resolvedColorWithTraitCollection_:()=>color(0)};
tick();transparent(phone,0);
time.fg={isEqual_:()=>false,toString:()=> 'UIExtendedSRGBColorSpace 1 1 1 1'};
tick();transparent(phone,1);
time.fg=color(.45);tick();check(phone,1);
time.fg=color(0);tick();transparent(phone,0);
time.detached=true;clockViews=[clock('13:45',1)];tick();check(phone,1);
tick();transparent(phone,1);
clockViews[0].fg=color(0);tick();transparent(phone,0);
prefs.style='始终加底色';changed();check(phone,1);
const fixedScans=clockScans;
prefs.style='黑字浅底';changed();check(phone,0);
prefs.style='白字深底';changed();check(phone,1);
assert.equal(clockScans,fixedScans);
prefs.style='自动';changed();transparent(phone,0);
toggle(false);restored(phone);assert.equal(phone.label.fg.v,1);
assert.ok(!logs.some(s=>/13:4|B\/s|Error/.test(s)));
console.log('NetHUD: clock tint, transparency, conflicts, hidden ancestors, detached views, fixed modes and restoration passed.');

function statusBar(tone) {
  const bar=clock('',tone);
  bar.isKindOfClass_=s=>s==='STUIStatusBar';
  bar.foregroundColor=()=>bar.fg;
  bar.respondsToSelector_=s=>s==='foregroundColor' && !!bar.foregroundColor;
  const pct=clock('81%',tone);
  pct.isKindOfClass_=s=>s==='UILabel';
  const ink={isKindOfClass_:s=>s==='UIImageView',tintColor:()=>pct.fg};
  const panel=clock('',tone);
  panel.parent=bar;
  panel.window=()=>bar.window();
  panel.x=306;
  panel.subviews=()=>[ink,{},pct,{isKindOfClass_:s=>s==='UILabel'},{}];
  bar.viewWithTag_=tag=>tag===26083200 ? bar.panel : null;
  return Object.assign(bar,{panel,pct});
}
const widget=make(), bar=statusBar(0);
clockViews=[];barViews=[bar];windows=[widget.win];
toggle(true);transparent(widget,0);
assert.match(logs.at(-1),/网速行=1 隐藏=0 取色=双卡胶囊.*未找到时钟.*黑字透明底/);
const cached=[logs.length,barScans,clockScans,widget.label.writes];
for (let i=0;i<10;i++) tick();
assert.deepEqual([logs.length,barScans,clockScans,widget.label.writes],cached);
bar.pct.fg=color(1);tick();transparent(widget,1); // Home screen, no rediscovery.
bar.pct.hidden=true;bar.pct.fg=color(0);bar.fg=color(1);
tick();transparent(widget,0); // No percentage: template ink, never charge progress.
bar.panel.hidden=true;tick();transparent(widget,1);
assert.match(logs.at(-1),/取色=状态栏/);
bar.hidden=true;tick();check(widget,1);
bar.hidden=false;bar.foregroundColor=null;tick();check(widget,1);
bar.panel.hidden=false;tick();transparent(widget,0);
bar.convertRect_toView_=()=>[0,0,402,874];tick();transparent(widget,0);
toggle(false);restored(widget);assert.equal(widget.label.fg.v,1);
const conflicting=statusBar(1);
barViews=[bar,conflicting];clockViews=[clock('13:51',0),clock('13:51',1)];
toggle(true);check(widget,1);assert.match(logs.at(-1),/状态栏颜色冲突/);
conflicting.panel.hidden=true;tick();transparent(widget,0);
assert.match(logs.at(-1),/双卡胶囊.*时钟颜色冲突/);
clockViews[0].hidden=true;tick();transparent(widget,1);
assert.match(logs.at(-1),/取色=时钟/);
toggle(false);
barViews=[];batteryViews=[{superview:()=>bar}];
clockViews=[clock('13:51',1)];clockViews[0].hidden=true;
toggle(true);transparent(widget,0);assert.match(logs.at(-1),/双卡胶囊.*时钟不可见/);
clockViews[0].hidden=false;clockViews[0].fg=color(.4);tick();transparent(widget,0);
clockViews[0].first='\u206613∶52\u2069';clockViews[0].fg=color(1);tick();transparent(widget,1);
toggle(false);batteryViews=[];
console.log('NetHUD: capsule tint, hidden percentage, status bar, conflicting sources, cached discovery and clock recovery passed.');

const old=make(), current=make('↑ 30 B/s  ↓ 2.0 KB/s');
clockViews=[clock('13:52',0)];
windows=[old.win];
toggle(true);transparent(old,0);
current.label.width=90;current.label.x=156;
windows.push(current.win);
for (let i=0;i<6;i++) tick();
assert.equal(current.label.hidden,true);
assert.match(logs.at(-1),/网速行=2 隐藏=1/);
current.label.speed='↑ 20 B/s  ↓ 5.0 KB/s';tick();
current.label.speed='↑ 15 B/s  ↓ 1.0 KB/s';tick();
assert.equal(old.label.hidden,true);restored(old);assert.equal(old.label.fg.v,1);
assert.equal(current.label.hidden,false);transparent(current,0);
assert.ok(cleanup.has(old.label) && cleanup.has(current.label));
const stable=[current.label.writes,old.label.writes,scans,logs.length];
for (let i=0;i<48;i++) tick();
assert.deepEqual([current.label.writes,old.label.writes,scans,logs.length],
                 [stable[0],stable[1],stable[2]+2,stable[3]]);
prefs.dedupe=false;changed();assert.equal(old.label.hidden,false);
prefs.dedupe=true;changed();assert.equal(old.label.hidden,true);
old.label.y=32;tick();assert.equal(old.label.hidden,false);
old.label.y=2;tick();assert.equal(old.label.hidden,true);
current.win.hidden=true;tick();
assert.equal(old.label.hidden,false);transparent(old,0);restored(current);
toggle(false);restored(old);
current.win.hidden=false;toggle(true);
assert.equal(old.label.hidden,true);
old.label.speed='Other';tick();
assert.equal(old.label.hidden,false);
toggle(false);restored(current);
old.label.speed='↑ 0 B/s  ↓ 1.0 KB/s';
toggle(true);assert.equal(old.label.hidden,true);
toggle(false);assert.equal(old.label.hidden,false);restored(old);restored(current);
console.log('NetHUD: delayed duplicates, unequal widths, stale copy, toggles, movement, hidden winner and restoration passed.');

const untouched=[make(),make(),make(),make(),make(),make(),make()];
untouched[0].win.scene={isEqual_:()=>false};
untouched[1].label.y=27;
untouched[2].label.x=30;
untouched[3].label.hidden=true;
untouched[4].label.convertRect_toView_=()=>null;
untouched[5].label.lines=2;
untouched[6].label.align=2;
windows=[...untouched.map(d=>d.win),current.win,current.win];
toggle(true);transparent(current,0);
assert.match(logs.at(-1),/网速行=5 隐藏=0/);
for(let i=0;i<25;i++) tick();
toggle(false);
assert.ok(untouched.every(t=>t.label.writes===0 && !cleanup.has(t.label)));
assert.ok(untouched[3].label.hidden);
// UIKit can wrap the same label and scene in different bridge proxies on each read.
const twin=make(), host=make();
twin.win.scene={isEqual_:v=>v===scene};
host.win.scene={isEqual_:v=>v===twin.win.scene};
const root=host.win.rootViewController().viewIfLoaded();
root.subviews=()=>[Object.assign(Object.create(host.label),{
  isEqual_:v=>host.label.isPrototypeOf(v),
  setTextColor_:v=>host.label.setTextColor_(v),setBackgroundColor_:v=>host.label.setBackgroundColor_(v)
})];
windows=[twin.win,host.win];toggle(true);
for(let i=0;i<32;i++) tick();
assert.match(logs.at(-1),/网速行=2 隐藏=1/);
assert.equal(twin.label.hidden,true);
assert.equal(host.label.hidden,false);transparent(host,0);
toggle(false);restored(host);assert.equal(twin.label.hidden,false);
assert.ok(!logs.some(s=>/13:|B\/s|Error|81%/.test(s)));
assert.equal(pkg.version,'1.2.0');
console.log('NetHUD: separate scenes, non-overlapping, hidden, invalid and duplicate references left untouched. No rate, time or battery content in logs.');
