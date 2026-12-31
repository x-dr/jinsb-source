// Run node test-nethud.cjs. Exercises only the packaged script with local mock UIKit objects.
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const pkg=require('./duobar-dual.json').packages.find(p=>p.id==='local.nethud.contrast');
assert.equal(pkg.script,fs.readFileSync(__dirname+'/nethud-contrast.js','utf8'));
const prefs=Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let tick,changed,toggle,windows=[],fallback=false,scans=0;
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
  cls:name=>name==='UIWindow'?windowClass:palette,views:name=>{assert.equal(name,'UIWindow');return windows},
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
