// Run node test-nethud.cjs. Exercises only the packaged script with local mock UIKit objects.
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const sourceRaw=fs.readFileSync(__dirname+'/source.json','utf8');
assert.equal(sourceRaw,fs.readFileSync(__dirname+'/duobar-dual.json','utf8'));
const pkg=JSON.parse(sourceRaw).packages.find(p=>p.id==='local.nethud.contrast');
assert.equal(pkg.script,fs.readFileSync(__dirname+'/nethud-contrast.js','utf8'));
const prefs=Object.fromEntries(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
let tick,changed,toggle,windows=[],fallback=false,scans=0;
const logs=[];
const lookups=[];
const scene={}, cleanup=new Set();
const color=(v,alpha=1)=>({
  v,alpha,isEqual_(other){return v===other?.v && alpha===other?.alpha},
  colorWithAlphaComponent_:a=>color(v,a)
});
const palette={clearColor:()=>color(0,0),whiteColor:()=>color(1),blackColor:()=>color(0)};
const windowClass={allWindowsIncludingInternalWindows_onlyVisibleWindows_(){
  scans++;if(fallback)throw Error('window list unavailable');return windows;
}};
function make(speed='↑ 0 B/s  ↓ 4.0 KB/s',level=1e8) {
  const layer={radius:0,clip:false,cornerRadius(){return this.radius},masksToBounds(){return this.clip},
    setCornerRadius_(v){this.radius=v},setMasksToBounds_(v){this.clip=v}};
  const label={speed,fg:color(1),bg:null,lines:1,align:1,writes:0,x:163,y:2,width:76,hidden:false,
    opaque:true,clears:false,redraws:0,uiStyle:null,traitReads:0,
    isOpaque(){return this.opaque},setOpaque_(v){this.opaque=v},
    clearsContextBeforeDrawing(){return this.clears},setClearsContextBeforeDrawing_(v){this.clears=v},
    setNeedsDisplay(){this.redraws++},
    isHidden(){return this.hidden},setHidden_(v){this.hidden=v;this.writes++},alpha:()=>1,
    superview:()=>root,bounds(){return [0,0,this.width,11]},
    convertRect_toView_(){return [this.x,this.y,this.width,11]},
    text(){return this.speed},window(){return this.detached?null:win},layer:()=>layer,
    numberOfLines(){return this.lines},textAlignment(){return this.align},
    isKindOfClass_:t=>t==='UILabel',textColor(){return this.fg},backgroundColor(){return this.bg},
    setTextColor_(v){this.fg=v;this.writes++},setBackgroundColor_(v){if(!v)throw Error('nil background');this.bg=v;this.writes++},
    traitCollection(){
      this.traitReads++;
      return this.uiStyle===null ? {} : {
        respondsToSelector_:s=>s==='userInterfaceStyle',
        userInterfaceStyle:()=>this.uiStyle
      };
    }};
  const root={isUserInteractionEnabled:()=>false,subviews:()=>[label],isHidden:()=>false,alpha:()=>1};
  const win={isHidden(){return !!this.hidden},windowLevel:()=>level,isEqual_:o=>o===win,
    alpha:()=>1,scene,windowScene(){return this.scene},frame:()=>[0,0,402,874],
    isUserInteractionEnabled(){return !!this.interactive},rootViewController:()=>({viewIfLoaded:()=>root})};
  return {label,layer,win};
}
const context=vm.createContext({
  cls:name=>name==='UIWindow'?windowClass:palette,views:name=>{
    if (name!=='UIWindow') lookups.push(name);
    assert.equal(name,'UIWindow');return windows;
  },
  whenGone:(v,sel,x)=>{assert.equal(sel,'setHidden:');assert.equal(x,0);cleanup.add(v)},
  every:(dt,fn)=>{assert.equal(dt,1);tick=fn},pref:key=>prefs[key],
  onPrefs:fn=>changed=fn,onSwitch:fn=>toggle=fn,log:s=>logs.push(s)
});
function check(t,fg,alpha=.72) {
  assert.equal(t.label.fg.v,fg);assert.equal(t.label.bg.v,1-fg);
  assert.equal(t.label.bg.alpha,alpha);assert.equal(t.layer.radius,3);assert.equal(t.layer.clip,true);
}
function restored(t){
  assert.equal(t.label.bg.alpha,0);assert.equal(t.layer.radius,0);assert.equal(t.layer.clip,false);
}
const decoys=[make('13:28'),make(undefined,999),make(),make(),make(),make('↑ 0 B/s')];
decoys[2].win.interactive=true;decoys[3].label.lines=2;decoys[4].win.hidden=true;
windows=decoys.map(d=>d.win);
vm.runInContext(pkg.script,context);
for(const d of decoys)assert.equal(d.label.writes,0);
const a=make();windows.push(a.win);tick();check(a,1);
const before=[a.label.writes,scans,a.label.traitReads];
a.label.speed='↑ 2,7 MB/s  ↓ 3.20 MB/s';
for(let i=0;i<5;i++)tick();
assert.deepEqual([a.label.writes,scans,a.label.traitReads],[before[0],before[1]+1,before[2]]); // One startup lookup, zero trait reads for static white.
a.label.fg=color(0);tick();check(a,0);
a.label.fg=color(1);tick();check(a,1);
prefs.style='黑字浅底';prefs.opacity=84;changed();check(a,0,.84);
a.label.fg=color(1);tick();check(a,0,.84);
toggle(false);restored(a);assert.equal(a.label.fg.v,1);
tick();restored(a);
prefs.style='白字深底';prefs.opacity=-1;a.label.fg=color(0);toggle(true);check(a,1,.2);
prefs.opacity=34;changed();check(a,1,.34);
prefs.opacity=101;changed();check(a,1,1);
a.win.hidden=true;tick();restored(a);assert.equal(a.label.fg.v,0);
fallback=true;const b=make();windows=[b.win];tick();check(b,1,1);
b.label.speed='Not a speed';tick();restored(b);
prefs.style='自动';prefs.opacity=72;
const c=make();c.label.uiStyle=1;
const dynamic={
  isEqual_:()=>false,
  resolvedColorWithTraitCollection_:tc=>color(tc.userInterfaceStyle?.()===2 ? 1 : 0)
};
c.label.fg=dynamic;windows=[c.win];changed();check(c,0);
// Dynamic semantic color follows system traitCollection flips without NetHUD re-setting textColor.
c.label.uiStyle=2;tick();check(c,1);
c.label.uiStyle=1;tick();check(c,0);
toggle(false);restored(c);assert.equal(c.label.fg,dynamic);
c.label.fg=color(.5);toggle(true);check(c,1);toggle(false);assert.equal(c.label.fg.v,.5);
// Scientific notation and luminance-based parsing for non-gray colors.
const sciDark={isEqual_:()=>false,toString:()=>'UIExtendedSRGBColorSpace 1e-05 1e-05 1e-05 1'};
const brightYellow={isEqual_:()=>false,toString:()=>'UIExtendedSRGBColorSpace 0.95 0.95 0.2 1'};
const darkNavy={isEqual_:()=>false,toString:()=>'UIExtendedSRGBColorSpace 0.1 0.1 0.4 1'};
c.label.uiStyle=null;
c.label.fg=sciDark;toggle(true);check(c,0);
c.label.fg=brightYellow;tick();check(c,1);
c.label.fg=darkNavy;tick();check(c,0);
toggle(false);
assert.ok(!logs.some(s=>s.includes('Error')));
assert.ok(!logs.some(s=>s.includes('B/s')));
assert.ok(decoys.every(t=>t.label.writes===0));
console.log('NetHUD: 1s cadence, lazy trait reads, tint/trait changes, luminance, low opacity, fallback and restore passed.');

// On device 1.2.0 logged a single line and "transparent" despite a solid
// black rectangle. Simulate a bad backing, colour flips and width changes.
assert.equal(prefs.opacity,72);
assert.equal(pkg.prefs.find(p=>p.key==='opacity').min,20);
assert.equal(pkg.prefs.find(p=>p.key==='style').default,'自动');
const phone=make(), line=phone.label;
windows=[phone.win];fallback=false;
line.fg=color(0);line.bg=color(0);
toggle(true);check(phone,0);
assert.equal(line.opaque,false);assert.equal(line.clears,true);
assert.equal(line.redraws,1);
assert.match(logs.at(-1),/1\.3\.2: 网速行=1 隐藏=0 经典配色=黑字浅底/);
for (const tone of [1,0,1,0]) {
  line.fg=color(tone);tick();check(phone,tone);
}
line.bg=color(0);tick();check(phone,0); // Wrong background, foreground unchanged.
line.bg=null;tick();check(phone,0);
// Same-length speed updates skip redundant setNeedsDisplay() while preserving styling.
line.speed='↑ 1.0 KB/s  ↓ 2.0 KB/s';tick();
const sameLenRedraws=line.redraws;
line.speed='↑ 3.5 KB/s  ↓ 4.2 KB/s';tick();
line.speed='↑ 8.9 KB/s  ↓ 9.1 KB/s';tick();
assert.equal(line.redraws,sameLenRedraws);
const originalWrites=line.writes;
const samples=['↑ 0 B/s  ↓ 0 B/s','↑ 30 B/s  ↓ 2.0 KB/s','↑ 7.92 MB/s  ↓ 104.38 MB/s'];
const scanStart=scans, traitStart=line.traitReads;
for (let i=0;i<90;i++) {
  const last=line.redraws;
  line.speed=samples[i%3];line.width=[76,90,143][i%3];line.x=(402-line.width)/2;
  tick();tick();
  assert.equal(line.redraws,last+1);
  assert.equal(line.hidden,false);
  assert.equal(line.width,[76,90,143][i%3]);
  assert.equal(line.speed,samples[i%3]);
  check(phone,0);
}
// Adaptive 5-minute backoff: 180s steady single-line ticks trigger <=2 scans and 0 traitCollection reads.
assert.ok(scans-scanStart<=2,'expected single-line 5-min backoff scans <=2, got '+(scans-scanStart));
assert.equal(line.traitReads,traitStart);
assert.equal(line.writes,originalWrites);
assert.equal(lookups.length,0);
assert.ok(!cleanup.has(line));
line.fg=color(1);prefs.style='始终加底色';changed();check(phone,1);
prefs.style='自动';changed();check(phone,1);
toggle(false);
assert.equal(line.opaque,true);assert.equal(line.clears,false);
assert.equal(line.fg.v,1);assert.equal(line.bg.v,0);assert.equal(line.bg.alpha,1);
// Missing optional drawing methods must not break classic colour pairing.
const basic=make();
basic.label.isOpaque=basic.label.clearsContextBeforeDrawing=basic.label.setNeedsDisplay=undefined;
windows=[basic.win];toggle(true);check(basic,1);toggle(false);restored(basic);
console.log('NetHUD: classic pairing, black backing, 60s scan backoff, 0 static trait reads, 90 changes and restore passed.');

const old=make(), current=make('↑ 30 B/s  ↓ 2.0 KB/s');
windows=[old.win];
toggle(true);check(old,1);
current.label.width=90;current.label.x=156;
windows.push(current.win);
for (let i=0;i<3;i++) tick();
assert.equal(current.label.hidden,true);
assert.match(logs.at(-1),/网速行=2 隐藏=1/);
current.label.speed='↑ 20 B/s  ↓ 5.0 KB/s';tick();
current.label.speed='↑ 15 B/s  ↓ 1.0 KB/s';tick();
assert.equal(old.label.hidden,true);restored(old);assert.equal(old.label.fg.v,1);
assert.equal(current.label.hidden,false);check(current,1);
assert.ok(cleanup.has(old.label) && cleanup.has(current.label));
const stable=[current.label.writes,old.label.writes,scans,logs.length];
for (let i=0;i<24;i++) tick();
assert.deepEqual([current.label.writes,old.label.writes,scans,logs.length],
                 [stable[0],stable[1],stable[2]+2,stable[3]]);
prefs.dedupe=false;changed();assert.equal(old.label.hidden,false);
prefs.dedupe=true;changed();assert.equal(old.label.hidden,true);
old.label.y=32;tick();assert.equal(old.label.hidden,false);
old.label.y=2;tick();assert.equal(old.label.hidden,true);
current.win.hidden=true;tick();
assert.equal(old.label.hidden,false);check(old,1);restored(current);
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
toggle(true);check(current,1);
assert.match(logs.at(-1),/网速行=5 隐藏=0/);
for(let i=0;i<15;i++) tick();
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
for(let i=0;i<16;i++) tick();
assert.match(logs.at(-1),/网速行=2 隐藏=1/);
assert.equal(twin.label.hidden,true);
assert.equal(host.label.hidden,false);check(host,1);
toggle(false);restored(host);assert.equal(twin.label.hidden,false);
assert.ok(!logs.some(s=>/13:|B\/s|Error|81%/.test(s)));
assert.equal(pkg.version,'1.3.2');
assert.deepEqual(lookups,[]);
console.log('NetHUD: separate scenes, non-overlapping, hidden, invalid and duplicate references left untouched. No rate, time or battery content in logs.');
