'use strict';
const M=require('../model.js');
function runTests(M){
  let count=0;const assert=(cond,msg)=>{if(!cond)throw Error(msg);count++;};
  const eq=(a,b,msg)=>assert(JSON.stringify(a)===JSON.stringify(b),msg+' '+JSON.stringify(a)+' != '+JSON.stringify(b));
  const e=M.config({id:'bench',name:'Bench',sets:3,reps:'8-12',unit:'kg',start:60,maxSets:4,maxReps:12,step:2.5});
  const old={version:1,days:[{id:'d',name:'Ma',title:'Push',exercises:[{id:'bench',name:'Bench',sets:3,reps:'10',unit:'kg',start:60}]}],sessions:[{date:'2026-01-01',dayId:'d',entries:[{id:'bench',weight:60,sets:3,reps:'10',rating:'fine'}]}]};
  const v=M.migrate(old);eq(v.sessions[0].entries[0].name,'Bench','migration name');eq(v.sessions[0].entries[0].weight,60,'migration weight');eq(old.version,1,'legacy untouched');assert(!('actual' in v.sessions[0].entries[0]),'do not invent actual sets');
  eq(M.migrate(v),v,'idempotent');v.days=[];eq(M.validLog(v).sessions[0].dayTitle,'Push','historical snapshot survives deletion');
  const actual=(reps=8,weight=60,sets=3)=>Array.from({length:sets},()=>({reps,weight,seconds:0,meters:0}));
  const s=(rating='fine',reps=8,weight=60,sets=3,target={weight:60,sets:3,reps:8})=>[{date:'2026-01-01',entries:[{id:e.id,unit:e.unit,rating,weight,reps:String(reps),sets,actual:actual(reps,weight,sets),target}]}];
  const a=(strategy,h=s(),extra={})=>M.advice({...e,strategy,...extra},'2026-01-02',h);
  eq(a('A'),{weight:62.5,sets:3,reps:8},'A fine');eq(a('A',s('easy')).weight,65,'A easy');eq(a('A',s('barely')).sets,4,'A barely');eq(a('A',s('missed')).weight,60,'A missed');
  eq(a('A',s('easy',7)).weight,60,'failed reps gate');eq(a('A',s('easy',8,55)).weight,55,'failed weight gate');eq(a('A',s('easy',8,60,2)).weight,60,'failed set gate');
  eq(a('B').reps,9,'B fine');eq(a('B',s('easy')).weight,60,'B fixed weight');eq(a('C').sets,4,'C fine');eq(a('C',s('easy',8,60,4,{weight:60,sets:4,reps:8})).sets,4,'C cap');
  eq(a('D').reps,9,'D build reps');eq(a('D',s('fine',12,60,3,{weight:60,sets:3,reps:12})),{weight:62.5,sets:3,reps:8},'D double progression');
  eq(a('E',s('easy'),{fixedVariable:'sets'}),{weight:60,sets:4,reps:8},'E sets');eq(a('E',s('easy'),{fixedVariable:'reps'}),{weight:60,sets:3,reps:10},'E reps');
  eq(a('F',s('easy',12,70,4)),{weight:60,sets:3,reps:8},'F manual');eq(a('A',[]),{weight:60,sets:3,reps:8},'history deleted');eq(a('A',s('recorded')).weight,60,'legacy recorded');eq(M.latest(e,'2026-01-01',s()),null,'no future history');
  eq(M.summarize(actual(8,60,3),'kg'),{sets:3,weight:60,reps:'8'},'summary');eq(M.summarize([{weight:0,reps:0,seconds:60,meters:200}],'distance').reps,'0','cardio summary');
  const invalid=M.empty();invalid.days=[{id:'d',title:'x',name:'x',exercises:[{...e,maxSets:2}]}];let rejected=false;try{M.validLog(invalid)}catch{rejected=true;}assert(rejected,'invalid limits rejected');
  eq(a('A',s('fine',8,70)).weight,72.5,'actual weight baseline');
  eq(a('E',s('easy',12,70),{fixedVariable:'reps'}).weight,60,'fixed strategy never raises weight');
  const cardio=M.empty();cardio.sessions=[{date:'2026-01-01',dayId:'gone',dayTitle:'Cardio',entries:[{id:'run',name:'Run',unit:'distance',rating:'fine',weight:0,sets:1,reps:'0',actual:[{weight:0,reps:0,seconds:60,meters:200}]}]}];
  eq(M.validLog(cardio),cardio,'cardio valid after plan deletion');
  const malformed=JSON.parse(JSON.stringify(cardio));malformed.sessions[0].entries[0].reps=0;let bad=false;try{M.validLog(malformed)}catch{bad=true;}assert(bad,'malformed numeric reps rejected');
  return count+' assertions passed';
}
console.log(runTests(M));
