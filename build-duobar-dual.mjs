// Node.js 20+ 运行 node build-duobar-dual.mjs stable-en.json [--force] [--check] [--out path]
// 输入为 Lober26 Community 的原始 stable-en.json。仅修改 Capsule 1.1.0，另收录独立的网速对比度插件。
// https://loberjailed.github.io/Lober26-Source/stable-en.json
import {copyFileSync,existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';

let inputPath='stable-en.json', outputPath='source.json', customOut=false, force=false, checkOnly=false;
for (let i=2;i<process.argv.length;i++) {
  const arg=process.argv[i];
  if (arg==='--force' || arg==='-f') force=true;
  else if (arg==='--check') checkOnly=true;
  else if (arg==='--out' && process.argv[i+1]) { outputPath=process.argv[++i]; customOut=true; }
  else if (arg.startsWith('--out=')) { outputPath=arg.slice(6); customOut=true; }
  else if (!arg.startsWith('-')) inputPath=arg;
  else throw Error('未知参数: '+arg);
}

const source=JSON.parse(readFileSync(inputPath,'utf8').replace(/^\uFEFF/,''));
const pkg=source.packages.find(p=>p.id==='com.lober26.duobar.capsule');
if(!pkg || pkg.version!=='1.1.0') throw Error('需要原版 DuoBar Capsule 1.1.0');
let js=pkg.script.replace(/\r\n/g,'\n');
if(createHash('sha256').update(js).digest('hex')!=='9878ad993cf0817c68553f7ad99fc9663adc5d7b78972bb317e55ff6e5d0d0ae') throw Error('上游脚本已变化，请先检查差异。');
function edit(before,after){
  if(js.split(before).length!==2) throw Error('匹配失败 '+before);
  js=js.replace(before,()=>after);
}
const version='1.2.4';
const nethudVersion='1.3.2';

// 5. 百分比、闪电、网络图标各占固定区域。构建时生成 3 倍图的 16 级透明度，
// 避免插拔电源时触发 UILabel 重新缩放，也不依赖系统字体里闪电字符的基线。
function boltMask() {
  const path=[[12.7,0.5],[14.4,1.3],[10.6,11.3],[16,11.3],[16.6,12.7],
              [4.3,27.5],[2.6,26.7],[6.4,16.7],[1,16.7],[0.4,15.3]];
  function inside(x,y) {
    let fill=false;
    for(let i=0,j=path.length-1;i<path.length;j=i++) {
      const [ax,ay]=path[j], [bx,by]=path[i];
      if ((ay>y)!==(by>y) && x<ax+(y-ay)*(bx-ax)/(by-ay)) fill=!fill;
    }
    return fill;
  }
  let hex='';
  for(let y=0;y<28;y++) for(let x=0;x<17;x++) {
    let n=0;
    for(let j=0;j<4;j++) for(let i=0;i<4;i++)
      if (inside(x+(i+.5)/4,y+(j+.5)/4)) n++;
    hex+=Math.round(n*15/16).toString(16);
  }
  return hex;
}

edit("build = 'Capsule 1.1.0'", `build = 'Capsule Dual ${version}'`);

// 1. 预计算静态轮廓与单卡点位、256 项 CRC32 查表、Uint8Array PNG 编码与三层独立图像缓存。
// 双卡圆点在 3 倍图层中单独画；仅延长前景图底部，保持电量、网络和胶囊锚点不变。
edit(js.slice(js.indexOf('function chunk(type, bytes) {'),js.indexOf('\nconst tag=26083200;')),`const crcTable=new Uint32Array(256);
for (let n=0;n<256;n++) {
  let c=n;
  for (let j=0;j<8;j++) c=(c>>>1)^((c&1)?0xedb88320:0);
  crcTable[n]=c>>>0;
}
function chunk(type, bytes) {
  const len=bytes.length;
  const out=new Uint8Array(len+12);
  out[0]=len>>>24; out[1]=len>>>16&255; out[2]=len>>>8&255; out[3]=len&255;
  for (let i=0;i<4;i++) out[4+i]=type.charCodeAt(i);
  out.set(bytes,8);
  let crc=0xffffffff;
  for (let i=4;i<8+len;i++) crc=(crc>>>8)^crcTable[(crc^out[i])&255];
  crc=(crc^0xffffffff)>>>0;
  out[8+len]=crc>>>24; out[9+len]=crc>>>16&255; out[10+len]=crc>>>8&255; out[11+len]=crc&255;
  return out;
}
const b64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(bytes) {
  const len=bytes.length, parts=[];
  for (let i=0;i<len;i+=3) {
    const n=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);
    parts.push(b64[n>>>18]+b64[(n>>>12)&63]+(i+1<len?b64[(n>>>6)&63]:'=')+(i+2<len?b64[n&63]:'='));
  }
  return parts.join('');
}
const pngSig=new Uint8Array([137,80,78,71,13,10,26,10]);
const pngPLTE=chunk('PLTE',new Uint8Array(48).fill(255));
const pngTRNS=chunk('tRNS',Uint8Array.from({length:16},(_,i)=>17*i));
const pngIEND=chunk('IEND',new Uint8Array(0));
// One uncompressed DEFLATE block, 16 levels of coverage in an indexed PNG.
function png(rows, pixelsHigh=height*scale) {
  const n=rows.length;
  let a=1, b=0, i=0;
  while (i<n) {
    const end=Math.min(n,i+5552);
    for (;i<end;i++) { a+=rows[i]; b+=a; }
    a%=65521; b%=65521;
  }
  const z=new Uint8Array(n+11);
  z[0]=120; z[1]=1; z[2]=1;
  z[3]=n&255; z[4]=n>>8; z[5]=(~n)&255; z[6]=((~n)>>8)&255;
  z.set(rows,7);
  z[7+n]=b>>>8&255; z[8+n]=b&255; z[9+n]=a>>>8&255; z[10+n]=a&255;
  const header=new Uint8Array(word(width*scale).concat(word(pixelsHigh),[8,3,0,0,0]));
  const ihdr=chunk('IHDR',header), idat=chunk('IDAT',z);
  const out=new Uint8Array(pngSig.length+ihdr.length+pngPLTE.length+pngTRNS.length+idat.length+pngIEND.length);
  let pos=0;
  for (const part of [pngSig,ihdr,pngPLTE,pngTRNS,idat,pngIEND]) { out.set(part,pos); pos+=part.length; }
  return base64(out);
}
const inkHeight=height+3, pxWidth=width*scale, pxHeight=height*scale, pxInkHeight=inkHeight*scale, stride=pxWidth+1;
// 3x pixels: percent [17,91), bolt [95,112) (or [38,55) when percent hidden), carrier [115,171).
// Only the foreground template changes when the charging indicator appears.
const percentFrame=[17/scale,7/scale,74/scale,16];
const networkX=143/scale, textY=31/scale;
const bolt=Uint8Array.from('${boltMask()}',digit=>parseInt(digit,16));
function drawBolt(ink, leftX=95) {
  for (let y=0;y<28;y++) {
    const start=(17+y)*stride+1+leftX;
    for (let x=0;x<17;x++) {
      const v=bolt[y*17+x];
      if (v) ink[start+x]=v;
    }
  }
}
function dotLayout(diameter,gap,shift) {
  // Top edge at least two pixels below the centered Wi-Fi symbol.
  const top=Math.max(49,59-diameter-Math.floor(gap/2)+shift);
  return {diameter,gap,top,bottom:top+diameter+gap,key:[diameter,gap,top].join('/')};
}
function drawRows(ink,first,second,layout) {
  const {diameter:d,top,bottom}=layout;
  const r=d/2;
  for (let k=0;k<4;k++) {
    const cx=(width/2+(k-1.5)*5)*scale;
    const fVal=k<first?15:5, sVal=k<second?15:5;
    for (let j=0;j<d;j++) {
      const dy=j+.5-r;
      const upper=(top+j)*stride+1;
      const lower=(bottom+j)*stride+1;
      for (let i=Math.floor(cx-r);i<cx+r;i++) {
        const dx=i+.5-cx;
        const opacity=Math.min(1,Math.max(0,r+.5-Math.sqrt(dx*dx+dy*dy)));
        ink[upper+i]=Math.round(opacity*fVal);
        ink[lower+i]=Math.round(opacity*sVal);
      }
    }
  }
}
const coverage=d=>Math.min(1,Math.max(0,.5-scale*d));
const dotCov=(x,y,r)=>coverage(Math.sqrt(x*x+y*y)-r);
const colProgress=Float64Array.from({length:pxWidth},(_,i)=>((i+.5)/scale)/width);
let staticGeometry=null;
function geometry() {
  if (staticGeometry) return staticGeometry;
  const outlineIdx=[], outlineCol=[], outlineFull=[], outlineDim=[];
  const singleDots=[[],[],[],[]];
  for (let j=0;j<pxHeight;j++) {
    const y=(j+.5)/scale, dy=y-10.5, row=j*stride+1;
    for (let i=0;i<pxWidth;i++) {
      const x=(i+.5)/scale, dx=x-width/2;
      if (dy<0 || Math.abs(dx)>11) {
        const u=Math.max(0,Math.abs(dx)-20.5);
        const outline=coverage(Math.abs(Math.sqrt(u*u+dy*dy)-9.3)-.95);
        if (outline>0) {
          outlineIdx.push(row+i);
          outlineCol.push(i);
          outlineFull.push(Math.round(15*outline));
          outlineDim.push(Math.round(15*outline*.29));
        }
      } else if (y>=18 && Math.abs(dx)<10) {
        for (let k=0;k<4;k++) {
          const cov=dotCov(dx-(k-1.5)*5,y-19.8,1.34);
          if (cov>0) singleDots[k].push(row+i,Math.round(15*cov),Math.round(15*cov*.32));
        }
      }
    }
  }
  staticGeometry={
    outlineIdx:Int32Array.from(outlineIdx),
    outlineCol:Uint16Array.from(outlineCol),
    outlineFull:Uint8Array.from(outlineFull),
    outlineDim:Uint8Array.from(outlineDim),
    singleDots:singleDots.map(arr=>Int32Array.from(arr))
  };
  return staticGeometry;
}
function chargePng(percent) {
  const g=geometry(), buf=new Uint8Array(pxHeight*stride);
  if (percent>0) {
    const cutoff=percent/100;
    const {outlineIdx,outlineCol,outlineFull}=g;
    for (let p=0;p<outlineIdx.length;p++) {
      if (colProgress[outlineCol[p]]<=cutoff) buf[outlineIdx[p]]=outlineFull[p];
    }
  }
  return png(buf,pxHeight);
}
const wifiPngCache=new Map();
function wirelessPng(wifi, showPercent=true) {
  if (wifi<0) return null;
  const k=wifi+':'+(showPercent?1:0);
  let cached=wifiPngCache.get(k);
  if (cached) return cached;
  const buf=new Uint8Array(pxHeight*stride);
  const cx=showPercent?networkX:width/2;
  const i0=Math.max(0,Math.floor((cx-10)*scale)), i1=Math.min(pxWidth,Math.ceil((cx+10)*scale));
  const j0=Math.max(0,Math.floor(4*scale)), j1=Math.min(pxHeight,Math.ceil(17*scale));
  for (let j=j0;j<j1;j++) {
    const y=(j+.5)/scale, wy=y-14, row=j*stride+1;
    for (let i=i0;i<i1;i++) {
      const wx=(i+.5)/scale-cx;
      const r=Math.sqrt(wx*wx+wy*wy);
      // Three Wi-Fi levels: the center dot and two arcs.
      let signalInk=dotCov(wx,wy,1.68)*(wifi>=1?1:.29);
      for (let m=2;m<=3;m++) {
        const radius=(m-1)*4.15;
        const dist=Math.abs(wx)<=-wy ? coverage(Math.abs(r-radius)-1.13) :
          dotCov(Math.abs(wx)-radius*Math.SQRT1_2,wy+radius*Math.SQRT1_2,1.13);
        signalInk=Math.max(signalInk,dist*(wifi>=m?1:.29));
      }
      if (signalInk>0) buf[row+i]=Math.round(15*signalInk);
    }
  }
  cached=png(buf,pxHeight);
  wifiPngCache.set(k,cached);
  return cached;
}
function inkPng(percent,cell,showPercent=true,cell2=-1,charging=false,layout=dots) {
  const g=geometry(), buf=new Uint8Array(pxInkHeight*stride);
  const cutoff=percent>0?percent/100:-1;
  const {outlineIdx,outlineCol,outlineDim,singleDots}=g;
  for (let p=0;p<outlineIdx.length;p++) {
    if (colProgress[outlineCol[p]]>cutoff) buf[outlineIdx[p]]=outlineDim[p];
  }
  if (cell2>=0) {
    drawRows(buf,cell,cell2,layout);
  } else {
    for (let k=0;k<4;k++) {
      const arr=singleDots[k], lit=k<cell;
      for (let p=0;p<arr.length;p+=3) {
        const val=lit?arr[p+1]:arr[p+2];
        if (val>buf[arr[p]]) buf[arr[p]]=val;
      }
    }
  }
  if (charging) drawBolt(buf,showPercent?95:38);
  return png(buf,pxInkHeight);
}
function masks(percent,wifi,cell,showPercent=true,cell2=-1,charging=false) {
  return [inkPng(percent,cell,showPercent,cell2,charging,dots),chargePng(percent),wirelessPng(wifi,showPercent)];
}
const inkImgCache=new Map(), chargeImgCache=new Map(), wifiImgCache=new Map();
function lruGet(cache, key, max, create) {
  if (cache.has(key)) {
    const val=cache.get(key);
    cache.delete(key); cache.set(key,val);
    return val;
  }
  const val=create();
  if (cache.size>=max) cache.delete(cache.keys().next().value);
  cache.set(key,val);
  return val;
}
function clearCaches() {
  inkImgCache.clear(); chargeImgCache.clear(); wifiImgCache.clear();
}`);

edit('let size=1, showPercent=true, use4G=false, forceMobile=false, cachedKey, cachedImages;',
     "let size=1, showPercent=true, use4G=false, alignMode='紧跟灵动岛', dualSIM=true, dots;");
edit('function settings() {',`function pixelPref(key,fallback,min,max) {
  const value=Number(pref(key) ?? fallback);
  return Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):fallback;
}
function settings() {
  dots=dotLayout(pixelPref('dotDiameter',5,4,7),pixelPref('dotGap',5,2,6),pixelPref('dotShift',0,-3,4));
  dualSIM=Boolean(pref('dualSIM') ?? true);
  const rawAlign=pref('alignMode');
  alignMode=(rawAlign==='右侧居中' || rawAlign==='靠右对齐' || rawAlign==='紧跟灵动岛') ? rawAlign : '紧跟灵动岛';`);
edit("offsetX=Math.max(-40,Math.min(40,Math.round(Number(pref('offsetX'))||0)));",
     "offsetX=Math.max(-60,Math.min(60,Math.round(Number(pref('offsetX'))||0)));");
edit("  forceMobile=lteTest && Boolean(pref('forceMobile'));\n", '');
edit(', lteTest = false;', ';');

edit('function optional(obj, method) {\n  try { return obj && obj[method](); } catch (_) { return null; }\n}',
`function optional(obj, method) {
  try { return obj && obj[method](); } catch (_) { return null; }
}
function safeGet(obj, method) {
  try {
    if (obj && (!obj.respondsToSelector_ || obj.respondsToSelector_(method))) return obj[method]();
  } catch (_) {}
  return null;
}
function sameObj(a,b) {
  return a===b || !!(a && b && a.isEqual_?.(b));
}
function winHidden(win) {
  if (!win) return true;
  if (typeof win!=='object') return false;
  return Boolean(optional(win,'isHidden')) || (typeof win.alpha==='function' && win.alpha()<.05);
}`);

// 2. 双卡读取、网络制式识别（主卡无数据时回退副卡，不跨卡抢更快制式）与安全取色。
edit(js.slice(js.indexOf('function networkText(v) {'),js.indexOf('function findSignals(bar) {')),String.raw`function readLine(data, key) {
  const entry=optional(data,key);
  if (!entry) return -1;
  try { return signal(entry,4); } catch (_) { return -1; }
}
function readLines(data) {
  const a=readLine(data,'cellularEntry');
  const b=dualSIM || a<0 ? readLine(data,'secondaryCellularEntry') : -1;
  return a<0 ? [b,-1] : [a,b];
}
function parseBadge(value) {
  if (typeof value!=='string') return '';
  const s=value.toUpperCase().replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'')
    .replace(/\s+/g,'').replace(/＋/g,'+');
  if (/^(LTE[+A]?|[234]G\+?|5G(?:\+|UW|UC|E|UWB)?|E|GPRS|EDGE|H\+?)$/.test(s)) return s;
  return '';
}
function networkText(v) {
  return parseBadge(optional(v,'text')) ||
    parseBadge(optional(v,'accessibilityLabel')) ||
    parseBadge(optional(v,'accessibilityValue')) ||
    parseBadge(optional(optional(v,'attributedText'),'string'));
}
// STStatusBarDataCellularEntry.type uses its own numbering, not simctl's.
// Prefer primary when it carries a valid data type (>0); fall back to secondary
// only when primary is off or reports type 0 (voice-only SIM while SIM 2 handles data).
function dataType(data) {
  const a=optional(data,'cellularEntry'), aOn=Boolean(optional(a,'isEnabled'));
  if (aOn) {
    const n=optional(a,'type');
    if (!Number.isInteger(n)) return null;
    if (n>0) return n;
  }
  const b=optional(data,'secondaryCellularEntry');
  if (optional(b,'isEnabled')) {
    const n=optional(b,'type');
    if (Number.isInteger(n) && (n>0 || !aOn)) return n;
  }
  return aOn ? 0 : null;
}
function mobileLabel(nativeText,type,cell,as4G) {
  if (cell<0) return '—';
  let label=nativeText;
  if (!label && cell>0) {
    // Keep generic generation labels for the 5G family unless UIKit supplies a suffix.
    const types={1:'1x',2:'GPRS',3:'E',4:'3G',5:'4G',6:'LTE',7:'4G',8:'LTE',9:'LTE',10:'5G',11:'5G',12:'5G',13:'5G'};
    label=types[type] || '';
  }
  return label==='LTE' && as4G ? '4G' : label || '—';
}
// STUIStatusBarDualCellularSignalView has no activeColor. Skip it before
// messaging the bridge; catching a missing getter still logs a warning.
function statusTint(bar,signals,item) {
  const barColor=optional(bar,'foregroundColor');
  if (barColor) return barColor;
  if (item?.clock && item.clock.window() && !item.clock.isHidden()) {
    const color=optional(item.clock,'textColor');
    if (color) return color;
  }
  for (const {v,kind} of signals) {
    if (kind!=='type' || v.isHidden()) continue;
    if (!/[0-9][:：.][0-9]{2}/.test(String(optional(v,'text')||''))) continue;
    const color=optional(v,'textColor');
    if (color) {
      if (item) item.clock=v;
      return color;
    }
  }
  for (const {v,kind,dual} of signals) {
    if (dual || (kind!=='wifi' && kind!=='cell')) continue;
    const color=safeGet(v,'activeColor');
    if (color) return color;
  }
  return cls('UIColor').labelColor();
}
`);

edit('const kind=/StatusBar.*StringView$/i.test(name)?',`const kind=/StatusBar.*(?:CellularType|DataNetworkType|CellularDataNetworkType)View$/i.test(name)?'badge':
        /StatusBar.*StringView$/i.test(name)?`);
edit('result.push({v,kind});', 'result.push({v,kind,dual:/DualCellularSignalView$/i.test(name)});');

// 3. 面板几何：前景图高 inkHeight，固定百分比/闪电/网络区域。
edit(`  const images=[0,1].map(()=>{
    const v=cls('UIImageView').alloc().initWithFrame_(frame);`,`  const images=[[0,0,width,inkHeight],frame].map(rect=>{
    const v=cls('UIImageView').alloc().initWithFrame_(rect);`);
edit('initWithFrame_(ring?[6,0,22,10]:[4,2,30,16])','initWithFrame_(percentFrame)');
edit("label.setFont_(cls('UIFont').boldSystemFontOfSize_(ring?9.6:11.5));",`label.setFont_(cls('UIFont').boldSystemFontOfSize_(11));
  label.setBaselineAdjustment_(1);
  label.setMinimumScaleFactor_(.65);`);
edit('initWithFrame_([0,0,22,12]);',`initWithFrame_([0,0,56/scale,12]);
  network.setBaselineAdjustment_(1);
  network.setMinimumScaleFactor_(.45);`);

// 4. 定位优化：支持「紧跟灵动岛 / 右侧居中 / 靠右对齐」三种基准，均自动避让灵动岛，并保持 18pt 弧角安全边距。
edit("  for (const rule of item.pin.rules) try { rule.setActive_(false); } catch(e) { log('DuoBar restore: '+e); }",
`  for (const rule of item.pin.rules) try { rule.setActive_(false); } catch(e) { log('DuoBar restore: '+e); }
  if (item.pin.guide) try { item.bar.removeLayoutGuide_(item.pin.guide); } catch(e) { log('DuoBar restore: '+e); }`);

edit(`  const limit=bw-18;
  if (link?.mode==='signals') try {
    const host=movingHost(leading,battery,bar,bw);
    if (host) {
      const half=width*vertical/2;
      const x=Math.min(limit-half,left+islandGap+half+offsetX);`,
`  const rightBound=18, restRight=26, centerInset=8, limit=bw-rightBound;
  if (link?.mode==='signals') try {
    const host=movingHost(leading,battery,bar,bw);
    if (host) {
      const half=width*vertical/2;
      const desired=alignMode==='右侧居中'
        ? Math.max(left+islandGap+half,(left+bw-centerInset)/2+offsetX)
        : alignMode==='靠右对齐'
        ? Math.max(left+islandGap+half,bw-restRight-half+offsetX)
        : left+islandGap+half+offsetX;
      const x=Math.min(limit-half,desired);`);

edit(`      const half=width*factor/2;
      const dx=islandGap+half+offsetX;
      const pin=item.pin;
      if (pin && pin.mode===mode && pin.anchor.isEqual_(anchor)) {
        if (pin.dx!==dx || pin.half!==half) {
          pin.x.setConstant_(dx);
          pin.bound.setConstant_(-18-half);
          pin.dx=dx;
          pin.half=half;
        }
      } else {
        unpin(item);
        stopMotion(panel);
        const origin=mode==='island'?anchor.rightAnchor():anchor.leftAnchor();
        const x=panel.centerXAnchor().constraintEqualToAnchor_constant_(origin,dx);
        const bound=panel.centerXAnchor().constraintLessThanOrEqualToAnchor_constant_(bar.rightAnchor(),-18-half);
        const y=panel.centerYAnchor().constraintEqualToAnchor_(battery.centerYAnchor());
        // Low priorities keep the replacement from moving system content.
        x.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
        const rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,y,bound];
        item.pin={anchor,mode,rules,x,bound,dx,half};
        panel.setTranslatesAutoresizingMaskIntoConstraints_(false);
        if (!item.attached || wasGroup) panel.setCenter_([Math.min(edge+dx,limit-half),cy]);
        for (const rule of rules) rule.setActive_(true);
        log(\`DuoBar: \${build} anchor=\${mode} gap=\${islandGap}\`);
      }`,
`      const half=width*factor/2;
      const dx=alignMode==='紧跟灵动岛' ? islandGap+half+offsetX : islandGap+half;
      const rx=alignMode==='靠右对齐' ? -restRight-half+offsetX : offsetX;
      const pin=item.pin;
      if (pin && pin.mode===mode && pin.alignMode===alignMode && pin.anchor.isEqual_(anchor)) {
        if (pin.dx!==dx || pin.rx!==rx || pin.half!==half) {
          if (alignMode==='紧跟灵动岛') {
            pin.x.setConstant_(dx);
          } else {
            pin.x.setConstant_(rx);
            pin.avoid.setConstant_(dx);
          }
          pin.bound.setConstant_(-rightBound-half);
          pin.dx=dx; pin.rx=rx; pin.half=half;
        }
      } else {
        unpin(item);
        stopMotion(panel);
        let guide=null;
        try {
          const origin=mode==='island'?anchor.rightAnchor():anchor.leftAnchor();
          const bound=panel.centerXAnchor().constraintLessThanOrEqualToAnchor_constant_(bar.rightAnchor(),-rightBound-half);
          const y=panel.centerYAnchor().constraintEqualToAnchor_(battery.centerYAnchor());
          let x, avoid=null, rules, initialX, tagMode='';
          if (alignMode==='右侧居中') {
            guide=cls('UILayoutGuide').alloc().init();
            bar.addLayoutGuide_(guide);
            const gl=guide.leftAnchor().constraintEqualToAnchor_(origin);
            const gr=guide.rightAnchor().constraintEqualToAnchor_constant_(bar.rightAnchor(),-centerInset);
            const gt=guide.topAnchor().constraintEqualToAnchor_(bar.topAnchor());
            const gh=guide.heightAnchor().constraintEqualToConstant_(1);
            gl.setPriority_(246); gr.setPriority_(246); gt.setPriority_(246); gh.setPriority_(246);
            x=panel.centerXAnchor().constraintEqualToAnchor_constant_(guide.centerXAnchor(),rx);
            avoid=panel.centerXAnchor().constraintGreaterThanOrEqualToAnchor_constant_(origin,dx);
            x.setPriority_(247); avoid.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
            rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),gl,gr,gt,gh,x,avoid,y,bound];
            initialX=Math.min(limit-half,Math.max(edge+dx,(edge+bw-centerInset)/2+rx));
            tagMode='(center)';
          } else if (alignMode==='靠右对齐') {
            x=panel.centerXAnchor().constraintEqualToAnchor_constant_(bar.rightAnchor(),rx);
            avoid=panel.centerXAnchor().constraintGreaterThanOrEqualToAnchor_constant_(origin,dx);
            x.setPriority_(247); avoid.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
            rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,avoid,y,bound];
            initialX=Math.min(limit-half,Math.max(edge+dx,bw+rx));
            tagMode='(right)';
          } else {
            x=panel.centerXAnchor().constraintEqualToAnchor_constant_(origin,dx);
            // Low priorities keep the replacement from moving system content.
            x.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
            rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,y,bound];
            initialX=Math.min(limit-half,edge+dx);
          }
          item.pin={anchor,mode,alignMode,guide,rules,x,y,avoid,bound,dx,rx,half};
          panel.setTranslatesAutoresizingMaskIntoConstraints_(false);
          if (!item.attached || wasGroup) panel.setCenter_([initialX,cy]);
          for (const rule of rules) rule.setActive_(true);
          log(\`DuoBar: \${build} anchor=\${mode}\${tagMode} gap=\${islandGap}\`);
        } catch (err) {
          if (guide) try { bar.removeLayoutGuide_(guide); } catch (_) {}
          throw err;
        }
      }`);

edit('  const x=Math.min(limit-width*factor/2,(fixedX?bw-72:(left+right)/2)+offsetX);',
     "  const baseX=fixedX ? bw-72 : alignMode==='靠右对齐' ? bw-restRight-width*factor/2 : (left+right)/2;\n  const x=Math.min(limit-width*factor/2,baseX+offsetX);");

edit('const valid=w>=15 && w<=48 && h>=8 && h<=24 && bx>bw*.52 && bx+w<=bw+1;',
     'const valid=w>=15 && w<=48 && h>=8 && h<=24 && (by>=2 || bh<40) && bx>bw*.52 && bx+w<=bw+1;');

// 5. 更新逻辑：超轻量增量路径（已挂载+AutoLayout+Wi-Fi 跳过几何与信号遍历）、复用探针状态、零毛刺 10s 维护、局部动画刷新。
edit('  if (item.ui) item.ui.panel.removeFromSuperview();\n  item.attached=false;',
     '  if (item.ui) item.ui.panel.removeFromSuperview();\n  item.attached=false; item.posKey=null; item._st=null; item.forceLayout=false;');

edit('function update(item) {',`function applyVisuals(item,pct,displayWifi,cell,cell2,charging,lowPower,type,radio,tint) {
  const {images,label,network,wireless}=item.ui;
  const inkKey=[pct,cell,cell2,charging?1:0,showPercent?1:0,cell2>=0?dots.key:''].join(':');
  const chargeKey=String(pct);
  const wifiKey=displayWifi>=0 ? displayWifi+':'+(showPercent?1:0) : '';
  const key=[inkKey,wifiKey,radio,lowPower?1:0].join('|');
  if (item.key!==key || !item.attached) {
    if (item.inkKey!==inkKey || !item.attached) {
      images[0].setImage_(lruGet(inkImgCache,inkKey,16,()=>image(inkPng(pct,cell,showPercent,cell2,charging,dots))));
      item.inkKey=inkKey;
    }
    if (item.chargeKey!==chargeKey || !item.attached) {
      images[1].setImage_(lruGet(chargeImgCache,chargeKey,8,()=>image(chargePng(pct))));
      item.chargeKey=chargeKey;
    }
    const wifiImg=wifiKey ? lruGet(wifiImgCache,wifiKey,8,()=>image(wirelessPng(displayWifi,showPercent))) : null;
    const colors=cls('UIColor');
    images[1].setTintColor_(lowPower ? colors.systemYellowColor() : pct<=20 && !charging ? colors.systemRedColor() : colors.systemGreenColor());
    label.setText_(String(pct)+'%');
    label.setHidden_(!showPercent);
    network.setCenter_([showPercent?networkX:width/2,textY]);
    switchGlyph(item,radio,wifiImg);
    item.key=key;
  }
  if (!item.attached || !sameObj(tint,item.tint)) {
    images[0].setTintColor_(tint);
    label.setTextColor_(tint);
    network.setTextColor_(tint);
    wireless.setTintColor_(tint);
  }
  item.wifi=displayWifi; item.cell=cell; item.cell2=cell2;
  item.pct=pct; item.charging=charging; item.lowPower=lowPower;
  item.type=type; item.tint=tint;
  const status=(radio || 'Wi-Fi')+' rows='+(cell2>=0?2:1);
  if (item.status!==status) {
    log(\`DuoBar: \${build} wifi=\${displayWifi} cell=\${cell} cell2=\${cell2} display=\${status}\`);
    item.status=status;
  }
}
function update(item) {`);

edit('  // Keep the replacement mounted while UIKit temporarily hides the whole bar.\n  if (bar.isHidden()) return;',
     '  // Keep the replacement mounted while UIKit temporarily hides the bar or its window.\n  if (bar.isHidden() || winHidden(bar.window())) { item._st=null; return; }');

edit(`  const wifiEntry=optional(data,'wifiEntry');
  const wifi=wifiEntry?signal(wifiEntry,3):-1, cell=signal(data.cellularEntry(),4);
  const level=battery.chargePercent();
  requireValue(Number.isFinite(level) && level>=0 && level<=1,'invalid battery');
  const pct=Math.round(level*100);
  const state=optional(optional(data,'mainBatteryEntry'),'state');
  const charging=state===1 || state===2;
  const [, ,bw,bh]=bar.bounds();`,
`  const st=item._st || readStatus(data,battery,item);
  item._st=null;
  const {wifi,cell,cell2,type,charging,lowPower}=st;
  if (wifi<0 && cell<0 && !st.hasCellEntry) throw Error('missing cellular data');
  requireValue(Number.isFinite(st.level) && st.level>=0 && st.level<=1,'invalid battery');
  const pct=st.pct;
  const mode=[wifi>=0,cell>=0,cell>0,cell2>=0,type??''].join(':');
  const [, ,bw,bh]=bar.bounds();
  if (item.attached && item.pin && !item.forceLayout && wifi>=0 &&
      mode===item.mode && bw===item.bw && bh===item.bh &&
      battery.isHidden() && item.ui?.panel.isDescendantOfView_(bar)) {
    const tint=statusTint(bar,item.signals,item);
    applyVisuals(item,pct,wifi,cell,cell2,charging,lowPower,type,'',tint);
    item.error=null;
    return;
  }`);

edit(`  const mode=[wifi>=0,cell>=0].join(':');
  if (mode!==item.mode || item.signals.some(s=>!s.v.window())) {`,
`  if (mode!==item.mode || item.signals.some(s=>!s.v.window())) {`);

edit("let left=bx, leading=null, radio='';", "let left=bx, leading=null, radio='', badge='';");
edit("if (kind==='type' && wifi>=0) continue;", "if ((kind==='type' || kind==='badge') && wifi>=0) continue;");
edit("if (kind==='type') {",`if (kind==='badge') {
      badge=networkText(v) || badge;
    } else if (kind==='type') {`);

edit("optional(bar,'foregroundColor') || optional(item.signals.find(s=>s.kind!=='type')?.v,'activeColor') || cls('UIColor').labelColor()",
     'statusTint(bar,item.signals,item)');

edit(`  if (!radio && wifi<0) radio=cell>0?'LTE':'—';
  if (forceMobile) radio='LTE';
  if (radio==='LTE' && use4G) radio='4G';
  const displayWifi=forceMobile?-1:wifi;
  const key=[pct,displayWifi,cell,charging,showPercent,radio].join(':');
  if (item.key!==key || !item.attached) {
    if (cachedKey!==key) {
      cachedImages=masks(pct,displayWifi,cell,showPercent).map(data=>data?image(data):null);
      cachedKey=key;
    }
    images.forEach((v,i)=>v.setImage_(cachedImages[i]));
    const colors=cls('UIColor');
    images[1].setTintColor_(pct<=20 && !charging ? colors.systemRedColor() : colors.systemGreenColor());
    label.setText_(String(pct)+(ring?'':'%')+(charging?'ϟ':''));
    label.setHidden_(!showPercent);
    network.setCenter_(ring?[17,showPercent?17.5:16]:[showPercent?46:31,10]);
    switchGlyph(item,radio,cachedImages[2]);
    item.key=key;
  }
  images[0].setTintColor_(tint);
  label.setTextColor_(tint);
  network.setTextColor_(tint);
  wireless.setTintColor_(tint);
  if (!item.attached) requireValue(images.every(v=>v.image()),'indicator images missing');
  position(item,leading,left,right,cy,bw,bh);`,
`  const nativeText=badge || radio;
  const activeCell=Math.max(cell,cell2);
  radio=wifi<0 ? mobileLabel(nativeText,type,activeCell,use4G) : '';
  if (wifi<0) {
    const info='native='+(nativeText||'-')+' type='+(type??'?')+' label='+radio;
    if (item.radioInfo!==info) log('DuoBar radio: '+info);
    item.radioInfo=info;
  } else item.radioInfo=null;
  applyVisuals(item,pct,wifi,cell,cell2,charging,lowPower,type,radio,tint);
  if (!item.attached) requireValue(images.every(v=>v.image()),'indicator images missing');
  const posKey=[bw,bh,left,right,cy,size,alignMode,offsetX,fixedX?1:0,followIsland?1:0,islandGap].join(':');
  if (!item.attached || item.forceLayout || item.posKey!==posKey) {
    position(item,leading,left,right,cy,bw,bh);
    item.posKey=posKey;
  }
  item.bw=bw; item.bh=bh; item.forceLayout=false;`);

edit(`  for (const v of targets) {
    if (!item.hidden.has(v)) {
      whenGone(v,'setHidden:',0);
      item.hidden.add(v);
    }
    if (!v.isHidden()) v.setHidden_(true);
  }
  item.error=null;
  item.wifi=wifi;
  const status=radio || 'Wi-Fi';
  if (item.status!==status) {
    log(\`DuoBar: \${build} wifi=\${wifi} cell=\${cell} display=\${status}\`);
    item.status=status;
  }`,
`  const registered=item.registered || (item.registered=new Set());
  for (const v of targets) {
    if (!registered.has(v)) {
      whenGone(v,'setHidden:',0);
      registered.add(v);
    }
    item.hidden.add(v);
    if (!v.isHidden()) v.setHidden_(true);
  }
  item.error=null;`);

edit(`function track(battery) {
  if (!battery.window()) return;
  for (const item of items) {
    if (!battery.isEqual_(item.battery)) continue;
    if (battery.isDescendantOfView_(item.bar)) return;
    restore(item);
    item.detached=true;
  }
  let bar=battery.superview();
  for (let i=0; bar && i<14; i++,bar=bar.superview()) {
    if (!/^<STUIStatusBar:/.test(String(bar)) && !bar.isKindOfClass_('STUIStatusBar')) continue;
    items.push({bar,battery,hidden:new Set()});
    break;
  }
}`,
`function track(battery) {
  if (!battery.window()) {
    for (const item of items) {
      if (battery.isEqual_(item.battery)) {
        restore(item);
        item.detached=true;
      }
    }
    return null;
  }
  for (const item of items) {
    if (!battery.isEqual_(item.battery)) continue;
    if (battery.isDescendantOfView_(item.bar)) return item;
    restore(item);
    item.detached=true;
  }
  let bar=battery.superview();
  for (let i=0; bar && i<14; i++,bar=bar.superview()) {
    if (!/^<STUIStatusBar:/.test(String(bar)) && !bar.isKindOfClass_('STUIStatusBar')) continue;
    // Remove any previous DuoBar item on the same status bar (e.g. Lock Screen wake
    // or App -> Home rebuilding _UIBatteryView) so its panel never strands at y=0.
    for (const old of items) {
      if (!old.detached && sameObj(old.bar,bar)) {
        restore(old);
        old.detached=true;
      }
    }
    const item={bar,battery,hidden:new Set()};
    items.push(item);
    return item;
  }
}`);

edit(`    for (const v of batch) {
      try { track(v); } catch (e) { log('DuoBar: '+e); }
    }
    refresh();
    after(.18,()=>{ if (enabled && session===generation) refresh(); });`,
`    const changed=[];
    for (const v of batch) {
      try {
        const it=track(v);
        if (it && !changed.includes(it)) changed.push(it);
      } catch (e) { log('DuoBar: '+e); }
    }
    items=items.filter(item=>!item.detached || item.hidden.size);
    if (!changed.length) return;
    refresh(changed);
    const unsettled=changed.filter(it=>items.includes(it) && (!it.attached || !it.pin));
    if (unsettled.length) after(.25,()=>{
      if (!enabled || session!==generation) return;
      const live=unsettled.filter(it=>items.includes(it) && (!it.attached || !it.pin));
      if (live.length) refresh(live);
    });`);

edit("onPrefs(()=>{ if (enabled) { settings(); refresh(); } });",
     "onPrefs(()=>{ if (enabled) { settings(); for (const it of items) it.forceLayout=true; refresh(); } });");

edit('  items.forEach(restore);\n  items=[];\n  if (!on) return;',
     '  items.forEach(restore);\n  items=[];\n  if (!on) { clearCaches(); return; }');

edit(`let probe=0;
every(.4,()=>{
  if (!enabled) return;
  // Check only the Wi-Fi entry between full status updates. A full window walk
  // still runs at the original cadence, never on each animation frame.
  if (++probe%10) {
    for (const item of items) {
      if (!item.attached || item.pending) continue;
      const data=optional(item.bar,'currentData') || optional(item.bar,'currentAggregatedData');
      if (!data) continue;
      const entry=optional(data,'wifiEntry');
      const connected=entry && optional(entry,'isEnabled');
      if (!!connected!==(item.wifi>=0) || (connected && optional(entry,'displayValue')!==item.wifi)) refresh([item]);
    }
    return;
  }
  refresh();
  // Recover from missed callbacks without walking every window on every tick.
  ticks++;
  if (ticks%(watching?15:3)===0 || (!items.length && ticks%2===0)) {
    const count=items.length;
    discover();
    if (items.length!==count) refresh();
  }
});`,
`function readStatus(data, battery, item) {
  const wifiEntry=optional(data,'wifiEntry');
  const wifi=wifiEntry ? signal(wifiEntry,3) : -1;
  const c1=optional(data,'cellularEntry');
  const c1On=Boolean(optional(c1,'isEnabled'));
  let cell=-1, cell2=-1, type=null;
  if (c1On) {
    try { const n=c1.displayValue(); if (Number.isInteger(n) && n>=0 && n<=4) cell=n; } catch (_) {}
  }
  const c1Type=wifi<0 && c1On ? optional(c1,'type') : null;
  const needC2=dualSIM || cell<0 || (wifi<0 && (!c1On || c1Type===0));
  const c2=needC2 ? optional(data,'secondaryCellularEntry') : null;
  const c2On=Boolean(optional(c2,'isEnabled'));
  let rawCell2=-1;
  if (c2On && (dualSIM || cell<0)) {
    try { const n=c2.displayValue(); if (Number.isInteger(n) && n>=0 && n<=4) rawCell2=n; } catch (_) {}
  }
  if (cell<0) { cell=rawCell2; cell2=-1; } else { cell2=dualSIM ? rawCell2 : -1; }
  if (wifi<0) {
    if (c1On) {
      if (!Number.isInteger(c1Type)) type=null;
      else if (c1Type>0) type=c1Type;
      else {
        const n2=c2On ? optional(c2,'type') : null;
        type=(Number.isInteger(n2) && n2>0) ? n2 : 0;
      }
    } else if (c2On) {
      const n2=optional(c2,'type');
      type=Number.isInteger(n2) ? n2 : null;
    }
  }
  const level=optional(battery,'chargePercent');
  const pct=Number.isFinite(level) && level>=0 && level<=1 ? Math.round(level*100) : item.pct;
  const mainBat=optional(data,'mainBatteryEntry');
  const state=optional(mainBat,'state');
  const charging=state===1 || state===2;
  let lowPower=false;
  if (item.batSaver===undefined) item.batSaver=!battery.respondsToSelector_ || Boolean(battery.respondsToSelector_('saverModeActive'));
  if (item.batSaver) lowPower=Boolean(optional(battery,'saverModeActive'));
  else if (mainBat) {
    if (item.entSaver===undefined) item.entSaver=!mainBat.respondsToSelector_ || Boolean(mainBat.respondsToSelector_('saverModeActive'));
    if (item.entSaver) lowPower=Boolean(optional(mainBat,'saverModeActive'));
  }
  return {wifi,cell,cell2,type,level,pct,charging,lowPower,hasCellEntry:Boolean(c1)};
}
function probeChanged(item) {
  const {bar,battery}=item;
  const win=bar.window();
  if (!win || !battery.window() || !battery.isDescendantOfView_(bar)) {
    item.detached=true;
    restore(item);
    return false;
  }
  if (bar.isHidden() || winHidden(win)) return false;
  if (item.pin?.y && typeof item.pin.y.isActive==='function' && !item.pin.y.isActive()) {
    unpin(item); item.forceLayout=true; return true;
  }
  if (!battery.isHidden()) { item.forceLayout=true; return true; }
  if (item.forceLayout) return true;
  const data=optional(bar,'currentData') || optional(bar,'currentAggregatedData');
  if (!data) return false;
  const st=readStatus(data,battery,item);
  if (st.wifi!==item.wifi || st.cell!==item.cell || st.cell2!==item.cell2 ||
      st.pct!==item.pct || st.charging!==item.charging || st.lowPower!==item.lowPower || st.type!==item.type) {
    item._st=st;
    return true;
  }
  const fg=optional(bar,'foregroundColor');
  if (fg && !sameObj(fg,item.tint)) { item._st=st; return true; }
  if (!fg && item.clock && item.clock.window() && !item.clock.isHidden()) {
    const cc=optional(item.clock,'textColor');
    if (cc && !sameObj(cc,item.tint)) { item._st=st; return true; }
  }
  return false;
}
let probe=0;
every(1,()=>{
  if (!enabled) return;
  const maintain=++probe%10===0;
  let reaped=false;
  for (const item of items) {
    if (item.pending) continue;
    if (!item.attached) {
      const win=item.bar.window();
      if (!win || !item.battery.window() || !item.battery.isDescendantOfView_(item.bar)) {
        item.detached=true;
        restore(item);
        reaped=true;
        continue;
      }
      if (!item.bar.isHidden() && !winHidden(win) && (!item.error || maintain)) refresh([item]);
      continue;
    }
    if (probeChanged(item)) { refresh([item]); continue; }
    if (item.detached) reaped=true;
  }
  if (reaped) items=items.filter(item=>!item.detached || item.hidden.size);
  if (!maintain) return;
  ticks++;
  if (!items.length || (!watching && ticks%3===0)) {
    const count=items.length;
    discover();
    if (items.length!==count) refresh();
  }
});`);

new Script(js); // 只检查语法，不在本机执行原版脚本。

// jinsb 将所有 note 合并到页脚。让滑块标题单独说明对象、单位和方向。
const controls=new Map(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p]));
function setting(key,title,extra={}) {
  const control=controls.get(key);
  if (!control) throw Error('缺少原版设置 '+key);
  return {...control,title,...extra};
}
const prefs=[
  {key:'dualSIM',kind:'switch',title:'双卡信号分两排显示',default:true},
  {key:'dotDiameter',kind:'slider',title:'信号点直径（px）',default:5,min:4,max:7,step:1},
  {key:'dotGap',kind:'slider',title:'两排信号点间距（px）',default:5,min:2,max:6,step:1},
  {key:'dotShift',kind:'slider',title:'信号点偏移（px）  − 上移 / + 下移',default:0,min:-3,max:4,step:1},
  setting('size','胶囊整体大小（%）'),
  {key:'alignMode',kind:'choice',title:'胶囊对齐方式',default:'紧跟灵动岛',options:['紧跟灵动岛','右侧居中','靠右对齐']},
  setting('offsetX','胶囊偏移（pt）  − 左移 / + 右移',{min:-60,max:60}),
  setting('fixedX','锁定胶囊横向位置'),
  setting('followIsland','跟随灵动岛移动'),
  setting('islandGap','胶囊与灵动岛的间距（pt）'),
  setting('showPercent','显示电量百分比'),
  setting('use4G','将 LTE 显示为 4G'),
  {kind:'note',title:'双卡顺序由系统决定。信号点设置仅对双排生效。'},
  {kind:'note',title:'「紧跟灵动岛」贴近灵动岛右侧；「右侧居中」在灵动岛与右边缘间自动居中；「靠右对齐」贴近右侧。三者均自动避让灵动岛。'},
  {kind:'note',title:'切换对齐方式后，建议先把「胶囊偏移」归零再微调。锁定位置后，对齐方式与灵动岛设置均不生效。'},
  {kind:'note',title:'支持低电量模式黄色进度环；4G 选项只替换 LTE 字样，网络类型未知时显示「—」。'}
];
const patched={
  ...pkg,id:'local.duobar.capsule.dualsim',name:'DuoBar 双卡胶囊',version,
  icon:'icons/local.duobar.capsule.dualsim.png',
  author:'Lober26（原作） / 非官方修改版',
  description:'在状态栏胶囊中显示电量、双卡信号和 Wi-Fi 或蜂窝网络类型。分层图像缓存、自动跳过隐藏状态栏与低开销 1s 刷新，支持紧跟灵动岛 / 右侧居中 / 靠右对齐、副卡蜂窝数据识别与低电量模式黄环。启用前请关闭原版 DuoBar Ring 和 Capsule。',
  prefs,script:js
};
const contrast={
  id:'local.nethud.contrast',name:'NetHUD 网速对比度',version:nethudVersion,
  icon:'icons/local.nethud.contrast.png',
  author:'x-dr',section:'Status Bar',
  description:'按网速文字颜色搭配半透明底色，低开销 1s 节拍，支持最低 20% 不透明度、动态深浅色自适应与稳定态低频扫描。只使用内置 NetHUD 的顶部单行布局，无需安装 DuoBar。',
  prefs:[
    {key:'style',kind:'choice',title:'网速配色',default:'自动',options:['自动','白字深底','黑字浅底']},
    {key:'opacity',kind:'slider',title:'底色不透明度（%）',min:20,max:100,step:2,default:72},
    {key:'dedupe',kind:'switch',title:'隐藏重叠的单行网速',default:true},
    {kind:'note',title:'自动模式按文字亮度搭配底色：白字配深底，黑字配浅底。底色太深时可调低不透明度（最低 20%）。'},
    {kind:'note',title:'想固定字色，可选「白字深底」或「黑字浅底」。'},
    {kind:'note',title:'只有检测到多行网速重叠时才隐藏多余的行。字号和顶部距离请在内置 NetHUD 中调整。'},
  ],
  script:readFileSync(new URL('./nethud-contrast.js',import.meta.url),'utf8')
};
new Script(contrast.script);

