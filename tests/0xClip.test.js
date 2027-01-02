const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const meta = require('../tweaks/0xClip/package.json');
const js = fs.readFileSync('tweaks/0xClip/tweak.js','utf8');
const pkg = require('../source.json').packages.find(p => p.id === meta.id);
assert.equal(pkg.script, js);
assert.deepEqual(pkg.prefs, meta.prefs);
assert.equal(pkg.version, '1.2');
const prefs = Object.fromEntries(meta.prefs.filter(p=>p.key).map(p=>[p.key,p.default]));
for (const p of meta.prefs) if (p.options) assert.ok(p.options.includes(p.default));
assert.doesNotMatch(js,/moiApp|_sendResponseAndCleanUp|SBUserNotificationAlert/);
function part(start,end) {
  const a=js.indexOf(start), b=js.indexOf(end,a);
  assert.ok(a>=0 && b>a, start);
  return js.slice(a,b);
}
let keyboard, edge, reads = 0;
const ctx = vm.createContext({
  pref:k=>prefs[k], thu:(_,fn)=>fn(), cls:()=>({preferredLanguages:()=>['zh-Hans-CN']}),
  datVuot:v=>keyboard=v, datMep:v=>edge=v, bang:()=>{reads++; return {changeCount:()=>1,pasteboardTypes:()=>['org.nspasteboard.ConcealedType']};},
  log:()=>{}, onPost:()=>{}
});
const run = s=>vm.runInContext(s,ctx,{timeout:500});
run(part('const CHU =','const KHO =') + part('function xepCachMo','onPost("com.34306') +
    part('let dem =','function doc(') + part('function xem()', 'function docAnh('));
for (const [choice,expected] of [['跟随系统','zh'],['英语','en'],['越南语','vi'],['简体中文','zh']]) {
  prefs.tieng=choice;
  assert.equal(run('chonTieng(); tieng'),expected);
}
assert.equal(run('N.hoi(2)'),'删除 2 条？');
assert.equal(run('Object.keys(CHU.en).every(k=>typeof CHU.zh[k]===typeof CHU.en[k])'),true);
for(const [mode,value] of [['键盘',0],['屏幕右边缘',1],['屏幕左边缘',-1],['右边缘/右边缘',1]]) {
  prefs.mo=mode;
  run('xepCachMo(true)');
  assert.equal(edge,value);
  assert.equal(keyboard,value===0);
}
run('xepCachMo(false); bat=false; xem()');
assert.equal(edge,0);
assert.equal(keyboard,false);
assert.equal(reads,0);
assert.equal(run('bat=true; xem()'),true);
assert.equal(reads,1);
console.log('0xClip settings, language, gestures, disabled state and concealed types passed');
