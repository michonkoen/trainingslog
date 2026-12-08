function buildModel(){
  const ratings={easy:'Heel makkelijk',fine:'Redelijk makkelijk',barely:'Net gehaald',missed:'Niet gehaald',recorded:'Gelukt'};
  const strategies={A:'Gewicht',B:'Herhalingen',C:'Sets',D:'Gecombineerd / double progression',E:'Vast gewicht',F:'Geen automatische progressie'};
  const units={kg:'Kilogram',body:'Lichaamsgewicht',time:'Tijd (seconden)',distance:'Afstand (meter) + tijd (seconden)'};
  const isNum=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  const int=(n,min=1,max=10000)=>Number.isInteger(n)&&n>=min&&n<=max;
  const str=s=>typeof s==='string';
  const id=s=>str(s)&&s.length>0&&s.length<=200;
  const text=s=>str(s)&&s.length<=1000;
  const fail=()=>{throw Error('Ongeldig trainingslogbestand.');};
  function validDate(s){return str(s)&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;}
  function range(s){if(!str(s)||!/^\d+(?:[–-]\d+)?$/.test(s))return null;const [a,b=a]=s.split(/[–-]/).map(Number);return int(a)&&int(b)&&b>=a?[a,b]:null;}
  function loggedRange(s){
    if(!str(s)||!/^\d+(?:[–-]\d+)?$/.test(s))return null;
    const [a,b=a]=s.split(/[–-]/).map(Number);
    return int(a,0)&&int(b,0)&&b>=a?[a,b]:null;
  }
  function config(e){
    const r=range(e.reps)||[1,1];
    return {...e,strategy:e.strategy??(e.unit==='kg'?'A':'F'),fixedVariable:e.fixedVariable??'reps',maxSets:e.maxSets??e.sets,maxReps:e.maxReps??r[1],step:e.step??2.5,rest:e.rest??0,notes:e.notes??'',tags:e.tags??[],duration:e.duration??60,distance:e.distance??1000};
  }
  function validExercise(e){
    const r=range(e?.reps);
    return id(e?.id)&&text(e.name)&&e.name.trim()!==''&&int(e.sets,1,100)&&r&&Object.hasOwn(units,e.unit)&&(e.start===null||isNum(e.start))&&Object.hasOwn(strategies,e.strategy)&&['sets','reps'].includes(e.fixedVariable)&&int(e.maxSets,e.sets,100)&&int(e.maxReps,r[1])&&isNum(e.step)&&int(e.rest,0,3600)&&text(e.notes)&&(e.duration==null||isNum(e.duration))&&(e.distance==null||isNum(e.distance))&&Array.isArray(e.tags)&&e.tags.every(text)&&(!e.alternativeFor||id(e.alternativeFor));
  }
  function validActual(s,unit){
    return s&&isNum(s.weight)&&int(s.reps,0)&&isNum(s.seconds)&&isNum(s.meters)&&(unit==='kg'||s.weight===0)&&(unit==='kg'||unit==='body'?s.seconds===0&&s.meters===0: s.reps===0&&(unit==='distance'||s.meters===0));
  }
  function validLog(v){
    if(v?.version!==2||!Array.isArray(v.days)||!Array.isArray(v.sessions)||!Array.isArray(v.custom)||!v.profile||!text(v.profile.name)||!text(v.profile.notes)||!int(v.profile.rest,0,3600))fail();
    const dayIds=new Set(),exerciseIds=new Set(),sessionKeys=new Set(),customIds=new Set();
    for(const d of v.days){
      if(!id(d?.id)||dayIds.has(d.id)||!text(d.name)||!text(d.title)||!Array.isArray(d.exercises)||(d.note!=null&&!text(d.note)))fail();
      dayIds.add(d.id);
      for(const e of d.exercises){if(!validExercise(e)||exerciseIds.has(e.id))fail();exerciseIds.add(e.id);}
      for(const e of d.exercises)if(e.alternativeFor&&!d.exercises.some(o=>o.id===e.alternativeFor&&!o.alternativeFor))fail();
    }
    for(const c of v.custom){if(!id(c?.id)||customIds.has(c.id)||!text(c.name)||!c.name.trim()||!Object.hasOwn(units,c.unit)||!text(c.category)||!text(c.subcategory)||!Array.isArray(c.tags)||!c.tags.every(text))fail();customIds.add(c.id);}
    for(const s of v.sessions){
      const key=s?.date+'/'+s?.dayId;
      if(!validDate(s?.date)||!id(s.dayId)||!text(s.dayTitle)||sessionKeys.has(key)||!Array.isArray(s.entries)||!s.entries.length)fail();
      sessionKeys.add(key);const seen=new Set();
      for(const e of s.entries){
        if(!id(e?.id)||seen.has(e.id)||!text(e.name)||!Object.hasOwn(units,e.unit)||!Object.hasOwn(ratings,e.rating)||!int(e.sets,1,100)||!loggedRange(e.reps)||!isNum(e.weight))fail();
        if(e.actual!=null&&(!Array.isArray(e.actual)||e.actual.length!==e.sets||!e.actual.every(a=>validActual(a,e.unit))))fail();
        if(e.target!=null&&(!int(e.target.sets,1,100)||!int(e.target.reps)||!isNum(e.target.weight)))fail();
        seen.add(e.id);
      }
    }
    return v;
  }
  function empty(){return {version:2,days:[],sessions:[],custom:[],profile:{name:'',notes:'',rest:90}};}
  function migrate(v){
    if(v?.version===2)return validLog(v);
    if(v?.version!==1||!Array.isArray(v.days)||!Array.isArray(v.sessions))fail();
    const days=v.days.map(d=>({...d,exercises:d.exercises.map(config)}));
    const sessions=v.sessions.map(s=>{
      const d=days.find(d=>d.id===s.dayId);if(!d)fail();
      return {...s,dayTitle:d.title,entries:s.entries.map(e=>{
        const exercise=d.exercises.find(x=>x.id===e.id);if(!exercise)fail();
        return {...e,name:exercise.name,unit:exercise.unit};
      })};
    });
    return validLog({...empty(),...v,version:2,days,sessions,custom:[],profile:empty().profile});
  }
  function latest(e,date,sessions){return [...sessions].filter(s=>s.date<date).sort((a,b)=>b.date.localeCompare(a.date)).map(s=>s.entries.find(x=>x.id===e.id&&x.unit===e.unit)).find(Boolean)||null;}
  function advice(exercise,date,sessions){
    const e=config(exercise),[low,high]=range(e.reps),fixed=e.start??0;
    const base={weight:e.unit==='kg'?fixed:0,sets:e.sets,reps:low};
    if(e.strategy==='F'||e.unit==='time'||e.unit==='distance')return base;
    const prior=latest(e,date,sessions);if(!prior)return base;
    const strategy=e.strategy==='E'?(e.fixedVariable==='sets'?'C':'B'):e.strategy;
    const variableWeight=e.unit==='kg'&&(strategy==='A'||strategy==='D');
    const t=prior.target;
    const observed=prior.actual?.length?Math.min(...prior.actual.map(a=>a.reps)):(loggedRange(prior.reps)?.[0]??0);
    const actualWeight=prior.actual?.length?Math.min(...prior.actual.map(a=>a.weight)):prior.weight;
    let weight=variableWeight?(t?.weight??actualWeight):base.weight;
    let sets=(strategy==='A'||strategy==='C'||strategy==='D')?Math.max(1,Math.min(e.maxSets,t?.sets??prior.sets)):base.sets;
    let reps=(strategy==='B'||strategy==='D')?Math.max(1,Math.min(e.maxReps,t?.reps??observed)):low;
    const completed=prior.sets>= (t?.sets??e.sets)&&observed>=(t?.reps??low)&& (e.unit!=='kg'||actualWeight>=(t?.weight??weight));
    // A lower corrected/performed weight must not trigger an increase based on the old plan.
    if(prior.rating==='missed'||!completed||prior.rating==='recorded'){
      if(variableWeight)weight=Math.min(weight,actualWeight);
      return {weight,sets,reps};
    }
    if(variableWeight)weight=actualWeight;
    const easy=prior.rating==='easy',fine=prior.rating==='fine',barely=prior.rating==='barely';
    const moreSets=()=>{sets=Math.min(e.maxSets,sets+1);};
    const moreReps=(n)=>{reps=Math.min(e.maxReps,reps+n);};
    const moreWeight=n=>{if(variableWeight&&e.step>0){weight=Math.round((weight+e.step*n)*100)/100;sets=e.sets;reps=low;}};
    if(strategy==='A'){if(fine||easy)moreWeight(easy?2:1);else if(barely)moreSets();}
    else if(strategy==='B'){if(barely||fine||easy)moreReps(easy?2:1);}
    else if(strategy==='C'){if(barely||fine||easy)moreSets();}
    else if(strategy==='D'){
      if(barely)moreSets();
      else if(fine||easy){
        const ceiling=Math.min(e.maxReps,high===low?e.maxReps:high);
        if(reps<ceiling)reps=Math.min(ceiling,reps+(easy?2:1));
        else if(variableWeight)moreWeight(1);
        else moreSets();
      }
    }
    return {weight,sets,reps};
  }
  function summarize(actual,unit){
    if(!Array.isArray(actual)||!actual.length||actual.length>100||!actual.every(a=>validActual(a,unit)))fail();
    const reps=actual.map(a=>a.reps);
    return {sets:actual.length,weight:Math.max(...actual.map(a=>a.weight)),reps:unit==='kg'||unit==='body'?String(Math.min(...reps))+(Math.min(...reps)===Math.max(...reps)?'':'-'+Math.max(...reps)):'0'};
  }
  return {ratings,strategies,units,range,config,validExercise,validActual,validLog,empty,migrate,latest,advice,summarize,validDate};
}
const TrainingModel = buildModel();
if(typeof module!=='undefined') module.exports=TrainingModel;
