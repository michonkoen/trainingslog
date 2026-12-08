
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {spawn}=require('node:child_process');
const origin='http://127.0.0.1:8000';
const emailA='test-a@example.invalid',emailB='test-b@example.invalid',password='Test-only-password-123!';

async function runMigrationAndConflict(browser){
  const assert=require('node:assert/strict');
  const fs=require('node:fs/promises');
  const {initializeApp,deleteApp}=require('firebase/app');
  const {getAuth,connectAuthEmulator,createUserWithEmailAndPassword}=require('firebase/auth');
  const {getFirestore,connectFirestoreEmulator,doc,setDoc,getDocFromServer}=require('firebase/firestore');
  const app=initializeApp({apiKey:'demo-api-key',authDomain:'demo-traininglog.firebaseapp.com',projectId:'demo-traininglog',appId:'1:123456789:web:demo'},'migration-test');
  const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099');
  const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8080);
  const email='legacy-migration@example.invalid',password='Legacy-test-password-123!';
  const ctx=await browser.newContext({viewport:{width:1280,height:800},acceptDownloads:true});
  const blocked=[],errors=[];
  let checks=0,acceptDialog=true;
  const check=(condition,message)=>{assert.ok(condition,message);checks++;};
  try{
    await ctx.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(['127.0.0.1','localhost'].includes(url.hostname)||(url.hostname==='www.gstatic.com'&&url.pathname.startsWith('/firebasejs/13.3.0/')))return route.continue();
      blocked.push(url.hostname);return route.abort();
    });
    const credential=await createUserWithEmailAndPassword(auth,email,password);
    const ref=doc(db,'trainingLogs',credential.user.uid);
    const old={version:1,days:[{id:'legacy-day',name:'Ma',title:'Oud schema',exercises:[{id:'legacy-bench',name:'Oude Bench',sets:3,reps:'10',unit:'kg',start:60}]}],sessions:[{date:'2025-01-03',dayId:'legacy-day',entries:[{id:'legacy-bench',weight:57.5,sets:3,reps:'10',rating:'fine'}]}]};
    const raw=JSON.stringify(old);
    await setDoc(ref,{revision:'legacy-original',payload:raw});
    const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>acceptDialog?d.accept():d.dismiss());
    const screen=page.locator('#screen'),btn=name=>page.getByRole('button',{name,exact:true});
    const visible=async l=>{await l.waitFor({state:'visible',timeout:30000});checks++;};
    const statusIncludes=async s=>{await page.waitForFunction(t=>document.getElementById('cloud-status').textContent.includes(t),s,{timeout:30000});checks++;};
    const tab=async t=>page.locator('nav [data-tab='+t+']').click();
    const local=async()=>page.evaluate(()=>JSON.parse(window.trainingLog.payload()));
    const cloud=async()=> (await getDocFromServer(ref)).data();
    await page.goto('http://127.0.0.1:8000/?emulator=1');
    await visible(btn('Inloggen'));
    await page.locator('#cloud-login input[name=email]').fill(email);
    await page.locator('#cloud-login input[name=password]').fill(password);
    await btn('Inloggen').click();
    await statusIncludes('Online log opgehaald.');
    await visible(screen.getByRole('heading',{name:'Overzicht',exact:true}));
    await visible(screen.getByRole('heading',{name:'Oude Bench',exact:true}));
    const initialCloud=await cloud(),initialLocal=await local();
    await screen.getByLabel('Huidig lichaamsgewicht (kg)').fill('90');
    await screen.getByLabel('Periode').selectOption('30');
    await visible(screen.getByText('Na je eerste training verschijnt hier je voortgang.'));
    await screen.getByLabel('Periode').selectOption('all');
    check(JSON.stringify(await cloud())===JSON.stringify(initialCloud),'dashboard did not change cloud');
    check(JSON.stringify(await local())===JSON.stringify(initialLocal),'dashboard did not change local payload');
    await tab('historie');
    await visible(screen.getByText('Oude Bench',{exact:true}));
    await visible(screen.getByText(/57,5 kg/));
    check((await local()).version===2,'browser migrated to v2');
    check((await cloud()).payload===raw,'initial migration does not write v2 remotely');
    await page.locator('#data').evaluate(e=>e.open=true);
    const [download]=await Promise.all([page.waitForEvent('download'),btn('Trainingslog exporteren').click()]);
    const exported=JSON.parse(await fs.readFile(await download.path(),'utf8'));
    check(exported.version===2&&exported.sessions[0].entries[0].weight===57.5,'export keeps historical values');
    check(!Object.hasOwn(exported.sessions[0].entries[0],'actual'),'legacy per-set values not invented');
    await tab('schema');await btn('Bewerken').click();
    await screen.getByLabel('Naam training').fill('Nieuw schema');
    await screen.getByLabel('Naam',{exact:true}).fill('Nieuwe Bench');
    await btn('Trainingsdag opslaan').click();
    await statusIncludes('Online opgeslagen.');
    const saved=JSON.parse((await cloud()).payload);
    check(saved.version===2&&saved.days[0].title==='Nieuw schema','explicit change writes v2');
    check(saved.sessions[0].dayTitle==='Oud schema'&&saved.sessions[0].entries[0].name==='Oude Bench','historical snapshots not changed');
    await tab('profiel');await screen.getByLabel('Weergavenaam').fill('Lokaal concept');
    const external={...saved,profile:{...saved.profile,name:'Andere client'}};
    await setDoc(ref,{revision:'external-revision',payload:JSON.stringify(external)});
    await btn('Instellingen opslaan').click();
    await statusIncludes('verschillende gegevens');
    check((await cloud()).revision==='external-revision','stale browser cannot overwrite external revision');
    check((await local()).profile.name==='Lokaal concept','unsynced local data preserved');
    await page.locator('#cloud').evaluate(e=>e.open=true);
    acceptDialog=false;await btn('Cloudversie ophalen').click();
    await statusIncludes('nog apart');
    check((await local()).profile.name==='Lokaal concept','cancel conflict download');
    acceptDialog=true;await btn('Cloudversie ophalen').click();
    await statusIncludes('Online log opgehaald.');
    check((await local()).profile.name==='Andere client','explicit download resolves conflict');
    await tab('schema');await btn('Trainingsdag toevoegen').click();
    await screen.getByLabel('Naam training').fill('Cardio test');
    await screen.getByLabel('Zoeken in bibliotheek').fill('Hardlopen');
    await btn('Oefening toevoegen').click();
    await screen.getByLabel('Sets',{exact:true}).fill('1');
    await screen.getByLabel('Tijd per set (sec)').fill('60');
    await screen.getByLabel('Afstand per set (m)').fill('200');
    await btn('Trainingsdag opslaan').click();
    await statusIncludes('Online opgeslagen.');
    await tab('training');
    const cardio=(await local()).days.find(d=>d.title==='Cardio test');
    await screen.getByLabel('Trainingsdag').selectOption(cardio.id);
    await screen.getByLabel('Tijd (sec)').fill('75');
    await screen.getByLabel('Afstand (m)').fill('300');
    await screen.getByLabel('Ik heb deze uitgevoerde sets gecontroleerd').check();
    await screen.getByLabel('Beoordeling').selectOption('fine');
    await btn('Training opslaan').click();
    await visible(screen.getByText(/300 m · 75 sec/));
    await statusIncludes('Online opgeslagen.');
    const actual=JSON.parse((await cloud()).payload).sessions.find(s=>s.dayId===cardio.id).entries[0].actual[0];
    check(actual.meters===300&&actual.seconds===75&&actual.reps===0,'cardio persisted through real SDK');
    await page.reload();await visible(page.locator('nav [data-tab=historie]'));await tab('historie');
    await visible(screen.getByText(/300 m · 75 sec/));
    check(errors.length===0,'no uncaught browser errors');
    check(blocked.length===0,'no unexpected external requests');
    console.log(checks+' real browser migration/conflict/cardio assertions passed (demo Firebase only)');
  }finally{await ctx.close();await deleteApp(app);}
}

