// Run with node test-radio.cjs. Mock UIKit only, no device or network required.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const pkg=require('./source.json').packages[0];
let as4G=false,settingsChanged,fastTick;
const extraPrefs={};
const noop=()=>{};
const RED={id:'red'}, GREEN={id:'green'}, YELLOW={id:'yellow'}, LABEL={id:'label'};
const ctx=vm.createContext({
  hook:()=>false,views:()=>[],pref:key=>key==='use4G'?as4G:extraPrefs[key],
  onPrefs:fn=>settingsChanged=fn,onSwitch:noop,every:(dt,fn)=>{assert.equal(dt,1);fastTick=fn},log:noop,
  cls:()=>({systemRedColor:()=>RED,systemGreenColor:()=>GREEN,systemYellowColor:()=>YELLOW,labelColor:()=>LABEL})
});
vm.runInContext(pkg.script,ctx);
assert.equal(ctx.networkText({text:()=>'\u200e5G ＋'}),'5G+');
assert.equal(ctx.networkText({accessibilityLabel:()=>'5G UW'}),'5GUW');
assert.equal(ctx.networkText({attributedText:()=>({string:()=>'5G'})}),'5G');
assert.equal(ctx.networkText({text:()=>'15 GB/s'}),'');
assert.equal(ctx.networkText({text:()=>'12:59'}),'');
assert.equal(ctx.networkText({text:()=>{throw Error('no selector')}}),'');
assert.equal(ctx.mobileLabel('',10,0,false),'—');
assert.equal(ctx.mobileLabel('',9,-1,true),'—');
assert.equal(ctx.mobileLabel('',6,3,false),'LTE');
assert.equal(ctx.mobileLabel('',3,3,false),'E');

let primary=10,secondary=9,primaryBars=4,secondaryBars=4,hasWifi=false,wifiBars=3,native='',last='',mobile=false;
let cellularMissing=false, lowPower=false, barFg=null;
const line=(getType,getBars)=>({type:getType,displayValue:getBars,isEnabled:()=>getType()!==-1});
let batteryState=0, percent=57, chargeText, percentHidden, foreground, ringTint;
let saverProbes=0, tintWrites=0, posCalls=0, convertCalls=0;
const data={
  mainBatteryEntry:()=>({state:()=>batteryState,saverModeActive:()=>false,respondsToSelector_:s=>s==='saverModeActive'}),
  cellularEntry:()=>cellularMissing?null:line(()=>primary,()=>primaryBars),
  secondaryCellularEntry:()=>cellularMissing?null:line(()=>secondary,()=>secondaryBars),
  wifiEntry:()=>({isEnabled:()=>hasWifi,displayValue:()=>wifiBars})
};
const barWin={hidden:false,alphaVal:1,isHidden(){return this.hidden},alpha(){return this.alphaVal}};
const view=(name,x,w)=>({
  toString:()=>'<STUIStatusBar'+name+'View: 0x00>',window:()=>barWin,
  isEqual_(v){return v===this},isHidden(){return !!this.hidden},setHidden_(h){this.hidden=h},
  convertRect_toView_:()=>{convertCalls++;return [x,24,w,16]},bounds:()=>[0,0,w,16]
});
const battery={...view('Battery',350,26),chargePercent:()=>percent/100,isDescendantOfView_:()=>true,
  respondsToSelector_:s=>{if(s==='saverModeActive')saverProbes++;return s==='saverModeActive'},saverModeActive:()=>lowPower};
let forbidden=0;
const signal={...view('DualCellularSignal',270,20),
  respondsToSelector_:()=>true,activeColor(){forbidden++;throw Error('no activeColor on dual');}};
const badge={...view('CellularType',302,20),accessibilityLabel:()=>native};
let includeBadge=true;
const wifi=view('WifiSignal',303,18);
let clockColor={id:'dark',isEqual_(o){return o?.id===this.id}};
const clockView={...view('String',54,40),text:()=>'14:19',textColor:()=>clockColor};
const bar={window:()=>barWin,currentData:()=>data,bounds:()=>[0,0,402,64],foregroundColor:()=>barFg,
  subviews:()=>[clockView,signal,...(hasWifi?[wifi]:(includeBadge?[badge]:[]))],
  isHidden:()=>false,viewWithTag_:()=>null};
