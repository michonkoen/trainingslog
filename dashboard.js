'use strict';
let overviewPeriod='all',overviewExercise='',overviewWeight='';
function resetOverview(){overviewPeriod='all';overviewExercise='';overviewWeight='';}
function drawOverview(){
  const screen=$('screen'),today=isoDate(new Date());
  const stats=TrainingStats.summarize(data,today,overviewPeriod);
  const fmt=v=>number.format(v),units={kg:'kg',body:'herh.',time:'sec',distance:'km'};
  const showValue=(v,u)=>fmt(v)+' '+units[u];
  const pct=v=>v==null?'—':(v>0?'+':'')+fmt(v)+'%';
  screen.append(el('h2','Overzicht'),el('p',data.profile.name?'Welkom, '+data.profile.name+'.':'Jouw persoonlijke trainingsvoortgang.',{class:'muted'}));
  const next=el('section',null,{class:'card stack section'});
  const weekday=(new Date(today+'T12:00:00').getDay()+6)%7;
  const day=data.days[weekday]||data.days[0];
  next.append(el('h3','Vandaag'));
  if(day){
    next.append(el('strong',day.title),el('small','Suggestie uit je huidige schema; je kunt zelf een trainingsdag kiezen.'));
    const saved=data.sessions.some(s=>s.dayId===day.id&&s.date===today);
    if(saved)next.append(el('p','Deze training is vandaag al opgeslagen.'));
    else for(const e of day.exercises.filter(x=>!x.alternativeFor)){
      const a=M.advice(e,today,data.sessions);
      const detail=e.unit==='kg'?a.sets+' × '+a.reps+' · '+formatKg(a.weight):e.unit==='body'?a.sets+' × '+a.reps+' herh.':e.unit==='time'?a.sets+' × '+fmt(e.duration)+' sec':a.sets+' × '+fmt(e.distance)+' m · '+fmt(e.duration)+' sec';
      next.append(el('small',e.name+' — '+detail));
    }
    next.append(button(saved?'Bekijk training':'Naar training',()=>{tab='training';date=today;dayId=day.id;render();},'primary'));
  }else next.append(el('p','Maak je eerste trainingsdag aan.'),button('Naar schema’s',()=>{tab='schema';render();},'primary'));
  screen.append(next);
  const periods={'all':'Alle tijd','30':'30 dagen','90':'90 dagen','365':'1 jaar'};
  const period=selectField(periods,overviewPeriod);
  period.onchange=()=>{overviewPeriod=period.value;overviewExercise='';render();};
  screen.append(el('div',null,{class:'section'}));
  screen.append(label('Periode',period));
  const totals=el('div',null,{class:'overview-grid section'});
  for(const [name,value] of [['Trainingen',stats.sessions],['Trainingsdagen',stats.days],['Geregistreerde afstand',fmt(stats.distance)+' km']]){
    const c=el('div',null,{class:'card stack'});c.append(el('small',name),el('strong',String(value),{class:'overview-number'}));totals.append(c);
  }
  screen.append(totals,el('h2','Jouw vooruitgang',{class:'section'}),el('p','Eerste versus laatste geregistreerde prestatie in de gekozen periode. Gewicht: zwaarste voltooide set; lichaamsgewicht: meeste herhalingen; tijd en afstand: totale sessiewaarde. Meer is niet altijd beter; vergelijk soortgelijke trainingen.',{class:'muted'}));
  if(!stats.items.length){screen.append(el('p','Na je eerste training verschijnt hier je voortgang.',{class:'card section'}));return;}
  const grid=el('div',null,{class:'overview-grid section'});
  for(const g of stats.items){
    const c=el('article',null,{class:'card stack overview-card'});
    c.append(el('h3',g.name),el('small',g.day),el('strong',pct(g.change),{class:'overview-number '+(g.change>0?'overview-positive':g.change<0?'overview-negative':'')}),
      el('small',g.points.length<2?'Nog één vergelijkbare registratie nodig.':g.change==null?'Geen percentage bij nul als startwaarde.':showValue(g.first.value,g.unit)+' → '+showValue(g.last.value,g.unit)),
      el('p','Record in periode: '+showValue(g.peak.value,g.unit)),el('small',g.points.length+' registraties'));
    if(g.bestEstimate!=null)c.append(el('small','Beste geschatte 1RM: '+formatKg(g.bestEstimate)));
    c.append(button('Bekijk grafiek',()=>{overviewExercise=g.key;render();document.getElementById('overview-chart')?.scrollIntoView?.({block:'start'});}));
    grid.append(c);
  }
  screen.append(grid);
  const chart=el('section',null,{id:'overview-chart',class:'card stack section'});
  const options=Object.fromEntries(stats.items.map(g=>[g.key,g.name+' · '+g.day]));
  if(!Object.hasOwn(options,overviewExercise))overviewExercise=stats.items[0].key;
  const exercise=selectField(options,overviewExercise);exercise.onchange=()=>{overviewExercise=exercise.value;render();};
  const g=stats.items.find(x=>x.key===overviewExercise);
  chart.append(el('h2','Ontwikkeling'),label('Oefening voor grafiek',exercise),el('small','Laatste 12 registraties in de gekozen periode; balken beginnen bij nul.'));
  const peak=Math.max(1,g.peak.value);
  for(const p of g.points.slice(-12)){
    const row=el('div',null,{class:'stack overview-chart-row'}),line=el('div',null,{class:'row overview-chart-label'});
    line.append(el('small',formatDate(p.date)),el('strong',showValue(p.value,g.unit)));
    const track=el('div',null,{class:'overview-track','aria-hidden':'true'}),bar=el('div',null,{class:'overview-bar',style:'width:'+Math.min(100,100*p.value/peak)+'%'});
    track.append(bar);row.append(line,track);chart.append(row);
  }
  if(g.points.some(p=>p.legacy))chart.append(el('small','Oude registraties bevatten geen individuele sets; bestaande samenvattingswaarden worden gebruikt.'));
  screen.append(chart);
  const strength=el('section',null,{class:'card stack section'});
  const bw=field(overviewWeight,'number',{min:'1',max:'500',step:'0.1',placeholder:'bijv. 90'});
  const results=el('div',null,{class:'stack'});
  function showStrength(){
    results.replaceChildren();
    const weight=Number(overviewWeight);
    for(const x of stats.items.filter(x=>x.last.estimate!=null)){
      const row=el('div',null,{class:'row overview-chart-label'});
      row.append(el('span',x.name+' · '+x.day),el('strong',weight>0&&weight<=500?fmt(x.last.estimate/weight)+'× BW':'—'));
      results.append(row);
    }
    if(!results.children.length)results.append(el('p','Nog geen geschikte gewichtssets geregistreerd.'));
  }
  bw.oninput=()=>{overviewWeight=bw.value;showStrength();};showStrength();
  strength.append(el('h2','Relatieve kracht'),el('small','Geschatte 1RM van de laatste registratie (Epley, maximaal 10 herhalingen) gedeeld door je huidige lichaamsgewicht. Geen gemeten 1RM of historische lichaamsgewichten.'),label('Huidig lichaamsgewicht (kg)',bw),el('small','Alleen voor deze sessie; dit gewicht wordt niet opgeslagen.'),results);
  screen.append(strength);
}
