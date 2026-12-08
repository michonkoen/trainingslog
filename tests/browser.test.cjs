
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {spawn}=require('node:child_process');
const origin='http://127.0.0.1:8000';
const emailA='test-a@example.invalid',emailB='test-b@example.invalid',password='Test-only-password-123!';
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
      await page.goto(origin+'/?emulator=1');
      await visible(page.getByText('LOKALE TESTOMGEVING – geen productiegegevens'));
      await visible(byButton('Registreren'));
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
  }finally{if(browser)await browser.close();server.kill();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
