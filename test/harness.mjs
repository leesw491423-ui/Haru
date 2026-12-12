import fs from 'fs';
const src = fs.readFileSync('/home/claude/haru/haru.js','utf8').replace(/await main\(\);\s*$/,'');
const mode = process.argv[2] || 'app';
const fam = process.argv[3] || 'medium';
const store = {};
const today = new Date(); const pad=n=>String(n).padStart(2,'0');
const ymd = d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
// v1 데이터 + 루틴 섞어서 시작
store['/icloud/Haru/data.json'] = JSON.stringify({schema:1, events:[
 {id:'e1',title:'출근',date:ymd(today),start:'08:30',end:'09:00',repeat:{type:'weekly',days:[1,2,3,4,5]},alertMin:10},
 {id:'e2',title:'헬스장',date:ymd(today),start:'20:30',end:'21:30',repeat:{type:'none',days:[]},alertMin:10},
 {id:'e3',title:'토익 시험',date:ymd(new Date(today.getTime()+13*864e5)),start:'09:00',end:'12:00',repeat:{type:'none',days:[]},alertMin:-1, },
], routines:[{id:'r1',subject:'영어',days:[0,1,2,3,4,5,6],start:'23:50',dur:30,alertMin:5}], done:{}, meta:{updatedAt:null,updatedBy:null,ping:null}});
if (mode==='missing') { store['/icloud/Haru/backups/2026-12-12.json'] = store['/icloud/Haru/data.json']; delete store['/icloud/Haru/data.json']; }
if (mode==='corrupt') { store['/icloud/Haru/backups/2026-12-12.json'] = store['/icloud/Haru/data.json']; store['/icloud/Haru/data.json'] = '{broken'; }
if (mode==='emptysave') { store['/icloud/Haru/data.json'] = JSON.stringify({schema:2,events:[{id:'x',title:'지키기',date:'2026-12-13',start:'10:00',repeat:{type:'none'}}],routines:[],todos:[]}); }
const fm = {
  documentsDirectory: () => '/icloud', joinPath: (a,b)=>a+'/'+b,
  fileExists: p => p in store || ['/icloud/Haru','/icloud/Haru/backups','/local/Haru'].includes(p),
  createDirectory(){}, readString: p => store[p], writeString: (p,s)=>{store[p]=s},
  isFileDownloaded: ()=>true, downloadFileFromiCloud: async()=>{}, copy(a,b){store[b]=store[a]},
  listContents: dir => Object.keys(store).filter(k=>k.startsWith(dir+'/')).map(k=>k.slice(dir.length+1)).filter(k=>!k.includes('/')),
  remove: p => delete store[p],
};
const fmLocal = {...fm, documentsDirectory: ()=>'/local'};
globalThis.FileManager = { iCloud: ()=>fm, local: ()=>fmLocal };
globalThis.Device = { isPad: ()=>true };
const realSetTimeout = setTimeout;
globalThis.Timer = { schedule(ms, rep, fn){ const t = realSetTimeout(fn, ms); return { invalidate(){ clearTimeout(t) } }; } };
const kc = process.env.NODJ ? {} : {'daljam.personal.v1.plan': JSON.stringify({day:'2026-12-12',wake:'07:30',target:450,buffer:15})};
globalThis.Keychain = { contains: k => k in kc, get: k => kc[k] };
globalThis.config = { runsInWidget: mode==='widget', widgetFamily: fam, runsInApp: mode!=='bg' };
const r1 = 'r1';
const q = mode==='act-done' ? {act:'done', id:'r1', key: ymd(today)} : mode==='act-snooze' ? {act:'snooze', t:'영어 시작할 시간이에요', b:'07:00 · 30분', id:'r1', key: ymd(today)} : {};
globalThis.args = { queryParameters: q };
const scheduled = [];
globalThis.Notification = class { addAction(t,u){ (this.acts=this.acts||[]).push(t+' -> '+decodeURIComponent(u)) } schedule(){ scheduled.push({id:this.identifier,title:this.title,body:this.body,at:this._at,acts:this.acts}); return Promise.resolve(); } setTriggerDate(d){this._at=d}
  static async allPending(){ return scheduled.map(s=>({identifier:s.id})) } static async removePending(ids){ for(const id of ids){ const i=scheduled.findIndex(s=>s.id===id); if(i>=0) scheduled.splice(i,1);} } };