const ROOT=dirname(fileURLToPath(import.meta.url));
const VALID_KINDS=new Set(['switch','slider','text','choice','note']);
function loadCommunityTweaks() {
  const dir=join(ROOT,'tweaks');
  if (!existsSync(dir)) return {packages:[],icons:[]};
  const loaded=[], icons=[];
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    if (!entry.isDirectory()) continue;
    const folder=join(dir,entry.name);
    const metaPath=join(folder,'package.json');
    if (!existsSync(metaPath)) continue;
    const meta=JSON.parse(readFileSync(metaPath,'utf8'));
    const scriptFile=meta.script || 'tweak.js';
    const script=readFileSync(join(folder,scriptFile),'utf8').replace(/\r\n/g,'\n');
    for (const req of ['id','name','version']) {
      if (!meta[req]) throw Error(entry.name+': package.json 缺少 '+req);
    }
    const verMatch=/^const VERSION = "([^"]+)"/m.exec(script);
    if (verMatch && verMatch[1]!==meta.version) {
      throw Error(`${entry.name}: tweak.js 版本为 ${verMatch[1]}，package.json 为 ${meta.version}`);
    }
    const prefs=(meta.prefs || []).map(orig=>{
      const p={...orig};
      if (!VALID_KINDS.has(p.kind) || (p.kind!=='note' && !p.key)) {
        throw Error(entry.name+': 无效配置项 '+JSON.stringify(p));
      }
      if (typeof p.options==='string') {
        const without=new Set(p.without || []);
        delete p.without;
        const tableRe=new RegExp(`^const ${p.options} = \\{\\n([\\s\\S]*?)^\\};`,'m');
        const tableMatch=tableRe.exec(script);
        if (!tableMatch) throw Error(`${entry.name}: 未找到选项表 ${p.options}`);
        const keys=[...tableMatch[1].matchAll(/^ {2}"([^"]+)": /gm)].map(m=>m[1]).filter(k=>!without.has(k));
        p.options=['None',...keys];
      }
      return p;
    });
    new Script(script);
    const outPkg={
      id:meta.id,
      name:meta.name,
      version:meta.version,
      author:meta.author,
      section:meta.section,
      description:meta.description
    };
    if (meta.only) outPkg.only=meta.only;
    if (meta.app) outPkg.app=meta.app;
    const iconSrc=join(folder,'icon.png');
    if (existsSync(iconSrc)) {
      const iconRel=`icons/${meta.id}.png`;
      outPkg.icon=iconRel;
      icons.push({src:iconSrc,dst:join(ROOT,iconRel),rel:iconRel});
    }
    outPkg.prefs=prefs;
    outPkg.script=script;
    loaded.push(outPkg);
  }
  loaded.sort((a,b)=>a.name.localeCompare(b.name,'en'));
  return {packages:loaded,icons};
}

