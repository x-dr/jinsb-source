// Run node test-nethud.cjs. Exercises only the packaged script with local mock UIKit objects.
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const pkg=require('./duobar-dual.json').packages.find(p=>p.id==='local.nethud.contrast');
assert.equal(pkg.script,fs.readFileSync(__dirname+'/nethud-contrast.js','utf8'));
const prefs=Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let tick,changed,toggle,windows=[],fallback=false,scans=0,clockViews=[],clockScans=0;
const logs=[];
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
  const label={speed,fg:color(1),bg:null,lines:1,align:1,writes:0,
    text(){return this.speed},window(){return this.detached?null:win},layer:()=>layer,
    numberOfLines(){return this.lines},textAlignment(){return this.align},
    isKindOfClass_:t=>t==='UILabel',textColor(){return this.fg},backgroundColor(){return this.bg},
    setTextColor_(v){this.fg=v;this.writes++},setBackgroundColor_(v){this.bg=v;this.writes++},
    traitCollection:()=>({})};
  const root={isUserInteractionEnabled:()=>false,subviews:()=>[label]};
  const win={isHidden(){return !!this.hidden},windowLevel:()=>level,isEqual_:o=>o===win,
    isUserInteractionEnabled(){return !!this.interactive},rootViewController:()=>({viewIfLoaded:()=>root})};
  return {label,layer,win};
}
const context=vm.createContext({
  cls:name=>name==='UIWindow'?windowClass:palette,views:name=>{
    if (name==='STUIStatusBarStringView') { clockScans++;return clockViews; }
    assert.equal(name,'UIWindow');return windows;
  },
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
assert.deepEqual([a.label.writes,scans],before);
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