async function run(){
  if(!['127.0.0.1:8080','localhost:8080'].includes(process.env.FIRESTORE_EMULATOR_HOST)||!['127.0.0.1:9099','localhost:9099'].includes(process.env.FIREBASE_AUTH_EMULATOR_HOST))throw Error('Local demo emulators required');
  const server=spawn('python3',['-m','http.server','8000','--bind','127.0.0.1'],{stdio:'ignore'});
  let browser;
  try{
    for(let i=0;i<50;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
    browser=await chromium.launch({headless:true});
    let checks=0;
    for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
      const ctx=await browser.newContext({viewport,acceptDownloads:true});
      const errors=[],blocked=[];
      await ctx.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(['127.0.0.1','localhost'].includes(url.hostname)||(url.hostname==='www.gstatic.com'&&url.pathname.startsWith('/firebasejs/13.3.0/')))return route.continue();
        blocked.push(url.hostname);return route.abort();
      });
      const page=await ctx.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      page.on('dialog',d=>d.accept());
      const suffix=viewport.width;
      const emailA2=emailA.replace('@','-'+suffix+'@'),emailB2=emailB.replace('@','-'+suffix+'@');
      const status=page.locator('#cloud-status');
      const screen=page.locator('#screen');
      const byButton=name=>page.getByRole('button',{name,exact:true});
      const visible=async l=>{await l.waitFor({state:'visible',timeout:30000});checks++;};
      const statusIncludes=async s=>{await page.waitForFunction(t=>document.getElementById('cloud-status').textContent.includes(t),s,{timeout:30000});checks++;};
      async function openCloud(){await page.locator('#cloud').evaluate(e=>e.open=true);}
      async function auth(email,register=false){
        await openCloud();
        await page.locator('#cloud-login input[name=email]').fill(email);
        await page.locator('#cloud-login input[name=password]').fill(password);
        await byButton(register?'Registreren':'Inloggen').click();
      }
      async function logout(){await openCloud();await byButton('Uitloggen').click();await visible(byButton('Inloggen'));}
      const appScripts = [];
      page.on('request',req=>{
        const url=new URL(req.url());
        if(url.origin===origin&&['/model.js','/library.js','/ui-v2.js','/stats.js','/dashboard.js','/cloud-sync.js'].includes(url.pathname))appScripts.push(url);
      });
      await page.goto(origin+'/?emulator=1');
      await visible(page.getByText('V2.1.0',{exact:true}));
      await visible(page.getByText('LOKALE TESTOMGEVING – geen productiegegevens'));
      await visible(byButton('Registreren'));
      for(const path of ['/model.js','/library.js','/ui-v2.js','/stats.js','/dashboard.js','/cloud-sync.js']){
        assert.ok(appScripts.some(u=>u.pathname===path&&u.searchParams.get('v')==='2.1.0'),'versioned script '+path);
        assert.ok(!appScripts.some(u=>u.pathname===path&&u.searchParams.get('v')!=='2.1.0'),'unversioned script '+path);
        checks+=2;
      }
      await auth(emailA2,true);
      await visible(byButton('Nieuw persoonlijk log'));
      await byButton('Nieuw persoonlijk log').click();
      await visible(byButton('Trainingsdag toevoegen'));
      await byButton('Trainingsdag toevoegen').click();
      await screen.getByLabel('Naam training').fill('Test Push');
      await screen.getByRole('button',{name:'Oefening toevoegen',exact:true}).click();
      await screen.getByLabel('Startgewicht (kg)').fill('60');
      await byButton('Trainingsdag opslaan').click();
      await visible(screen.getByText('Test Push',{exact:true}));
      await openCloud();
      await visible(byButton('Lokaal log online opslaan'));
      await byButton('Lokaal log online opslaan').click();
      await statusIncludes('Online opgeslagen.');
      await page.locator('nav [data-tab=training]').click();
      await screen.getByLabel('Ik heb deze uitgevoerde sets gecontroleerd').check();
      await screen.getByLabel('Beoordeling').selectOption('fine');
      await byButton('Training opslaan').click();
      await visible(screen.getByText('Barbell Bench Press',{exact:true}));
      await statusIncludes('Online opgeslagen.');
      await page.reload();
      await visible(screen.getByRole('heading',{name:'Overzicht',exact:true}));
      await visible(screen.getByRole('heading',{name:'Barbell Bench Press',exact:true}));
      await visible(page.locator('nav [data-tab=historie]'));
      await page.locator('nav [data-tab=historie]').click();
      await visible(screen.getByText('Barbell Bench Press',{exact:true}));
      await byButton('Bewerken').click();
      await screen.getByLabel('Gewicht (kg)').first().fill('55');
      await byButton('Wijzigingen opslaan').click();
      await visible(screen.getByText(/55 kg/));
      await statusIncludes('Online opgeslagen.');
      await logout();
      assert.equal(await screen.getByText('Barbell Bench Press',{exact:true}).count(),0);checks++;
      await auth(emailB2,true);
      await visible(byButton('Nieuw persoonlijk log'));
      assert.equal(await screen.getByText('Barbell Bench Press',{exact:true}).count(),0);checks++;
      await byButton('Nieuw persoonlijk log').click();
      await openCloud();await visible(byButton('Lokaal log online opslaan'));
      await byButton('Lokaal log online opslaan').click();
      await statusIncludes('Online opgeslagen.');
      await logout();
      await auth(emailA2);
      await visible(page.locator('nav [data-tab=historie]'));
      await page.locator('nav [data-tab=historie]').click();
      await visible(screen.getByText(/55 kg/));
      await byButton('Verwijder oefening').click();
      await visible(screen.getByText('Je opgeslagen trainingen verschijnen hier.'));
      await statusIncludes('Online opgeslagen.');
      await logout();
      await page.locator('#cloud-login input[name=email]').fill(emailA2);
      await byButton('Wachtwoord herstellen').click();
      await statusIncludes('ontvang je instructies');
      const oob=await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-traininglog/oobCodes');
      assert.ok(oob.ok);const data=await oob.json();assert.ok(data.oobCodes.some(c=>c.email===emailA2&&c.requestType==='PASSWORD_RESET'));checks++;
      assert.deepEqual(errors,[],'browser errors');
      assert.deepEqual(blocked,[],'unexpected external requests blocked');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');checks++;
      await ctx.close();
    }
    console.log(checks+' real Chromium browser assertions passed (desktop and mobile viewport, demo Firebase only)');
    await runMigrationAndConflict(browser);
  }finally{if(browser)await browser.close();server.kill();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
