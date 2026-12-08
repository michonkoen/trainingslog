'use strict';
// Pure calculations: no browser storage, mutation, network or save events.
const TrainingStats=(()=>{
  const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
  const max=xs=>xs.length?Math.max(...xs):null;
  const percentage=(first,last)=>first>0&&Number.isFinite(last)?100*(last/first-1):null;
  function observation(e){
    const sets=e.actual?.length?e.actual:null;
    const reps=Number(String(e.reps).split(/[–-]/)[0]);
    if(e.unit==='kg'){
      const performed=sets?sets.filter(s=>s.reps>0&&finite(s.weight)):reps>0&&finite(e.weight)?[{weight:e.weight,reps}]:[];
      const estimates=performed.filter(s=>s.reps<=10).map(s=>s.weight*(s.reps===1?1:1+s.reps/30)).filter(Number.isFinite);
      return {value:max(performed.map(s=>s.weight)),estimate:max(estimates),distance:0};
    }
    if(e.unit==='body')return {value:sets?max(sets.map(s=>s.reps)):Number.isFinite(reps)?reps:null,estimate:null,distance:0};
    if(e.unit==='time')return {value:sets?sum(sets,s=>s.seconds):null,estimate:null,distance:0};
    if(e.unit==='distance')return {value:sets?sum(sets,s=>s.meters)/1000:null,estimate:null,distance:sets?sum(sets,s=>s.meters)/1000:0};
    return {value:null,estimate:null,distance:0};
  }
  function summarize(log,today,period='all'){
    const end=new Date(today+'T12:00:00Z');
    const start=new Date(end);
    if(period!=='all')start.setUTCDate(start.getUTCDate()-Number(period)+1);
    const cutoff=period==='all'?'':start.toISOString().slice(0,10);
    const groups=new Map(),dates=new Set();
    let sessions=0,distance=0;
    for(const s of log.sessions){
      if(s.date>today||s.date<cutoff)continue;
      sessions++;dates.add(s.date);
      for(const e of s.entries){
        const o=observation(e);distance+=o.distance;
        if(!finite(o.value)||!Number.isFinite(o.value))continue;
        // Never merge different scheduled lifts or a changed unit.
        const key=JSON.stringify([s.dayId,e.id,e.unit]);
        if(!groups.has(key))groups.set(key,{key,unit:e.unit,name:e.name,day:s.dayTitle,points:[]});
        groups.get(key).points.push({date:s.date,name:e.name,day:s.dayTitle,value:o.value,estimate:o.estimate,legacy:!e.actual});
      }
    }
    const items=[...groups.values()].map(g=>{
      const points=g.points.sort((a,b)=>a.date.localeCompare(b.date));
      const first=points[0],last=points.at(-1),peak=points.reduce((best,p)=>p.value>best.value?p:best,first);
      const bestEstimate=max(points.map(p=>p.estimate).filter(Number.isFinite));
      return {...g,name:last.name,day:last.day,first,last,peak,bestEstimate,change:points.length>1?percentage(first.value,last.value):null};
    }).sort((a,b)=>a.name.localeCompare(b.name,'nl')||a.day.localeCompare(b.day,'nl'));
    return {items,sessions,days:dates.size,distance,cutoff};
  }
  return {summarize,observation,percentage};
})();
if(typeof module!=='undefined')module.exports=TrainingStats;
