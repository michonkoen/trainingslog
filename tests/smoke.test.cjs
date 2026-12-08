'use strict';
const fs=require('node:fs');
async function runSmoke(files){
  let count=0;const assert=(x,msg)=>{if(!x)throw Error(msg);count++;};
  class Node {
    constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';this._value=undefined;this.hidden=false;this.checked=false;}
    setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5)]=String(v);if(k==='value')this._value=String(v);}
    append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
    replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes);}
    querySelectorAll(tag){return this.children.flatMap(n=>[...(n.tagName===tag?[n]:[]),...n.querySelectorAll(tag)]);}
    set value(v){this._value=String(v);}
    get value(){return this._value??(this.tagName==='select'?this.querySelectorAll('option')[0]?.value??'':'');}
    addEventListener(name,fn){this['on'+name]=fn;}
    click(){if(!this.disabled)this.onclick?.({preventDefault(){}});}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);}
  }
  const ids=Object.fromEntries(['screen','status','nav','data','import','export'].map(id=>[id,new Node('div')]));
  for(const name of ['overzicht','training','schema','profiel','historie']){const n=new Node('button');n.dataset.tab=name;ids.nav.append(n);}
  const document={getElementById:id=>ids[id],createElement:tag=>new Node(tag),body:new Node('body')};
  const store=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
  let confirmYes=true;const confirm=()=>confirmYes;let events=0;
  const window={confirm,dispatchEvent(){events++;}};
  let counter=0;const crypto={randomUUID:()=>`mock-${++counter}`};
  const inline=files['index.html'].match(/<script>\n([\s\S]*?)<\/script>/)[1];
  const api=new Function('document','localStorage','window','confirm','crypto','Event',[files['model.js'],files['library.js'],files['ui-v2.js'],files['stats.js'],files['dashboard.js'],inline,'return {log:window.trainingLog, model:M,library:TrainingLibrary};'].join('\n'))(document,localStorage,window,confirm,crypto,class{});
  const payload=()=>JSON.parse(api.log.payload());
  const tab=name=>ids.nav.children.find(n=>n.dataset.tab===name).click();
  const button=(name,root=ids.screen)=>{const b=root.querySelectorAll('button').find(n=>n.textContent===name);if(!b)throw Error('Missing button '+name);return b;};
  const label=(name,root=ids.screen)=>{const l=root.querySelectorAll('label').find(n=>n.textContent===name);if(!l)throw Error('Missing label '+name);return l.children[0];};
  const input=(name,value,root)=>{const n=label(name,root);n.value=value;n.oninput?.();n.onchange?.();};
  const form=(root=ids.screen)=>{const f=root.querySelectorAll('form')[0];if(!f)throw Error('Missing form');return f;};
  const submit=(f=form())=>f.onsubmit({preventDefault(){}});
  const hasText=(s,node=ids.screen)=>node.textContent.includes(s)||node.children.some(n=>hasText(s,n));
  assert(api.library.length===78,'all 78 exercises');assert(new Set(api.library.map(x=>x.id)).size===78,'unique exercise IDs');
  const legacy={version:1,days:[{id:'d',name:'Ma',title:'Push',exercises:[{id:'bench',name:'Bench',sets:3,reps:'10',unit:'kg',start:60}]}],sessions:[{date:'2025-01-01',dayId:'d',entries:[{id:'bench',weight:60,sets:3,reps:'10',rating:'fine'}]}]};
  store.set('trainingslog.v1',JSON.stringify(legacy));
  assert(api.log.payload()===null,'anonymous cannot read local log');
  api.log.switchAccount('A');assert(api.log.payload()===null,'no legacy auto-claim');
  assert(!hasText('Nieuw persoonlijk log'),'cannot create before cloud check');
  api.log.applyCloud(JSON.stringify(legacy));
  assert(payload().version===2,'legacy cloud migrated');
  assert(api.log.canonical(JSON.stringify(legacy))===api.log.payload(),'canonical migration equality');
  assert(store.get('trainingslog.v1')===JSON.stringify(legacy),'original local data untouched');
  assert(hasText('Overzicht')&&hasText('Bench'),'dashboard is default after loading legacy');
  const beforeOverview=api.log.payload(),beforeEvents=events,beforeStorage=JSON.stringify([...store]);
  input('Periode','30');input('Periode','all');input('Huidig lichaamsgewicht (kg)','90');
  assert(api.log.payload()===beforeOverview&&events===beforeEvents&&JSON.stringify([...store])===beforeStorage,'dashboard filters and body weight do not write data');
  tab('schema');button('Bewerken').click();
  input('Naam training','Nieuw Push');input('Naam','Nieuwe Bench');submit();
  assert(payload().days[0].title==='Nieuw Push','schema edited');
  assert(payload().sessions[0].dayTitle==='Push'&&payload().sessions[0].entries[0].name==='Bench','historical snapshots unchanged');
  button('Dupliceren').click();assert(payload().days.length===2,'schema duplicated');
  assert(payload().days[0].exercises[0].id!==payload().days[1].exercises[0].id,'duplicated exercise identity unique');
  button('Verwijderen').click();assert(payload().days.length===1&&payload().sessions.length===1,'delete plan retains history');
  tab('historie');button('Bewerken').click();input('Gewicht (kg)','55');submit();
  assert(payload().sessions[0].entries[0].weight===55,'legacy history corrected');
  confirmYes=false;button('Verwijder training').click();assert(payload().sessions.length===1,'cancel deletion');confirmYes=true;
  const aBefore=api.log.payload();
  api.log.switchAccount(null);assert(api.log.payload()===null&&!hasText('Bench'),'logout hides history');
  api.log.switchAccount('B');assert(api.log.payload()===null,'account B cannot see A data');
  api.log.setReady(true);button('Nieuw persoonlijk log').click();
  assert(payload().days.length===0&&payload().sessions.length===0,'new empty account');
  const customForm=form();input('Naam','Mijn test',customForm);submit(customForm);
  assert(payload().custom.length===1,'custom exercise created');
  button('Trainingsdag toevoegen').click();input('Naam training','Testdag');button('Oefening toevoegen').click();
  button('Oefening toevoegen').click();submit();
  assert(payload().days[0].exercises.length===2,'library exercise selection and plan saved');
  tab('profiel');input('Weergavenaam','Tester');input('Standaard rusttijd (sec)','120');submit();
  assert(payload().profile.name==='Tester'&&payload().profile.rest===120,'profile settings saved');
  tab('training');
  const trainingForm=form();const cards=trainingForm.children.filter(n=>n.tagName==='article');
  assert(cards.length===2,'training renders both exercises');
  const card=cards[0];input('Gewicht (kg)','42.5',card);input('Herhalingen','9',card);
  input('Beoordeling','fine',card);input('Beoordeling','skip',cards[1]);
  submit(trainingForm);assert(payload().sessions.length===0,'unconfirmed sets rejected');
  const check=label('Ik heb deze uitgevoerde sets gecontroleerd',card);check.checked=true;check.onchange();submit(trainingForm);
  assert(payload().sessions.length===1&&payload().sessions[0].entries.length===1,'skip not failure or recorded entry');
  assert(payload().sessions[0].entries[0].actual[0].weight===42.5&&payload().sessions[0].entries[0].actual[0].reps===9,'per-set data persisted');
  tab('training');assert(hasText('al opgeslagen'),'same day cannot overwrite history');
  tab('historie');button('Bewerken').click();input('Gewicht (kg)','40');submit();
  assert(payload().sessions[0].entries[0].actual[0].weight===40,'per-set history corrected');
  button('Verwijder oefening').click();assert(payload().sessions.length===0,'deleting last entry removes session');
  let finish;const pending={files:[{text:()=>new Promise(resolve=>finish=resolve)}],value:'selected'};
  const importHandler=ids.import.onchange;ids.import.files=pending.files;
  const inFlight=importHandler();api.log.switchAccount('A');finish(JSON.stringify(legacy));await inFlight;
  assert(api.log.payload()===aBefore,'async import does not cross accounts');
  assert(events>0,'save events dispatched');
  assert(store.get('trainingslog.v1')===JSON.stringify(legacy),'legacy local data still untouched');
  store.set('trainingslog.v2.account.trainingslog-3ddb6.C','{invalid JSON');
  api.log.switchAccount('C');api.log.setReady(true);
  assert(hasText('Lokale kopie vereist herstel'),'corrupt cache blocks new empty log');
  let rejected=false;try{api.log.applyCloud(JSON.stringify(legacy));}catch{rejected=true;}
  assert(rejected&&store.get('trainingslog.v2.account.trainingslog-3ddb6.C')==='{invalid JSON','corrupt local copy preserved even when cloud valid');
  return count+' UI smoke assertions passed (mock DOM, no Firebase)';
}
const files=Object.fromEntries(['model.js','library.js','ui-v2.js','stats.js','dashboard.js','index.html'].map(p=>[p,fs.readFileSync(p,'utf8')]));
runSmoke(files).then(console.log).catch(e=>{console.error(e);process.exitCode=1;});