const img={setTintColor_:()=>{tintWrites++},setImage_:noop,image:()=>true};
let imageDecodes=0;
const whenGoneCalls=new Map();
const ui={
  images:[{...img,setImage_:v=>foreground=v},{...img,setTintColor_:c=>ringTint=c}],
  panel:{isDescendantOfView_:()=>true},
  network:{setCenter_:noop,setText_:s=>last=s,setAlpha_:v=>mobile=!!v,setTextColor_:()=>{tintWrites++}},
  label:{setText_:s=>chargeText=s,setHidden_:b=>percentHidden=b,setTextColor_:()=>{tintWrites++}},
  wireless:{...img,setAlpha_:noop}
};
Object.assign(ctx,{
  whenGone:(v)=>{whenGoneCalls.set(v,(whenGoneCalls.get(v)||0)+1);},
  makePanel:()=>ui,position:()=>{posCalls++},image:x=>{imageDecodes++;return x;}
});
const item={bar,battery,hidden:new Set()};
function check(label){
  ctx.update(item);
  assert.equal(mobile?last:'Wi-Fi',label);
}
check('5G'); // No native text, both SIMs active
primary=9;secondary=10;check('LTE'); // Do not borrow 5G from the second SIM
as4G=true;settingsChanged();check('4G');
primary=10;check('5G');
primary=99;check('—');
native='5G';primary=9;check('5G');
native='';primary=-1;check('5G');
hasWifi=true;check('Wi-Fi');assert.equal(badge.hidden,false);
hasWifi=false;primary=10;check('5G');
primary=null;check('—');

// Dual-SIM where SIM 1 is voice-only (type 0) and SIM 2 handles cellular data (5G/LTE).
primary=0;secondary=10;primaryBars=4;secondaryBars=3;check('5G');
primaryBars=0;secondaryBars=3;check('5G'); // SIM 1 no service, SIM 2 still provides 5G
primary=0;secondary=8;as4G=true;settingsChanged();check('4G');
primary=0;secondary=0;check('—');
primaryBars=4;secondaryBars=4;as4G=false;settingsChanged();
console.log('Radio checks passed, including dual-SIM secondary data line fallback.');

// No Service (0 bars, badge not mounted yet) -> Service recovers (badge mounts and gets hidden).
primary=10;primaryBars=0;secondary=-1;includeBadge=false;badge.hidden=false;
check('—');
primaryBars=4;includeBadge=true;native='5G';
check('5G');
assert.equal(badge.hidden,true);
native='';secondary=9;secondaryBars=4;
console.log('Rescan hides late-mounting native cellular badge after No Service recovery.');

// Airplane mode + Wi-Fi with missing cellularEntry stays mounted.
hasWifi=true;cellularMissing=true;
check('Wi-Fi');
cellularMissing=false;hasWifi=false;
console.log('Airplane mode with Wi-Fi stays mounted when cellularEntry is null.');

// Low Power Mode turns the progress ring yellow even while charging or <=20%.
percent=18;batteryState=0;lowPower=false;check('5G');assert.equal(ringTint,RED);
lowPower=true;check('5G');assert.equal(ringTint,YELLOW);
batteryState=1;check('5G');assert.equal(ringTint,YELLOW);
lowPower=false;check('5G');assert.equal(ringTint,GREEN);
batteryState=0;percent=57;check('5G');assert.equal(ringTint,GREEN);
console.log('Low Power Mode yellow ring verified.');

// Independent layer caches: radio-only switches decode 0 PNGs, and bar flicker hits LRU cache.
primary=10;check('5G');
const beforeRadio=imageDecodes;
primary=9;check('LTE');
as4G=true;settingsChanged();check('4G');
as4G=false;settingsChanged();check('LTE');
assert.equal(imageDecodes,beforeRadio);
// Flicker cell2 between 4 and 1: first unseen state decodes ink once, repeat hits LRU with 0 decodes.
secondaryBars=1;check('LTE');
const afterFirstFlicker=imageDecodes;
assert.equal(afterFirstFlicker,beforeRadio+1);
secondaryBars=4;check('LTE');
secondaryBars=1;check('LTE');
secondaryBars=4;check('LTE');
assert.equal(imageDecodes,afterFirstFlicker);
console.log('Layered LRU image cache skips redundant PNG decodes on radio switches and bar flicker.');

// Repeated Wi-Fi <-> Cellular toggles must not register duplicate whenGone callbacks.
for (let i=0;i<5;i++) { hasWifi=true; check('Wi-Fi'); hasWifi=false; check('LTE'); }
for (const count of whenGoneCalls.values()) assert.equal(count,1);
console.log('whenGone cleanup callbacks are registered at most once per native view.');

