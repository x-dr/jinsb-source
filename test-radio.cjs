// Run with node test-radio.cjs. Mock UIKit only, no device or network required.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const pkg=require('./duobar-dual.json').packages[0];
let as4G=false,settingsChanged;
const dotPrefs={};
const noop=()=>{};
const ctx=vm.createContext({
  hook:()=>false,views:()=>[],pref:key=>key==='use4G'?as4G:dotPrefs[key],
  onPrefs:fn=>settingsChanged=fn,onSwitch:noop,every:noop,log:noop,
  cls:()=>({systemRedColor:noop,systemGreenColor:noop,labelColor:noop})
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
let primary=10,secondary=9,hasWifi=false,native='',last='',mobile=false;
const line=(getType)=>({type:getType,displayValue:()=>4,isEnabled:()=>getType()!==-1});
let batteryState=0, percent=57, chargeText, percentHidden, foreground;
const data={mainBatteryEntry:()=>({state:()=>batteryState}),cellularEntry:()=>line(()=>primary),secondaryCellularEntry:()=>line(()=>secondary),
  wifiEntry:()=>({isEnabled:()=>hasWifi,displayValue:()=>3})};
const view=(name,x,w)=>({
  toString:()=>'<STUIStatusBar'+name+'View: 0x00>',window:()=>true,
  isEqual_(v){return v===this},isHidden(){return !!this.hidden},setHidden_(h){this.hidden=h},
  convertRect_toView_:()=>[x,24,w,16],bounds:()=>[0,0,w,16]
});
const battery={...view('Battery',350,26),chargePercent:()=>percent/100,isDescendantOfView_:()=>true};
let forbidden=0;
const signal={...view('DualCellularSignal',270,20),
  respondsToSelector_:()=>true,activeColor(){forbidden++;throw Error('no activeColor on dual');}};
const badge={...view('CellularType',302,20),accessibilityLabel:()=>native};
const wifi=view('WifiSignal',303,18);
const bar={window:()=>true,currentData:()=>data,bounds:()=>[0,0,402,64],
  subviews:()=>[signal,hasWifi?wifi:badge],isHidden:()=>false,viewWithTag_:()=>null};
const img={setTintColor_:noop,setImage_:noop,image:()=>true};
const ui={images:[{...img,setImage_:v=>foreground=v},img],panel:{isDescendantOfView_:()=>true},
  network:{setCenter_:noop,setText_:s=>last=s,setAlpha_:v=>mobile=!!v,setTextColor_:noop},
  label:{setText_:s=>chargeText=s,setHidden_:b=>percentHidden=b,setTextColor_:noop},wireless:{...img,setAlpha_:noop}};
Object.assign(ctx,{whenGone:noop,makePanel:()=>ui,position:noop,image:x=>x});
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
console.log('Radio checks passed, including 10 consecutive status bar updates.');

// Redraw a mounted indicator on slider changes with unchanged radio and battery.
primary=10;
check('5G');
for(const [key,value] of [['dotDiameter',6],['dotGap',3],['dotShift',2]]) {
  const old=item.key;
  dotPrefs[key]=value;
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
dotPrefs.showPercent=false;settingsChanged();check('5G');
const hiddenFrame=foreground;
batteryState=1;check('5G');
assert.equal(percentHidden,true);
assert.ok(hiddenFrame===foreground);
console.log('Percentage text stays fixed across plug/unplug, including 100%.');
const tintViews=ctx.findSignals(bar);
assert.ok(tintViews.some(s=>s.dual && s.v===signal));
const single={kind:'cell',v:{respondsToSelector_:s=>s==='activeColor',activeColor:()=>13}};
const missing={kind:'wifi',v:{respondsToSelector_:()=>false,activeColor(){forbidden++;}}};
const clock={kind:'type',v:{text:()=>'13:42',isHidden:()=>false,textColor:()=>14}};
assert.equal(ctx.statusTint(bar,[...tintViews,missing,single]),13);
assert.equal(ctx.statusTint(bar,[...tintViews,single,clock]),14);
assert.equal(ctx.statusTint({foregroundColor:()=>15},[clock]),15);
assert.equal(forbidden,0);
console.log('DuoBar: unsupported activeColor skipped, bar/clock/single-line colors preserved.');
