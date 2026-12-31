// Node.js 20+ 运行 node build-duobar-dual.mjs stable-en.json
// 输入为 Lober26 Community 的原始 stable-en.json。仅修改 Capsule 1.1.0，另收录独立的网速对比度插件。
// https://loberjailed.github.io/Lober26-Source/stable-en.json
import {readFileSync,writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';
const source=JSON.parse(readFileSync(process.argv[2]||'stable-en.json','utf8').replace(/^\uFEFF/,''));
const pkg=source.packages.find(p=>p.id==='com.lober26.duobar.capsule');
if(!pkg || pkg.version!=='1.1.0') throw Error('需要原版 DuoBar Capsule 1.1.0');
let js=pkg.script.replace(/\r\n/g,'\n');
if(createHash('sha256').update(js).digest('hex')!=='9878ad993cf0817c68553f7ad99fc9663adc5d7b78972bb317e55ff6e5d0d0ae') throw Error('上游脚本已变化，请先检查差异。');
function edit(before,after){
  if(js.split(before).length!==2) throw Error('匹配失败 '+before);
  js=js.replace(before,()=>after);
}
const version='1.1.0.6';
edit("build = 'Capsule 1.1.0'", `build = 'Capsule Dual ${version}'`);
edit('function settings() {',`let dualSIM=true, dots;
function pixelPref(key,fallback,min,max) {
  const value=Number(pref(key) ?? fallback);
  return Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):fallback;
}
function settings() {
  dots=dotLayout(pixelPref('dotDiameter',5,4,7),pixelPref('dotGap',5,2,6),pixelPref('dotShift',0,-3,4));
  dualSIM=Boolean(pref('dualSIM') ?? true);`);
// 1. 两个系统条目按返回顺序排列。保留 0 格，不将它误认为未启用。
// 如果只有一个条目可用，沿用原来的单排样式。
edit('function networkText(v) {',`function readLine(data, key) {
  const entry=optional(data,key);
  if (!entry) return -1;
  try { return signal(entry,4); } catch (_) { return -1; }
}
function readLines(data) {
  const a=readLine(data,'cellularEntry');
  const b=dualSIM || a<0 ? readLine(data,'secondaryCellularEntry') : -1;
  return a<0 ? [b,-1] : [a,b];
}
function networkText(v) {`);
edit('const wifi=wifiEntry?signal(wifiEntry,3):-1, cell=signal(data.cellularEntry(),4);',`const wifi=wifiEntry?signal(wifiEntry,3):-1;
  const [cell,cell2]=readLines(data);
  if (cell<0 && !optional(data,'cellularEntry')) throw Error('missing cellular data');`);
// 2. 双卡圆点在 3 倍图层中单独画。只延长前景图的底部，保持电量、网络和胶囊锚点不变。
edit('function png(rows) {','function png(rows, pixelsHigh=height*scale) {');
edit('concat(word(height*scale),[8,3,0,0,0])','concat(word(pixelsHigh),[8,3,0,0,0])');
edit('function masks(percent,wifi,cell,showPercent=true) {',`const inkHeight=height+3;
function dotLayout(diameter,gap,shift) {
  // Top edge at least two pixels below the centered Wi-Fi symbol.
  const top=Math.max(49,59-diameter-Math.floor(gap/2)+shift);
  return {diameter,gap,top,bottom:top+diameter+gap,key:[diameter,gap,top].join('/')};
}
function drawRows(ink,first,second,layout) {
  const stride=width*scale+1;
  const {diameter:d,top,bottom}=layout;
  const r=d/2;
  for (let k=0;k<4;k++) {
    const cx=(width/2+(k-1.5)*5)*scale;
    for (let j=0;j<d;j++) {
      const dy=j+.5-r;
      const upper=(top+j)*stride+1;
      const lower=(bottom+j)*stride+1;
      for (let i=Math.floor(cx-r);i<cx+r;i++) {
        const dx=i+.5-cx;
        const opacity=Math.min(1,Math.max(0,r+.5-Math.sqrt(dx*dx+dy*dy)));
        ink[upper+i]=Math.round(opacity*(k<first?15:5));
        ink[lower+i]=Math.round(opacity*(k<second?15:5));
      }
    }
  }
}
function masks(percent,wifi,cell,showPercent=true,cell2=-1) {`);
edit('      for (let k=0;k<4;k++) {\n        const offset=', '      if (cell2<0 && y>=18 && Math.abs(dx)<10) for (let k=0;k<4;k++) {\n        const offset=');
edit('  return [png(ink),png(charge),wifi>=0?png(wireless):null];',`  const rows=inkHeight*scale;
  while (ink.length<rows*(width*scale+1)) ink.push(0);
  if (cell2>=0) drawRows(ink,cell,cell2,dots);
  return [png(ink,rows),png(charge),wifi>=0?png(wireless):null];`);
edit(`  const images=[0,1].map(()=>{
    const v=cls('UIImageView').alloc().initWithFrame_(frame);`,`  const images=[[0,0,width,inkHeight],frame].map(rect=>{
    const v=cls('UIImageView').alloc().initWithFrame_(rect);`);
// 3. 第二路强度变化时重绘，沿用原版的刷新频率。
edit('[wifi>=0,cell>=0]', '[wifi>=0,cell>=0,cell2>=0]');
edit('[pct,displayWifi,cell,charging,showPercent,radio]', '[pct,displayWifi,cell,cell2,charging,showPercent,radio,cell2>=0?dots.key:null]');
edit('masks(pct,displayWifi,cell,showPercent)', 'masks(pct,displayWifi,cell,showPercent,cell2)');
edit("const status=radio || 'Wi-Fi';","const status=(radio || 'Wi-Fi')+' rows='+(cell2>=0?2:1);");
edit(' cell=${cell} display=', ' cell=${cell} cell2=${cell2} display=');
// 4. 系统的网络徽标可能是独立视图。不要把它当作信号格，也不要用格数猜网络制式。
edit(js.slice(js.indexOf('function networkText(v) {'),js.indexOf('function findSignals(bar) {')),String.raw`function parseBadge(value) {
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
// Use the primary status entry while enabled. Never choose the faster SIM.
function dataType(data) {
  let entry=optional(data,'cellularEntry');
  if (!optional(entry,'isEnabled')) {
    entry=optional(data,'secondaryCellularEntry');
    if (!optional(entry,'isEnabled')) return null;
  }
  const n=optional(entry,'type');
  return Number.isInteger(n) ? n : null;
}
function mobileLabel(nativeText,type,cell,as4G) {
  if (cell<0) return '—';
  let label=nativeText;
  if (!label && cell>0) {
    // Keep generic generation labels for the 5G family unless UIKit supplies a suffix.
    const types={4:'3G',5:'4G',7:'4G',8:'LTE',9:'LTE',10:'5G',11:'5G',12:'5G',13:'5G'};
    label=types[type] || '';
  }
  return label==='LTE' && as4G ? '4G' : label || '—';
}
`);
edit('const kind=/StatusBar.*StringView$/i.test(name)?',`const kind=/StatusBar.*(?:CellularType|DataNetworkType|CellularDataNetworkType)View$/i.test(name)?'badge':
        /StatusBar.*StringView$/i.test(name)?`);
edit("let left=bx, leading=null, radio='';", "let left=bx, leading=null, radio='', badge='';");
edit("if (kind==='type' && wifi>=0) continue;", "if ((kind==='type' || kind==='badge') && wifi>=0) continue;");
edit("if (kind==='type') {",`if (kind==='badge') {
      badge=networkText(v) || badge;
    } else if (kind==='type') {`);
// STUIStatusBarDualCellularSignalView has no activeColor. Skip it before
// messaging the bridge; catching a missing getter still logs a warning.
edit('result.push({v,kind});', 'result.push({v,kind,dual:/DualCellularSignalView$/i.test(name)});');
edit("function findSignals(bar) {", `function statusTint(bar,signals) {
  const barColor=optional(bar,'foregroundColor');
  if (barColor) return barColor;
  for (const {v,kind} of signals) {
    if (kind!=='type' || v.isHidden()) continue;
    if (!/[0-9][:：.][0-9]{2}/.test(String(optional(v,'text')||''))) continue;
    const color=optional(v,'textColor');
    if (color) return color;
  }
  for (const {v,kind,dual} of signals) {
    if (dual || (kind!=='wifi' && kind!=='cell')) continue;
    try {
      if (v.respondsToSelector_('activeColor')) {
        const color=v.activeColor();
        if (color) return color;
      }
    } catch (_) {}
  }
  return cls('UIColor').labelColor();
}
function findSignals(bar) {`);
edit("optional(bar,'foregroundColor') || optional(item.signals.find(s=>s.kind!=='type')?.v,'activeColor') || cls('UIColor').labelColor()",
     'statusTint(bar,item.signals)');
edit(`  if (!radio && wifi<0) radio=cell>0?'LTE':'—';
  if (forceMobile) radio='LTE';
  if (radio==='LTE' && use4G) radio='4G';`,`  const nativeText=badge || radio;
  const type=wifi<0 ? dataType(data) : null;
  radio=wifi<0 ? mobileLabel(nativeText,type,cell,use4G) : '';
  if (wifi<0) {
    const info='native='+(nativeText||'-')+' type='+(type??'?')+' label='+radio;
    if (item.radioInfo!==info) log('DuoBar radio: '+info);
    item.radioInfo=info;
  } else item.radioInfo=null;`);
// Remove upstream's disabled force-LTE test path too.
edit(', lteTest = false;', ';');
edit(' use4G=false, forceMobile=false,', ' use4G=false,');
edit("  forceMobile=lteTest && Boolean(pref('forceMobile'));\n", '');
edit('const displayWifi=forceMobile?-1:wifi;', 'const displayWifi=wifi;');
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
edit('function masks(percent,wifi,cell,showPercent=true,cell2=-1) {',`// 3x pixels: percent [17,91), bolt [95,112), carrier [115,171).
// Only the foreground template changes when the charging indicator appears.
const percentFrame=[17/scale,7/scale,74/scale,16];
const networkX=143/scale, textY=31/scale;
const bolt=Array.from('${boltMask()}',digit=>parseInt(digit,16));
function drawBolt(ink) {
  for(let y=0;y<28;y++) {
    const start=(17+y)*(width*scale+1)+1+95;
    for(let x=0;x<17;x++) ink[start+x]=bolt[y*17+x];
  }
}
function masks(percent,wifi,cell,showPercent=true,cell2=-1,charging=false) {`);
edit('  if (cell2>=0) drawRows(ink,cell,cell2,dots);',`  if (cell2>=0) drawRows(ink,cell,cell2,dots);
  if (showPercent && charging) drawBolt(ink);`);
edit('masks(pct,displayWifi,cell,showPercent,cell2)', 'masks(pct,displayWifi,cell,showPercent,cell2,charging)');
edit('const wx=x-(ring?17:showPercent?46:31)', 'const wx=x-(showPercent?networkX:width/2)');
edit('initWithFrame_(ring?[6,0,22,10]:[4,2,30,16])','initWithFrame_(percentFrame)');
edit('label.setFont_(cls(\'UIFont\').boldSystemFontOfSize_(ring?9.6:11.5));',`label.setFont_(cls('UIFont').boldSystemFontOfSize_(11));
  label.setBaselineAdjustment_(1);
  label.setMinimumScaleFactor_(.65);`);
edit('initWithFrame_([0,0,22,12]);',`initWithFrame_([0,0,56/scale,12]);
  network.setBaselineAdjustment_(1);
  network.setMinimumScaleFactor_(.45);`);
edit("label.setText_(String(pct)+(ring?'':'%')+(charging?'ϟ':''));", "label.setText_(String(pct)+'%');");
edit('network.setCenter_(ring?[17,showPercent?17.5:16]:[showPercent?46:31,10]);',
     'network.setCenter_([showPercent?networkX:width/2,textY]);');
new Script(js); // 只检查语法，不在本机执行原版脚本。
// jinsb 将所有 note 合并到页脚。让滑块标题单独说明对象、单位和方向。
const controls=new Map(pkg.prefs.filter(p=>p.key).map(p=>[p.key,p]));
function setting(key,title) {
  const control=controls.get(key);
  if (!control) throw Error('缺少原版设置 '+key);
  return {...control,title};
}
const prefs=[
  {key:'dualSIM',kind:'switch',title:'双卡信号分两排显示',default:true},
  {key:'dotDiameter',kind:'slider',title:'信号点直径（px）',default:5,min:4,max:7,step:1},
  {key:'dotGap',kind:'slider',title:'两排信号点间距（px）',default:5,min:2,max:6,step:1},
  {key:'dotShift',kind:'slider',title:'信号点偏移（px）  − 上移 / + 下移',default:0,min:-3,max:4,step:1},
  setting('size','胶囊整体大小（%）'),
  setting('offsetX','胶囊偏移（pt）  − 左移 / + 右移'),
  setting('fixedX','锁定胶囊横向位置'),
  setting('followIsland','跟随灵动岛移动'),
  setting('islandGap','胶囊与灵动岛的间距（pt）'),
  setting('showPercent','显示电量百分比'),
  setting('use4G','将 LTE 显示为 4G'),
  {kind:'note',title:'双卡顺序由系统决定。信号点设置仅对双排生效。'},
  {kind:'note',title:'锁定位置后，跟随灵动岛和灵动岛间距均不生效。'},
  {kind:'note',title:'如果胶囊无法继续右移，可先缩小胶囊。'},
  {kind:'note',title:'4G 选项只替换 LTE 字样。网络类型未知时显示「—」。'}
];
const patched={
  ...pkg,id:'local.duobar.capsule.dualsim',name:'DuoBar 双卡胶囊',version,
  author:'Lober26（原作） / 非官方修改版',
  description:'在状态栏胶囊中显示电量、双卡信号和 Wi-Fi 或蜂窝网络类型。闪电与电量数字分开显示，插拔电源时数字位置保持不变。启用前请关闭原版 DuoBar Ring 和 Capsule。',
  prefs,script:js
};
const contrast={
  id:'local.nethud.contrast',name:'NetHUD 网速对比度',version:'1.2.0',
  author:'x-dr',section:'Status Bar',
  description:'顶部网速自动跟随时钟、双卡胶囊或状态栏的字色。可隐藏重叠的单行网速。需要开启内置 NetHUD 的顶部单行布局，DuoBar 可选。',
  prefs:[
    {key:'style',kind:'choice',title:'网速配色',default:'自动',options:['自动','白字深底','黑字浅底','始终加底色']},
    {key:'opacity',kind:'slider',title:'底色不透明度（%）',min:60,max:100,step:2,default:72},
    {key:'dedupe',kind:'switch',title:'隐藏重叠的单行网速',default:true},
    {kind:'note',title:'自动模式优先跟随时钟，再尝试双卡胶囊和状态栏。无法确定字色时才加底色。'},
    {kind:'note',title:'壁纸较花时可选「始终加底色」。不透明度只在有底色时生效。'},
    {kind:'note',title:'检测到网速重叠时保留一行，优先显示仍在更新的网速。关闭开关可恢复原样。'},
    {kind:'note',title:'请在内置 NetHUD 中设置顶部单行布局、字号和距顶部的距离。'}
  ],
  script:readFileSync(new URL('./nethud-contrast.js',import.meta.url),'utf8')
};
new Script(contrast.script);
const out={name:'DuoBar 双卡 · 本地测试',description:'双卡胶囊与 NetHUD 网速对比度可分别安装。',packages:[patched,contrast]};
writeFileSync('duobar-dual.json',JSON.stringify(out,null,2)+'\n',{flag:'wx'});
console.log('已生成 duobar-dual.json');
