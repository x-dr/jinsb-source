// Run with node test-charging.cjs. The PNGs and geometry come from the shipped script.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const zlib=require('node:zlib');
const pkg=require('./duobar-dual.json').packages[0];
const noop=()=>{};
const cls=()=>({
  alloc:()=>({initWithFrame_:frame=>({
    frame:[...frame],setTag_:noop,setUserInteractionEnabled_:noop,addSubview_:noop,
    setTextAlignment_:noop,setFont_(font){this.font=font},
    setBaselineAdjustment_(n){this.baseline=n},setMinimumScaleFactor_(n){this.minScale=n},
    setAdjustsFontSizeToFitWidth_(b){this.fit=b}
  })}),boldSystemFontOfSize_:n=>n
});
const ctx=vm.createContext({hook:()=>false,views:()=>[],pref:()=>undefined,
  cls,whenGone:noop,onPrefs:noop,onSwitch:noop,every:noop,log:noop});
vm.runInContext(pkg.script,ctx);
const {label,network}=ctx.makePanel();
const networkX=vm.runInContext('networkX',ctx);
const leftEnd=Math.round((label.frame[0]+label.frame[2])*3);
const rightStart=Math.round((networkX-network.frame[2]/2)*3);
assert.equal((label.frame[1]+label.frame[3]/2)*3,31);
assert.equal(vm.runInContext('textY*3',ctx),31);
for(const field of [label,network]){
  assert.equal(field.fit,true);
  assert.equal(field.baseline,1);
  assert.ok(field.minScale>0 && field.minScale<1);
}
function decode(b64){
  const b=Buffer.from(b64,'base64'),pos=b.indexOf('IDAT');
  assert.equal(b.readUInt32BE(16),186);
  return zlib.inflateSync(b.subarray(pos+4,pos+4+b.readUInt32BE(pos-4)));
}
let reference;
for(const pct of [0,5,9,10,20,70,75,99,100]) for(const wifi of [-1,3]){
  const [off,base,net]=ctx.masks(pct,wifi,3,true,4,false);
  const [on,outline,wireless]=ctx.masks(pct,wifi,3,true,4,true);
  assert.equal(base,outline);
  assert.equal(net,wireless);
  const a=decode(off), b=decode(on), w=net&&decode(net), border=decode(base);
  const pixels=[];
  for(let i=0;i<a.length;i++){
    if(a[i]===b[i]) continue;
    const x=i%187-1,y=Math.floor(i/187);
    assert.ok(x>=leftEnd+3 && x<rightStart-3);
    assert.ok(y>=17 && y<45);
    assert.equal(a[i],0);
    assert.equal(border[i],0);
    assert.ok(!w || w[i]===0);
    pixels.push([x,y,b[i]]);
  }
  assert.ok(pixels.length>120);
  reference??=pixels;
  assert.deepEqual(pixels,reference);
}
// When percentage is hidden, the charging bolt shifts into the empty left area [38,55)
// without colliding with the capsule border or the centered Wi-Fi / network label [65,121).
const centeredStart=Math.round((31-network.frame[2]/2)*3);
for(const wifi of [-1,3]) for(const cell2 of [-1,4]){
  const [off,base,net]=ctx.masks(75,wifi,3,false,cell2,false);
  const [on,outline,wireless]=ctx.masks(75,wifi,3,false,cell2,true);
  assert.equal(base,outline);
  assert.equal(net,wireless);
  const a=decode(off), b=decode(on), w=net&&decode(net), border=decode(base);
  const shifted=[];
  for(let i=0;i<a.length;i++){
    if(a[i]===b[i]) continue;
    const x=i%187-1,y=Math.floor(i/187);
    assert.ok(x>=38 && x<55 && x<centeredStart-8);
    assert.ok(y>=17 && y<45);
    assert.equal(a[i],0);
    assert.equal(border[i],0);
    assert.ok(!w || w[i]===0);
    shifted.push([x+(95-38),y,b[i]]);
  }
  assert.deepEqual(shifted,reference);
}
console.log('Passed 18 charging comparisons and 4 hidden-percentage left-bolt cases.');
