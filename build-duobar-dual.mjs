// Node.js 20+ 运行 node build-duobar-dual.mjs stable-en.json
// 输入为 Lober26 Community 的原始 stable-en.json。仅修改 Capsule 1.1.0。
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
edit("build = 'Capsule 1.1.0'", "build = 'Capsule Dual 1.1.0.2'");
edit('function settings() {',`let dualSIM=true;
function settings() {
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
// 2. 只改变底边开口中的圆点，不改变面板尺寸或横向定位。
edit('function masks(percent,wifi,cell,showPercent=true)', 'function masks(percent,wifi,cell,showPercent=true,cell2=-1)');
edit(`        const cy=ring ? (k===0 || k===3 ? 30 : 31.8) : 19.8;
        fg=Math.max(fg,dot(dx-offset,y-cy,ring?1.52:1.34)*(k<cell?1:.32));`,
`        if (cell2>=0) {
          fg=Math.max(fg,
            dot(dx-offset,y-17.9,1.02)*(k<cell ? 1 : .32),
            dot(dx-offset,y-20.8,1.02)*(k<cell2 ? 1 : .32));
        } else {
          fg=Math.max(fg,dot(dx-offset,y-19.8,1.34)*(k<cell ? 1 : .32));
        }`);
// 3. 第二路强度变化时重绘，沿用原版的刷新频率。
edit('[wifi>=0,cell>=0]', '[wifi>=0,cell>=0,cell2>=0]');
edit('[pct,displayWifi,cell,charging,showPercent,radio]', '[pct,displayWifi,cell,cell2,charging,showPercent,radio]');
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
edit("item.signals.find(s=>s.kind!=='type')", "item.signals.find(s=>s.kind==='wifi' || s.kind==='cell')");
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
new Script(js); // 只检查语法，不在本机执行原版脚本。
const names={size:'大小（%）',fixedX:'锁定水平位置',offsetX:'向左（−）／向右（+），pt',followIsland:'跟随灵动岛',islandGap:'灵动岛间距（pt）',showPercent:'显示电量百分比',use4G:'将 LTE 显示为 4G'};
const notes=['偏移量在所有模式生效。锁定后以屏幕右侧定位，灵动岛展开时可能遮挡胶囊。','如无法获取灵动岛边界，将以信号图标左侧为参考。实际间距受可用空间限制。','只将已识别的 LTE 改为 4G。无法确认网络类型时显示「—」。','实际大小受状态栏可用空间限制。'];
const prefs=[
 {key:'dualSIM',kind:'switch',title:'显示双卡信号',default:true},
 {kind:'note',title:'按系统返回的顺序显示两排信号点，不固定对应物理卡槽。只读到一路时显示单排。'},
 ...pkg.prefs.map(p=>({...p,title:names[p.key]||notes.shift()||p.title}))
];
const patched={...pkg,id:'local.duobar.capsule.dualsim',name:'DuoBar Capsule 双卡测试版',version:'1.1.0.2',author:'Lober26（原作） / 非官方修改版',description:'基于 Capsule 1.1.0。启用前请关闭原版 Ring 和 Capsule。支持双排信号。改进 5G 识别，取消默认 LTE，网络标签待实机验证。',prefs,script:js};
const out={name:'DuoBar 双卡 · 本地测试',description:'非官方个人测试版，原作 Lober26。',packages:[patched]};
writeFileSync('duobar-dual.json',JSON.stringify(out,null,2)+'\n',{flag:'wx'});
console.log('已生成 duobar-dual.json');
