import fs from 'fs';
const src = fs.readFileSync('/home/claude/haru/haru.js','utf8').replace(/await main\(\);\s*$/,'');
const fm={documentsDirectory:()=>'/x',joinPath:(a,b)=>a+'/'+b,fileExists:()=>true,createDirectory(){},listContents:()=>[]};
globalThis.FileManager={iCloud:()=>fm,local:()=>fm}; globalThis.config={}; globalThis.Device={isPad:()=>false}; globalThis.args={};
const api = new Function('setTimeout', src+'\nreturn {buildNotifications, C};')(undefined);
const C=api.C; const t=new Date();
const data=C.normalize({routines:[{id:'run',type:'exercise',subject:'러닝',days:[0,1,2,3,4,5,6],start:'23:58',dur:30,alertMin:0},{id:'tt',type:'exercise',subject:'탁구',days:[0,1,2,3,4,5,6],start:'',dur:60}],settings:{exWeeklyGoal:2}});
const ns=api.buildNotifications(data,{notify:true,wrapup:false}).filter(n=>n.id.startsWith('ex'));
console.log('exercise notifs:', ns.length, ns[0] && ns[0].title, ns[0] && ns[0].url, '| 탁구(언제든) 알림 없음:', !ns.some(n=>n.title.includes('탁구')));
// 주간 목표 연속: 지난 2주 각각 2회 기록
for (const w of [1,2]) { const ws=C.addDays(C.weekStart(t),-7*w); for (const i of [0,2]) { const k=C.ymd(C.addDays(ws,i)); (data.exLog[k]=data.exLog[k]||[]).push({id:k,name:'러닝',min:30}); } }
console.log('weekly streak (2주 달성, 이번 주 미달):', C.exWeekStreak(data,t));