// Redraw a mounted indicator on slider changes with unchanged radio and battery.
primary=10;check('5G');
for(const [key,value] of [['dotDiameter',6],['dotGap',3],['dotShift',2]]) {
  const old=item.key;
  extraPrefs[key]=value;
  settingsChanged();
  check('5G');
  assert.notEqual(item.key,old);
}
console.log('All three dot sliders invalidate the image cache.');

// Reuse the same mounted view. An unchanged percentage must not mask plug/unplug.
for(const [level,wifiOn] of [[75,true],[100,false],[9,false]]){
  percent=level;hasWifi=wifiOn;
  const frames=[0,1,2,0].map(state=>{
    batteryState=state;
    check(wifiOn?'Wi-Fi':'5G');
    assert.equal(chargeText,level+'%');
    assert.equal(percentHidden,false);
    return foreground;
  });
  assert.ok(frames[0]!==frames[1]);
  assert.ok(frames[1]===frames[2]);
  assert.ok(frames[3]===frames[0]);
}
extraPrefs.showPercent=false;settingsChanged();check('5G');
const hiddenFrame=foreground;
batteryState=1;check('5G');
assert.equal(percentHidden,true);
assert.ok(hiddenFrame!==foreground);
batteryState=0;check('5G');
assert.ok(hiddenFrame===foreground);
extraPrefs.showPercent=true;settingsChanged();check('5G');
console.log('Percentage text stays fixed across plug/unplug, and hidden-percent mode shows left bolt.');

// 1s fast probe responds to charging, lowPower, cell2, radio type, and clock tint changes.
vm.runInContext('items.push(item)',Object.assign(ctx,{item}));
assert.equal(ctx.probeChanged(item),false);
const steadTint=tintWrites, steadyPos=posCalls;
ctx.update(item);
assert.equal(tintWrites,steadTint);
assert.equal(posCalls,steadyPos);
assert.equal(saverProbes,1); // Cached per item lifetime, never re-probed every tick.
// Hidden window (Control Center, CoverSheet, background card) is skipped cheaply.
barWin.hidden=true;
batteryState=1;
assert.equal(ctx.probeChanged(item),false);
ctx.update(item);
assert.equal(item.charging,false);
barWin.hidden=false;
assert.equal(ctx.probeChanged(item),true); fastTick(); assert.equal(item.charging,true);
assert.equal(ctx.probeChanged(item),false);
lowPower=true; assert.equal(ctx.probeChanged(item),true); fastTick(); assert.equal(item.lowPower,true);
lowPower=false; batteryState=0; fastTick();
secondaryBars=2; assert.equal(ctx.probeChanged(item),true); fastTick(); assert.equal(item.cell2,2);
primary=8; assert.equal(ctx.probeChanged(item),true); fastTick(); assert.equal(item.type,8);
clockColor={id:'light',isEqual_(o){return o?.id===this.id}};
assert.equal(ctx.probeChanged(item),true); fastTick(); assert.equal(item.tint.id,'light');
assert.equal(saverProbes,1);
// Ultra-fast Wi-Fi incremental path (AutoLayout pinned) skips all convertRect_toView_ & position() calls,
// and 25 steady 1s ticks (crossing two 10s maintenance boundaries) cause 0 geometry/position spikes.
hasWifi=true;check('Wi-Fi');
item.pin={anchor:true};
const convBefore=convertCalls, posBefore=posCalls;
for (let i=0;i<25;i++) fastTick();
assert.equal(convertCalls,convBefore);
assert.equal(posCalls,posBefore);
percent=66;secondaryBars=3;batteryState=1;clockColor={id:'dark',isEqual_(o){return o?.id===this.id}};
fastTick();
assert.equal(item.pct,66);assert.equal(item.cell2,3);assert.equal(item.charging,true);assert.equal(item.tint.id,'dark');
assert.equal(convertCalls,convBefore);
assert.equal(posCalls,posBefore);
// If UIKit unhides the native battery on wake/unlock, the VERY NEXT 1s tick re-hides it (no 10s wait).
battery.hidden=false;
fastTick();
assert.equal(battery.hidden,true);
// If UIKit ever deactivates the vertical centerY constraint, fastTick immediately unpins and re-positions.
let yActive=true, unpinned=false;
item.pin={anchor:true,rules:[{setActive_(){unpinned=true}}],y:{isActive:()=>yActive}};
const posBeforeY=posCalls;
yActive=false;
fastTick();
assert.equal(unpinned,true);
assert.equal(posCalls,posBeforeY+1);
// When UIKit replaces _UIBatteryView on the same STUIStatusBar (Lock Screen wake / App -> Home),
// track() immediately cleans up the old item's panel so it never strands at y=0 or blocks the new bar.
let oldRemoved=false;
const swapBar={toString:()=>'<STUIStatusBar: 0x01>',isKindOfClass_:c=>c==='STUIStatusBar',isEqual_(o){return o===this}};
const oldBat={window:()=>barWin,isEqual_(o){return o===this},isDescendantOfView_:b=>b===swapBar,superview:()=>swapBar};
const newBat={window:()=>barWin,isEqual_(o){return o===this},isDescendantOfView_:b=>b===swapBar,superview:()=>swapBar};
const oldItem=ctx.track(oldBat);
oldItem.attached=true;
oldItem.ui={panel:{removeFromSuperview(){oldRemoved=true},setTranslatesAutoresizingMaskIntoConstraints_:noop}};
const newItem=ctx.track(newBat);
assert.equal(oldRemoved,true);
assert.equal(oldItem.detached,true);
assert.ok(newItem && newItem!==oldItem);
// Leaving window (!battery.window()) also restores immediately.
let leaveRemoved=false;
newItem.attached=true;
newItem.ui={panel:{removeFromSuperview(){leaveRemoved=true},setTranslatesAutoresizingMaskIntoConstraints_:noop}};
newBat.window=()=>null;
assert.equal(ctx.track(newBat),null);
assert.equal(leaveRemoved,true);
assert.equal(newItem.detached,true);
vm.runInContext('items=items.filter(i=>!i.detached)',ctx);
// An unattached bar whose window wakes up mounts on the very next 1s tick (no 10s wait).
item.attached=false;item.error=null;battery.hidden=false;
barWin.hidden=true;fastTick();assert.equal(item.attached,false);
barWin.hidden=false;fastTick();assert.equal(item.attached,true);assert.equal(battery.hidden,true);
item.pin=null;hasWifi=false;batteryState=0;percent=57;secondaryBars=2;check('LTE');
console.log('1s fast probe, Wi-Fi fast path, lock-screen wake/swap cleanup, and y-constraint self-heal verified.');