const community=loadCommunityTweaks();
const out={
  name:'jinsb 插件合集',
  icon:'icons/source.png',
  description:'jinsb 状态栏与系统插件合集，收录 DuoBar 双卡胶囊、NetHUD 网速对比度，以及 Bounce It!、FaceSkip、PullOver Pro、Triggr Lite（来自 Jond_ie），可按需分别安装。',
  packages:[patched,contrast,...community.packages]
};
// Maintained here directly. Community icons are copied from tweaks/ below.
for (const {icon} of [out,patched,contrast]) {
  if (!existsSync(join(ROOT,icon))) throw Error('缺少图标 '+icon);
}
const serialized=JSON.stringify(out,null,2)+'\n';
const targets=customOut ? [outputPath] : [outputPath,'duobar-dual.json'];
if (checkOnly) {
  for (const file of targets) {
    const existing=readFileSync(file,'utf8');
    if (existing!==serialized) throw Error(file+' 与构建产物不一致，请运行构建脚本更新。');
  }
  if (!customOut) {
    for (const ic of community.icons) {
      if (!existsSync(ic.dst) || !readFileSync(ic.src).equals(readFileSync(ic.dst))) {
        throw Error(ic.rel+' 图标与源码不一致，请运行构建脚本更新。');
      }
    }
  }
  console.log('校验通过：'+targets.join('、')+'（共 '+out.packages.length+' 个插件）与源码一致');
} else {
  if (!customOut && community.icons.length) {
    mkdirSync(join(ROOT,'icons'),{recursive:true});
    for (const ic of community.icons) copyFileSync(ic.src,ic.dst);
  }
  for (const file of targets) {
    writeFileSync(file,serialized,force ? undefined : {flag:'wx'});
  }
  console.log('已生成 '+targets.join('、')+'（共 '+out.packages.length+' 个插件）');
}
