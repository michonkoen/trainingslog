
function field(value='',type='text',attrs={}){const x=el('input',null,{type,...attrs});x.value=value??'';return x;}
function selectField(options,value){const x=el('select');for(const [key,name] of Object.entries(options))x.append(el('option',name,{value:key}));x.value=value;return x;}
function numField(value,min=0,max=10000,step=1){return field(value,'number',{min:String(min),max:String(max),step:String(step),required:''});}
function fieldsBox(...children){const x=el('div',null,{class:'fields'});x.append(...children);return x;}
function saveLog(next,message,after=()=>{}){
  try{M.validLog(next);}catch{return setStatus('Controleer de ingevoerde waarden; er is niets opgeslagen.');}
  if(!persist(next))return;
  drafts=new Map();draftChanged=false;editor=null;after();render();setStatus(message);window.dispatchEvent(new Event('trainingslog:save'));
}
function drawSchema(){
  const screen=$('screen');screen.append(el('h2',"Trainingsschema's"));
  if(editor){drawDayEditor(screen);return;}
  screen.append(el('p','Wijzigingen aan je schema veranderen eerder opgeslagen trainingen niet.',{class:'muted'}));
  screen.append(button('Trainingsdag toevoegen',()=>{if(!discardDraft())return;editor={id:crypto.randomUUID(),name:'',title:'',note:'',exercises:[]};draftChanged=true;render();},'primary section'));
  const list=el('div',null,{class:'stack section'});
  for(const d of data.days){
    const c=el('article',null,{class:'card stack'}),row=el('div',null,{class:'row'});
    c.append(el('h3',[d.name,d.title].filter(Boolean).join(' · ')),el('small',d.exercises.length+' oefeningen'));
    row.append(button('Bewerken',()=>{if(!discardDraft())return;editor=JSON.parse(JSON.stringify(d));draftChanged=true;render();}),
      button('Dupliceren',()=>{if(!discardDraft())return;
        const copy=JSON.parse(JSON.stringify(d));copy.id=crypto.randomUUID();copy.title+=' (kopie)';
        const ids=new Map(copy.exercises.map(e=>[e.id,crypto.randomUUID()]));
        copy.exercises=copy.exercises.map(e=>({...e,id:ids.get(e.id),...(e.alternativeFor?{alternativeFor:ids.get(e.alternativeFor)}:{})}));
        saveLog({...data,days:[...data.days,copy]},'Trainingsdag gedupliceerd.');
      }),button('Verwijderen',()=>{if(discardDraft()&&confirm('Deze geplande trainingsdag verwijderen? Historie blijft behouden.'))saveLog({...data,days:data.days.filter(x=>x.id!==d.id)},'Trainingsdag verwijderd.');}));
    c.append(row);list.append(c);
  }
  screen.append(list,el('h2','Eigen oefeningen',{class:'section'}));
  const form=el('form',null,{class:'card stack section'});
  const name=field('','text',{required:'',maxlength:'150'}),category=field('Eigen oefeningen','text',{required:'',maxlength:'100'}),sub=field('Algemeen','text',{required:'',maxlength:'100'}),tags=field('','text',{maxlength:'300'}),unit=selectField(M.units,'kg');
  form.append(fieldsBox(label('Naam',name),label('Categorie',category),label('Subcategorie',sub),label('Spiergroeptags (komma)',tags),label('Eenheid',unit)),el('button','Eigen oefening opslaan',{type:'submit',class:'primary'}));
  form.oninput=()=>{draftChanged=true;};
  form.onsubmit=event=>{event.preventDefault();const n=name.value.trim();if(!n)return setStatus('Vul een naam in.');saveLog({...data,custom:[...data.custom,{id:crypto.randomUUID(),name:n,category:category.value.trim(),subcategory:sub.value.trim(),unit:unit.value,tags:tags.value.split(',').map(s=>s.trim()).filter(Boolean)}]},'Oefening toegevoegd aan je bibliotheek.');};
  screen.append(form);
  for(const c of data.custom){const row=el('div',null,{class:'row section'});row.append(el('span',c.name+' · '+c.category),button('Uit bibliotheek verwijderen',()=>{if(discardDraft()&&confirm('Verwijderen uit je bibliotheek? Bestaande schema’s blijven behouden.'))saveLog({...data,custom:data.custom.filter(x=>x.id!==c.id)},'Oefening verwijderd uit bibliotheek.');}));screen.append(row);}
}
function drawDayEditor(screen){
  const d=editor,form=el('form',null,{class:'stack section'});
  const name=field(d.name,'text',{maxlength:'150'}),title=field(d.title,'text',{required:'',maxlength:'150'}),note=field(d.note??'','text',{maxlength:'1000'});
  name.oninput=()=>d.name=name.value;title.oninput=()=>d.title=title.value;note.oninput=()=>d.note=note.value;
  form.append(fieldsBox(label('Dag / label (vrij)',name),label('Naam training',title)),label('Opmerkingen',note));
  const list=el('div',null,{class:'stack'});
  function redrawExercises(){
    list.replaceChildren();
    d.exercises.forEach((ex,i)=>{
      const e=M.config(ex);d.exercises[i]=e;
      const c=el('article',null,{class:'card stack'});
      const nm=field(e.name,'text',{required:'',maxlength:'150'}),sets=numField(e.sets,1,100),reps=field(e.reps,'text',{required:''}),weight=numField(e.start??0,0,10000,'any'),unit=selectField(M.units,e.unit),strategy=selectField(M.strategies,e.strategy),fixed=selectField({reps:'Herhalingen',sets:'Sets'},e.fixedVariable),maxSets=numField(e.maxSets,1,100),maxReps=numField(e.maxReps,1,10000),step=numField(e.step,0,1000,'any'),rest=numField(e.rest,0,3600),notes=field(e.notes,'text',{maxlength:'1000'}),tags=field(e.tags.join(', '),'text',{maxlength:'300'}),duration=numField(e.duration??60,0,86400,'any'),distance=numField(e.distance??1000,0,10000000,'any');
      const bind=(input,key,cast=x=>x)=>input.oninput=()=>{e[key]=cast(input.value);};
      for(const [input,key] of [[nm,'name'],[reps,'reps'],[unit,'unit'],[strategy,'strategy'],[fixed,'fixedVariable'],[notes,'notes']])bind(input,key);
      for(const [input,key] of [[sets,'sets'],[weight,'start'],[maxSets,'maxSets'],[maxReps,'maxReps'],[step,'step'],[rest,'rest'],[duration,'duration'],[distance,'distance']])bind(input,key,v=>v===''?NaN:Number(v));
      bind(tags,'tags',s=>s.split(',').map(x=>x.trim()).filter(Boolean));
      const optional=el('input',null,{type:'checkbox'});optional.checked=Boolean(e.optional);optional.onchange=()=>e.optional=optional.checked;
      const rows=el('div',null,{class:'row'});
      const move=delta=>{const j=i+delta;if(j<0||j>=d.exercises.length)return;[d.exercises[i],d.exercises[j]]=[d.exercises[j],d.exercises[i]];redrawExercises();};
      const up=button('↑ Omhoog',()=>move(-1)),down=button('↓ Omlaag',()=>move(1));up.disabled=i===0;down.disabled=i===d.exercises.length-1;
      rows.append(up,down,button('Verwijderen',()=>{if(!confirm('Geplande oefening verwijderen?'))return;d.exercises=d.exercises.filter(x=>x.id!==e.id&&x.alternativeFor!==e.id);redrawExercises();}));
      c.append(el('h3','Oefening '+(i+1)+(e.alternativeFor?' · alternatief':'')),fieldsBox(label('Naam',nm),label('Eenheid',unit),label('Sets',sets),label('Herhalingen / bereik',reps),label('Startgewicht (kg)',weight),label('Rust (seconden)',rest),label('Tijd per set (sec)',duration),label('Afstand per set (m)',distance)),fieldsBox(label('Progressiestrategie',strategy),label('Vast gewicht: varieer',fixed),label('Max. sets',maxSets),label('Max. herhalingen',maxReps),label('Gewichtsstap (kg)',step)),label('Tags',tags),label('Notities',notes),label('Optioneel',optional),rows);list.append(c);
    });
  }
  redrawExercises();
  const search=field('','search',{placeholder:'Zoek naam, categorie of spiergroep'}),library=el('select',null,{'aria-label':'Oefening uit bibliotheek'});
  function fill(){
    library.replaceChildren();const groups=new Map(),q=search.value.toLowerCase().trim();
    for(const c of [...TrainingLibrary,...data.custom]){const group=c.category+' / '+c.subcategory;if(![c.name,group,...c.tags].join(' ').toLowerCase().includes(q))continue;if(!groups.has(group)){const g=el('optgroup',null,{label:group});groups.set(group,g);library.append(g);}groups.get(group).append(el('option',c.name,{value:c.id}));}
  }
  search.oninput=fill;fill();
  function add(){const c=[...TrainingLibrary,...data.custom].find(x=>x.id===library.value);if(!c)return;d.exercises.push(M.config({id:crypto.randomUUID(),libraryId:c.id,name:c.name,unit:c.unit,sets:3,reps:'8-12',start:0,maxSets:4,maxReps:12,rest:data.profile.rest,tags:[...c.tags]}));redrawExercises();}
  form.append(list,label('Zoeken in bibliotheek',search),label('Oefening kiezen',library),button('Oefening toevoegen',add),el('button','Trainingsdag opslaan',{type:'submit',class:'primary'}),button('Annuleren',()=>{if(discardDraft())render();}));
  form.onsubmit=event=>{event.preventDefault();if(!d.title.trim()||d.exercises.some(e=>!M.validExercise(e)))return setStatus('Controleer naam, bereik en maximumwaarden van alle oefeningen.');const days=data.days.some(x=>x.id===d.id)?data.days.map(x=>x.id===d.id?d:x):[...data.days,d];saveLog({...data,days},'Trainingsdag opgeslagen.');};
  screen.append(form);
}
function drawProfile(){
  const screen=$('screen'),form=el('form',null,{class:'card stack section'});screen.append(el('h2','Mijn profiel'));
  const name=field(data.profile.name,'text',{maxlength:'150'}),notes=field(data.profile.notes,'text',{maxlength:'1000'}),rest=numField(data.profile.rest,0,3600);
  form.append(label('Weergavenaam',name),label('Persoonlijke opmerkingen',notes),label('Standaard rusttijd (sec)',rest),el('button','Instellingen opslaan',{type:'submit',class:'primary'}));
  form.oninput=()=>{draftChanged=true;};form.onsubmit=event=>{event.preventDefault();saveLog({...data,profile:{name:name.value,notes:notes.value,rest:Number(rest.value)}},'Profiel opgeslagen.');};screen.append(form);
}
function unitText(unit,a){return unit==='kg'?a.reps+' × '+formatKg(a.weight):unit==='body'?a.reps+' herh.':unit==='time'?a.seconds+' sec':a.meters+' m · '+a.seconds+' sec';}
function actualDefault(e,target){return {weight:e.unit==='kg'?target.weight:0,reps:e.unit==='kg'||e.unit==='body'?target.reps:0,seconds:e.unit==='time'||e.unit==='distance'?e.duration??60:0,meters:e.unit==='distance'?e.distance??1000:0};}
function actualEditor(container,actual,unit,dirty){
  container.replaceChildren();
  actual.forEach((a,i)=>{
    const row=el('div',null,{class:'set-row'});row.append(el('small','Set '+(i+1)));
    function add(key,title,max,step=1){const x=numField(Number.isNaN(a[key])?'':a[key],0,max,step);x.oninput=()=>{a[key]=x.value===''?NaN:Number(x.value);dirty();};row.append(label(title,x));}
    if(unit==='kg')add('weight','Gewicht (kg)',10000,'any');
    if(unit==='kg'||unit==='body')add('reps','Herhalingen',10000);
    else {add('seconds','Tijd (sec)',86400,'any');if(unit==='distance')add('meters','Afstand (m)',10000000,'any');}
    container.append(row);
  });
}
function makeDraft(e){const target=M.advice(e,date,data.sessions);const missing=e.unit==='kg'&&e.start===null&&!M.latest(e,date,data.sessions);return {id:e.id,target,actual:Array.from({length:target.sets},()=>({...actualDefault(e,target),...(missing?{weight:NaN}:{})})),rating:'',confirmed:false};}
function drawTraining(){
  const screen=$('screen');screen.append(el('h2','Training'));
  if(!data.days.length){screen.append(el('p','Maak eerst een trainingsdag aan.'),button('Naar schema’s',()=>{tab='schema';render();},'primary'));return;}
  const weekday=(new Date(date+'T12:00:00').getDay()+6)%7;
  const day=data.days.find(x=>x.id===dayId)||data.days[weekday]||data.days[0];dayId=day.id;
  const daySelect=selectField(Object.fromEntries(data.days.map(d=>[d.id,[d.name,d.title].filter(Boolean).join(' · ')])),day.id),dateInput=field(date,'date',{required:''});
  daySelect.onchange=()=>{if(!discardDraft()){daySelect.value=dayId;return;}dayId=daySelect.value;render();};
  dateInput.onchange=()=>{if(!M.validDate(dateInput.value)||!discardDraft()){dateInput.value=date;return;}date=dateInput.value;render();};
  screen.append(fieldsBox(label('Trainingsdag',daySelect),label('Datum',dateInput)),el('h3',day.title,{class:'section'}));
  if(day.note)screen.append(el('p',day.note));
  if(data.sessions.some(s=>s.date===date&&s.dayId===day.id)){screen.append(el('p','Deze trainingsdag is op deze datum al opgeslagen. Bewerk de training in Historie.'),button('Naar historie',()=>{if(discardDraft()){tab='historie';render();}}));return;}
  const routine=day.exercises.filter(e=>!e.alternativeFor);
  if(!routine.length){screen.append(el('p','Rustdag of nog geen oefeningen.'));return;}
  const form=el('form',null,{class:'stack section'});
  for(const original of routine){
    if(!drafts.has(original.id))drafts.set(original.id,makeDraft(original));
    const draft=drafts.get(original.id),e=day.exercises.find(x=>x.id===draft.id);
    const card=el('article',null,{class:'card stack'}),dirty=()=>{draftChanged=true;};
    const planned=e.unit==='kg'||e.unit==='body'?e.reps+' herh.'+(e.unit==='kg'?' · '+(e.start===null?'gewicht nog niet ingesteld':formatKg(e.start)):''):unitText(e.unit,actualDefault(e,draft.target));
    card.append(el('h3',e.name),el('small','Gepland: '+e.sets+' sets · '+planned),el('p','Advies: '+draft.target.sets+' sets · '+unitText(e.unit,actualDefault(e,draft.target))));
    const prior=M.latest(e,date,data.sessions);
    if(prior)card.append(el('small','Vorige: '+prior.sets+' sets · '+(prior.actual?prior.actual.map(x=>unitText(e.unit,x)).join(' / '):prior.reps+' herh. · '+formatKg(prior.weight))+' · '+M.ratings[prior.rating]));
    if(e.unit==='kg'&&e.start===null&&!prior)card.append(el('small','Vul het werkelijke gewicht in; er is nog geen startgewicht ingesteld.'));
    if(e.notes||e.rest)card.append(el('small',[e.notes,e.rest?'Rust '+e.rest+' sec':''].filter(Boolean).join(' · ')));
    const alternatives=day.exercises.filter(x=>x.alternativeFor===original.id);
    if(alternatives.length){const swap=selectField(Object.fromEntries([original,...alternatives].map(x=>[x.id,x.name])),e.id);swap.onchange=()=>{if(!confirm('Andere oefening kiezen en invoer voor deze oefening vervangen?')){swap.value=e.id;return;}drafts.set(original.id,makeDraft(day.exercises.find(x=>x.id===swap.value)));dirty();render();};card.append(label('Oefening kiezen',swap));}
    const actual=el('div',null,{class:'stack'}),actions=el('div',null,{class:'row'});
    const check=el('input',null,{type:'checkbox'});check.checked=draft.confirmed;check.onchange=()=>{draft.confirmed=check.checked;dirty();};
    function drawActual(){actualEditor(actual,draft.actual,e.unit,()=>{draft.confirmed=false;check.checked=false;dirty();});}
    actions.append(button('Set toevoegen',()=>{if(draft.actual.length>=100)return;draft.actual.push(actualDefault(e,draft.target));draft.confirmed=false;check.checked=false;dirty();drawActual();}),button('Laatste set weghalen',()=>{if(draft.actual.length<=1)return;draft.actual.pop();draft.confirmed=false;check.checked=false;dirty();drawActual();}));
    const rating=selectField({'':'Kies beoordeling',...M.ratings,skip:'Overgeslagen'},draft.rating);
    function toggle(){actual.hidden=actions.hidden=check.parentElement.hidden=rating.value==='skip';}
    rating.onchange=()=>{draft.rating=rating.value;dirty();toggle();};drawActual();
    card.append(actual,actions,label('Ik heb deze uitgevoerde sets gecontroleerd',check),label('Beoordeling',rating));toggle();form.append(card);
  }
  form.append(el('button','Training opslaan',{type:'submit',class:'primary'}));form.noValidate=true;
  form.onsubmit=event=>{
    event.preventDefault();
    if(data.sessions.some(s=>s.date===date&&s.dayId===day.id))return setStatus('Deze training bestaat al.');
    const entries=[];
    for(const original of routine){const d=drafts.get(original.id),e=day.exercises.find(x=>x.id===d.id);if(d.rating==='skip'||(!d.rating&&original.optional))continue;
      if(!Object.hasOwn(M.ratings,d.rating)||!d.confirmed||!d.actual.every(a=>M.validActual(a,e.unit)))return setStatus('Controleer de werkelijk uitgevoerde sets en beoordeling van '+e.name+'.');
      entries.push({id:e.id,name:e.name,unit:e.unit,rating:d.rating,target:{...d.target},actual:d.actual.map(a=>({...a})),...M.summarize(d.actual,e.unit)});
    }
    if(!entries.length)return setStatus('Registreer minstens één oefening.');
    saveLog({...data,sessions:[...data.sessions,{dayId:day.id,dayTitle:day.title,date,entries}]},'Training opgeslagen.',()=>{tab='historie';});
  };screen.append(form);
}
function drawHistory(){
  const screen=$('screen'),sessions=[...data.sessions].sort((a,b)=>b.date.localeCompare(a.date));screen.append(el('h2','Historie'));
  const entries=sessions.flatMap(s=>s.entries),sets=entries.reduce((n,e)=>n+e.sets,0),volume=entries.filter(e=>e.unit==='kg'&&e.actual).reduce((n,e)=>n+e.actual.reduce((a,s)=>a+s.weight*s.reps,0),0);
  screen.append(el('p',sessions.length+' trainingen · '+sets+' sets · '+number.format(volume)+' kg geregistreerd volume (alleen per-set gegevens)',{class:'muted'}));
  if(!sessions.length){screen.append(el('p','Je opgeslagen trainingen verschijnen hier.'));return;}
  const list=el('div',null,{class:'stack section'});
  for(const s of sessions){const card=el('article',null,{class:'card stack'});card.append(el('h3',formatDate(s.date)+' · '+s.dayTitle));
    for(const e of s.entries){const row=el('div',null,{class:'stack'});row.append(el('strong',e.name),el('small',e.actual?e.actual.map(a=>unitText(e.unit,a)).join(' / '):e.sets+' × '+e.reps+' · '+formatKg(e.weight)+' (oude registratie)'),el('small',M.ratings[e.rating]),button('Verwijder oefening',()=>removeHistory(s,e),'danger'));card.append(row);}
    card.append(button('Bewerken',()=>editHistory(card,s)),button('Verwijder training',()=>removeHistory(s),'danger'));list.append(card);
  }screen.append(list);
}
function editHistory(card,session){
  if(draftChanged&&!discardDraft())return;
  draftChanged=true;
  const form=el('form',null,{class:'stack'}),dt=field(session.date,'date',{required:''});form.append(label('Datum',dt));
  const entries=JSON.parse(JSON.stringify(session.entries));
  for(const e of entries){
    const group=el('div',null,{class:'card stack'});group.append(el('h3',e.name));
    const rate=selectField(M.ratings,e.rating);rate.onchange=()=>e.rating=rate.value;
    if(e.actual){const actual=el('div',null,{class:'stack'}),draw=()=>actualEditor(actual,e.actual,e.unit,()=>{draftChanged=true;});draw();
      group.append(actual,button('Set toevoegen',()=>{if(e.actual.length<100){e.actual.push({...e.actual.at(-1)});draw();}}),button('Laatste set verwijderen',()=>{if(e.actual.length>1){e.actual.pop();draw();}}));
    }else{
      const weight=numField(e.weight,0,10000,'any'),sets=numField(e.sets,1,100),reps=field(e.reps,'text',{required:''});
      weight.disabled=e.unit!=='kg';weight.oninput=()=>e.weight=weight.value===''?NaN:Number(weight.value);sets.oninput=()=>e.sets=sets.value===''?NaN:Number(sets.value);reps.oninput=()=>e.reps=reps.value;
      group.append(el('small','Oude registratie: individuele sets zijn niet beschikbaar.'),fieldsBox(label('Gewicht (kg)',weight),label('Sets',sets),label('Herhalingen',reps)));
    }
    group.append(label('Beoordeling',rate));form.append(group);
  }
  form.append(el('button','Wijzigingen opslaan',{type:'submit',class:'primary'}),button('Annuleren',()=>{if(discardDraft())render();}));
  form.onsubmit=event=>{event.preventDefault();if(!M.validDate(dt.value))return setStatus('Controleer de datum.');
    if(!data.sessions.includes(session))return setStatus('De training is gewijzigd. Open de historie opnieuw.');
    if(data.sessions.some(s=>s!==session&&s.dayId===session.dayId&&s.date===dt.value))return setStatus('Deze trainingsdag bestaat al op de gekozen datum.');
    try{const corrected=entries.map(e=>e.actual?{...e,...M.summarize(e.actual,e.unit)}:e);saveLog({...data,sessions:data.sessions.map(s=>s===session?{...s,date:dt.value,entries:corrected}:s)},'Historie bijgewerkt; adviezen en statistieken opnieuw berekend.');}catch{setStatus('Controleer alle waarden. Er is niets opgeslagen.');}
  };card.replaceChildren(el('h3','Training bewerken'),form);
}