// Three-mode island avoidance (紧跟灵动岛 / 右侧居中 / 靠右对齐) and widened offsetX (-60..+60).
let guidesAdded=0, guidesRemoved=0;
function mkAnchor(name){
  const rule=(kind,target,c)=>({kind,target,constant:c,priority:1000,active:false,
    setConstant_(v){this.constant=v},setPriority_(p){this.priority=p},setActive_(a){this.active=a}});
  return {
    name,
    constraintEqualToAnchor_constant_(target,c){return rule('==',target,c)},
    constraintEqualToAnchor_(target){return rule('==',target,0)},
    constraintGreaterThanOrEqualToAnchor_constant_(target,c){return rule('>=',target,c)},
    constraintLessThanOrEqualToAnchor_constant_(target,c){return rule('<=',target,c)},
    constraintEqualToConstant_(c){return rule('=const',name,c)}
  };
}
const posCtx=vm.createContext({
  hook:()=>false,views:()=>[],pref:key=>extraPrefs[key],
  onPrefs:noop,onSwitch:noop,every:noop,log:noop,
  cls:name=>name==='UILayoutGuide'?{alloc:()=>({init:()=>({
    leftAnchor:()=>mkAnchor('guide.left'),rightAnchor:()=>mkAnchor('guide.right'),
    topAnchor:()=>mkAnchor('guide.top'),heightAnchor:()=>mkAnchor('guide.h'),
    centerXAnchor:()=>'guide.cx'
  })})}:{systemRedColor:()=>RED,systemGreenColor:()=>GREEN,systemYellowColor:()=>YELLOW,labelColor:()=>LABEL}
});
vm.runInContext(pkg.script,posCtx);
const guide={identifier:()=>'DynamicIslandAvoidance',layoutFrame:()=>[139,11,124,37],
  rightAnchor:()=>'island.right',isEqual_(o){return o===this}};
