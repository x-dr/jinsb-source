// Run with node test-dots.cjs. Exercise the generated script without a phone.
const assert=require('node:assert/strict'), vm=require('node:vm'), zlib=require('node:zlib');
const pkg=require('./duobar-dual.json').packages[0];
const prefs={},noop=()=>{};
let changed;
const ctx=vm.createContext({hook:()=>false,views:()=>[],pref:k=>prefs[k],onPrefs:f=>changed=f,onSwitch:noop,every:noop,log:noop});
vm.runInContext(pkg.script,ctx);
const current=()=>vm.runInContext('dots',ctx);
const W=186,S=W+1,H=75;
const ranges=['dotDiameter','dotGap','dotShift'].map(k=>pkg.prefs.find(p=>p.key===k));
function values(p){return Array.from({length:1+(p.max-p.min)/p.step},(_,i)=>p.min+i*p.step)}
const [sizes,gaps,shifts]=ranges.map(values);
assert.equal(current().key,'5/5/52');
Object.assign(prefs,{dotDiameter:999,dotGap:-10,dotShift:'bad'});changed();
assert.equal(current().key,'7/2/51');
function pixels(b64,height){
  const b=Buffer.from(b64,'base64'),pos=b.indexOf('IDAT');
  assert.equal(b.readUInt32BE(16),W);
  assert.equal(b.readUInt32BE(20),height);
  const rows=zlib.inflateSync(b.subarray(pos+4,pos+4+b.readUInt32BE(pos-4)));
  assert.equal(rows.length,S*height);
  return rows;
}
const index=(x,y)=>S*y+1+x;
const [base,charge,wifi]=ctx.masks(64,3,4,false,4);
const wifiPixels=pixels(wifi,66);
pixels(charge,66);
const xs=[70,85,100,115];
function checkRows(ink,g,first,second){
  const {diameter:d,top,bottom,gap}=g;
  assert.ok(top>=49 && bottom+d<H);
  assert.equal(bottom-top-d,gap);
  for(let k=0;k<4;k++){
    const x=xs[k];
    for(let y=48;y<H;y++){
      const row=y>=top && y<top+d ? first : y>=bottom && y<bottom+d ? second : null;
      assert.equal(ink[index(x,y)],row===null?0:k<row?15:5);
    }
  }
}
let count=0;
for(const d of sizes) for(const gap of gaps) for(const shift of shifts){
  Object.assign(prefs,{dotDiameter:d,dotGap:gap,dotShift:shift});changed();
  const g=current();
  assert.equal(g.diameter,d);assert.equal(g.gap,gap);
  assert.equal(g.top,Math.max(49,59-d-Math.floor(gap/2)+shift));
  const ink=Array(S*H).fill(0);
  ctx.drawRows(ink,3,1,g);
  checkRows(ink,g,3,1);
  for(let j=0;j<ink.length;j++) if(ink[j]){
    const x=j%S-1,y=Math.floor(j/S);
    assert.ok(x>=60 && x<126 && y>=49 && y<74);
    assert.ok(!wifiPixels[j]);
  }
  count++;
}
assert.equal(count,160);
for(const [dotDiameter,dotGap,dotShift] of [[4,2,-3],[5,5,0],[7,6,4],[7,6,-3]]){
  Object.assign(prefs,{dotDiameter,dotGap,dotShift}); changed();
  const [ink,outline,network]=ctx.masks(64,3,3,false,1);
  checkRows(pixels(ink,H),current(),3,1);
  assert.equal(outline,charge);assert.equal(network,wifi);
}
Object.assign(prefs,{dotDiameter:5,dotGap:5,dotShift:0});changed();
for(let a=0;a<=4;a++)for(let b=0;b<=4;b++){
  const [ink,,wireless]=ctx.masks(64,-1,a,true,b);
  checkRows(pixels(ink,H),current(),a,b);
  assert.equal(wireless,null);
}
const single=ctx.masks(64,3,4,false,-1)[0];
prefs.dotGap=2;changed();
assert.equal(ctx.masks(64,3,4,false,-1)[0],single);
console.log('Passed 160 slider combinations, 25 dual-SIM states, PNG size and clipping, Wi-Fi and single-line checks.');
