'use strict';
const assert=require('node:assert/strict'),S=require('../stats.js');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++;};
const ent=(id,unit,weight,reps,actual)=>({id,name:id,unit,weight,reps,actual});
const sess=(date,dayId,entries)=>({date,dayId,dayTitle:dayId,entries});
const log={sessions:[
sess('2026-10-01','heavy',[ent('squat','kg',100,'5')]),
sess('2026-12-01','heavy',[ent('squat','kg',110,'5'),ent('pull','body',0,'4'),ent('run','distance',0,'0',[{meters:2000,seconds:700}])]),
sess('2026-12-07','heavy',[ent('squat','kg',120,'0',[{weight:120,reps:0},{weight:112.5,reps:5}]),ent('pull','body',0,'6'),ent('run','distance',0,'0',[{meters:3000,seconds:900}])]),
sess('2026-12-07','light',[ent('squat','kg',85,'5'),ent('old-run','distance',0,'0')]),
sess('2026-12-09','heavy',[ent('squat','kg',999,'5')])
]};
const before=JSON.stringify(log),all=S.summarize(log,'2026-12-08'),heavy=all.items.find(x=>x.name==='squat'&&x.day==='heavy');
eq(all.sessions,4);eq(all.days,3);eq(all.distance,5);eq(heavy.first.value,100);eq(heavy.last.value,112.5);eq(Math.round(heavy.change*10)/10,12.5);eq(heavy.peak.value,112.5);eq(heavy.last.estimate,131.25);eq(all.items.filter(x=>x.name==='squat').length,2);eq(all.items.find(x=>x.name==='pull').change,50);eq(all.items.some(x=>x.name==='old-run'),false);
const recent=S.summarize(log,'2026-12-08','30');eq(recent.sessions,3);eq(recent.items.find(x=>x.name==='squat'&&x.day==='heavy').first.value,110);
eq(S.percentage(0,4),null);eq(S.percentage(10,8),-19.999999999999996);eq(S.observation(ent('a','kg',50,'1')).estimate,50);eq(S.observation(ent('a','kg',50,'12')).estimate,null);eq(S.observation(ent('a','kg',50,'0')).value,null);eq(S.observation(ent('a','time',0,'0',[{seconds:30},{seconds:40}])).value,70);eq(S.summarize({sessions:[]},'2026-12-08').items,[]);eq(JSON.stringify(log),before);eq(all.items.find(x=>x.day==='light').change,null);
console.log(n+' dashboard model assertions passed');