globalThis.URLScheme = { forRunningScript: ()=> 'scriptable:///run/%ED%95%98%EB%A3%A8' };
globalThis.Alert = class { addAction(){} addCancelAction(){} addTextField(){} async present(){ return 0 } };
globalThis.Request = class { constructor(u){this.url=u} async loadString(){ throw new Error('offline') } };
globalThis.Safari = { open(){} }; globalThis.Script = { complete(){}, name: ()=>'하루', setWidget(w){ globalThis.__widget = w }, setShortcutOutput(o){ console.log('SHORTCUT OUTPUT:', o) } };
globalThis.module = { filename: '/icloud/하루.js' };
let html = null;
let wvInst=null; const evals=[];
globalThis.WebView = class { constructor(){wvInst=this} async loadHTML(h){ html = h; fs.writeFileSync('/tmp/haru-test/app.html', h); } present(){ return new Promise(r=>{ globalThis.__closeWV = r }) }
  async evaluateJavaScript(code){ await new Promise(r=>realSetTimeout(r,5)); evals.push(code.slice(0,80)); if (code.includes('window.HARU.data')) return JSON.stringify(globalThis.__local); return 0 } };
// widget stubs
class Stack { constructor(){this.items=[]} addText(t){const o={text:t,centerAlignText(){},};this.items.push(o);return o} addStack(){const s=new Stack();this.items.push(s);return s} addSpacer(){} layoutVertically(){} centerAlignContent(){} setPadding(){} }
globalThis.ListWidget = class extends Stack {};
globalThis.Color = class { constructor(h){this.h=h} static dynamic(a){return a} static white(){return new Color('#fff')} };
// Scriptable에 실제로 있는 Font 함수만
const fontNames = ['largeTitle','title1','title2','title3','headline','subheadline','body','callout','footnote','caption1','caption2','systemFont','ultraLightSystemFont','thinSystemFont','lightSystemFont','regularSystemFont','mediumSystemFont','semiboldSystemFont','boldSystemFont','heavySystemFont','blackSystemFont','italicSystemFont','ultraLightMonospacedSystemFont','thinMonospacedSystemFont','lightMonospacedSystemFont','regularMonospacedSystemFont','mediumMonospacedSystemFont','semiboldMonospacedSystemFont','boldMonospacedSystemFont','heavyMonospacedSystemFont','blackMonospacedSystemFont','ultraLightRoundedSystemFont','thinRoundedSystemFont','lightRoundedSystemFont','regularRoundedSystemFont','mediumRoundedSystemFont','semiboldRoundedSystemFont','boldRoundedSystemFont','heavyRoundedSystemFont','blackRoundedSystemFont'];
globalThis.Font = Object.fromEntries(fontNames.map(n=>[n,()=>({})]));
globalThis.Size = class { constructor(w,h){} };
const run = new Function('setTimeout','setInterval','clearTimeout', src + '\nreturn { main, buildNotifications, haruCore, loadData };');
const api = run(undefined, undefined, undefined);
api.main();
setTimeout(async ()=>{
  if (mode==='merge') {
    // 화면(이 기기)에서 일정 추가, 그 사이 다른 기기가 파일에 일정 추가
    const cur = JSON.parse(store['/icloud/Haru/data.json']);
    const local = JSON.parse(JSON.stringify(cur)); local.events.push({...local.events[0], id:'ipad', title:'아이패드 추가'});
    local.events = local.events.filter(e=>e.id!=='e2');
    globalThis.__local = local;
    const remote = JSON.parse(JSON.stringify(cur)); remote.events.push({...remote.events[0], id:'iphone', title:'아이폰 추가'});
    store['/icloud/Haru/data.json'] = JSON.stringify(remote);
    wvInst.shouldAllowRequest({url:'haru://save'});
    await new Promise(r=>setTimeout(r,200));
    const fin = JSON.parse(store['/icloud/Haru/data.json']);
    console.log('MERGED events:', fin.events.map(e=>e.title).join(', '));
    console.log('pushed to page:', evals.some(c=>c.includes('receive')));
    const tr = JSON.parse(store['/icloud/Haru/trash.json']||'[]');
    console.log('TRASH:', tr.map(t=>t.item.title+' | '+t.by+' | '+t.reason).join('; '));
    wvInst.shouldAllowRequest({url:'haru://untrash:'+encodeURIComponent(tr[0].at+'|'+tr[0].item.id)});
    await new Promise(r=>setTimeout(r,200));
    console.log('after untrash events:', JSON.parse(store['/icloud/Haru/data.json']).events.map(e=>e.title).join(', '), '| trash left:', JSON.parse(store['/icloud/Haru/trash.json']).length);
    return;
  }
  if (mode==='missing' || mode==='corrupt') {
    console.log(mode, 'html has 출근:', (html||'').includes('출근'), '| data.json:', store['/icloud/Haru/data.json'] ? store['/icloud/Haru/data.json'].slice(0,40) : 'none');
    return;
  }
  if (mode==='emptysave') {
    globalThis.__local = {schema:2,events:[],routines:[],todos:[],done:{},study:{},settings:{},meta:{}};
    // 빈 데이터로 저장 시도 (base는 내용 있음 → remote 비었다고 처리 안 함, 사용자 삭제로 보이지만 hasContent 가드)
    wvInst.shouldAllowRequest({url:'haru://save'});
    await new Promise(r=>setTimeout(r,200));
    console.log('emptysave file still has 지키기:', store['/icloud/Haru/data.json'].includes('지키기'), '| blocked files:', Object.keys(store).filter(k=>k.includes('blocked')).length, '| snapshots:', fm.listContents('/icloud/Haru/backups'));
    return;
  }
  if (mode==='saveclose') {
    const cur = JSON.parse(store['/icloud/Haru/data.json']);
    const local = JSON.parse(JSON.stringify(cur)); local.events.push({...local.events[0], id:'n1', title:'12/31 일정'}); local.events.push({...local.events[0], id:'n2', title:'1/1 일정'});
    globalThis.__local = local;
    wvInst.shouldAllowRequest({url:'haru://save'});
    await new Promise(r=>setTimeout(r,30)); // 닫히는 데 걸리는 아주 짧은 시간
    globalThis.__local = null; // 화면이 닫혀서 이후엔 응답 없음
    globalThis.__closeWV();
    await new Promise(r=>setTimeout(r,300));
    console.log('saveclose events:', JSON.parse(store['/icloud/Haru/data.json']).events.map(e=>e.title).join(', '));
    return;
  }
  if (mode==='bg') { console.log('bg scheduled', scheduled.length); return; }
  if (mode.startsWith('act')) {
    const d = JSON.parse(store['/icloud/Haru/data.json']);
    console.log(mode, 'done:', JSON.stringify(d.done), 'study:', JSON.stringify(d.study));
    console.log('snoozes:', scheduled.filter(x=>x.id.startsWith('snooze')).map(x=>x.title+' | '+x.body+' | in '+Math.round((x.at-Date.now())/60000)+'min').join(';'));
    console.log('toast in html:', /"toast":"([^"]+)"/.exec(html||'')?.[1]);
    return;
  }
  const flat = (s, out=[]) => { for (const i of s.items||[]) { if (i.text!=null) out.push(i.text); else flat(i,out);} return out; };
  if (mode==='widget') { console.log(fam, JSON.stringify(flat(globalThis.__widget))); return; }
  const data = JSON.parse(store['/icloud/Haru/data.json']);
  console.log('schema', data.schema, 'events', data.events.length, 'alerts e1', JSON.stringify(data.events[0].alerts), 'e3', JSON.stringify(data.events[2].alerts));
  console.log('backups', fm.listContents('/icloud/Haru/backups'));
  console.log('scheduled', scheduled.length); for (const x of scheduled.slice(0,3)) console.log('  ', x.id, '|', x.title, '|', x.body, '| acts:', JSON.stringify(x.acts));
  console.log('html bytes', html && html.length);
}, 300);