const posBar={
  bounds:()=>[0,0,402,64],layoutGuides:()=>[guide],rightAnchor:()=>'bar.right',topAnchor:()=>'bar.top',
  addSubview_:noop,isEqual_(o){return o===this},
  addLayoutGuide_(){guidesAdded++},removeLayoutGuide_(){guidesRemoved++}
};
const posBattery={centerYAnchor:()=>'battery.centerY',isDescendantOfView_:()=>false};
const panel={
  center:[0,0],transform:null,tamic:true,
  superview:()=>null,window:()=>true,isHidden:()=>false,layer:()=>null,
  centerXAnchor:()=>mkAnchor('panel.cx'),centerYAnchor:()=>mkAnchor('panel.cy'),
  widthAnchor:()=>mkAnchor('panel.w'),heightAnchor:()=>mkAnchor('panel.h'),
  setTranslatesAutoresizingMaskIntoConstraints_(v){this.tamic=v},
  setCenter_(c){this.center=c},setTransform_(t){this.transform=t}
};
const posItem={bar:posBar,battery:posBattery,ui:{panel},attached:false};
// 1. Default mode: 紧跟灵动岛 (gap=6, offsetX=0 -> left edge 269, center 300).
extraPrefs.alignMode=undefined;extraPrefs.followIsland=true;extraPrefs.fixedX=false;extraPrefs.offsetX=0;extraPrefs.islandGap=6;
posCtx.settings();
posCtx.position(posItem,null,270,376,32,402,64);
assert.equal(posItem.pin.alignMode,'紧跟灵动岛');
assert.equal(posItem.pin.x.target,'island.right');
assert.equal(posItem.pin.x.constant,37); // 6 + 31 + 0
assert.equal(posItem.pin.bound.constant,-49); // -18 - 31
assert.equal(posItem.pin.avoid,null);
assert.equal(panel.center[0],300); // 263 + 6 + 31
// Widened offsetX (+55) works without capping at +40.
extraPrefs.offsetX=55;posCtx.settings();posCtx.position(posItem,null,270,376,32,402,64);
assert.equal(posItem.pin.x.constant,92); // 6 + 31 + 55
// 2. Center mode: 右侧居中 (centers between island.right=263 and bar.right-8=394 -> center 328.5).
extraPrefs.alignMode='右侧居中';extraPrefs.offsetX=0;
posCtx.settings();
posCtx.position(posItem,null,270,376,32,402,64);
assert.equal(posItem.pin.alignMode,'右侧居中');
assert.equal(guidesAdded,1);
assert.equal(posItem.pin.x.target,'guide.cx');
assert.equal(posItem.pin.x.constant,0);
assert.equal(posItem.pin.avoid.kind,'>=');
assert.equal(posItem.pin.avoid.target,'island.right');
assert.equal(posItem.pin.avoid.constant,37);
assert.equal(posItem.pin.bound.constant,-49);
assert.equal(panel.center[0],328.5);
// 3. Right mode: 靠右对齐 (removes previous layout guide, anchors bar.right - 26 - 31 = -57).
extraPrefs.alignMode='靠右对齐';extraPrefs.offsetX=0;
posCtx.settings();
posCtx.position(posItem,null,270,376,32,402,64);
assert.equal(guidesRemoved,1);
assert.equal(posItem.pin.alignMode,'靠右对齐');
assert.equal(posItem.pin.x.target,'bar.right');
assert.equal(posItem.pin.x.constant,-57); // -26 - 31
assert.equal(posItem.pin.avoid.kind,'>=');
assert.equal(posItem.pin.bound.constant,-49);
assert.equal(panel.center[0],345); // 402 - 26 - 31
console.log('Three-mode island alignment (紧跟灵动岛/右侧居中/靠右对齐), guide cleanup, 18pt bound and offsetX (-60..+60) verified.');

const tintViews=ctx.findSignals(bar);
assert.ok(tintViews.some(s=>s.dual && s.v===signal));
const noClock=tintViews.filter(s=>s.v!==clockView);
const single={kind:'cell',v:{respondsToSelector_:s=>s==='activeColor',activeColor:()=>13}};
const missing={kind:'wifi',v:{respondsToSelector_:()=>false,activeColor(){forbidden++;}}};
const clock={kind:'type',v:{text:()=>'13:42',isHidden:()=>false,textColor:()=>14}};
assert.equal(ctx.statusTint(bar,[...noClock,missing,single]),13);
assert.equal(ctx.statusTint(bar,[...noClock,single,clock]),14);
assert.equal(ctx.statusTint({foregroundColor:()=>15},[clock]),15);
assert.equal(forbidden,0);
console.log('DuoBar: unsupported activeColor skipped, bar/clock/single-line colors preserved.');
