'use strict';
const fs=require('node:fs');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,deleteDoc}=require('firebase/firestore');
async function run(){
  if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the local emulator; production is prohibited.');
  if(!/^127\.0\.0\.1:8080$|^localhost:8080$/.test(process.env.FIRESTORE_EMULATOR_HOST))throw Error('Unexpected emulator address.');
  const env=await initializeTestEnvironment({projectId:'demo-traininglog',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
  try{
    await env.clearFirestore();
    const a=env.authenticatedContext('A').firestore(),b=env.authenticatedContext('B').firestore(),anon=env.unauthenticatedContext().firestore();
    const ref=(db,uid)=>doc(db,'trainingLogs',uid);
    const log={revision:'r1',payload:JSON.stringify({version:2,days:[],sessions:[],custom:[],profile:{name:'',notes:'',rest:90}})};
    await assertSucceeds(setDoc(ref(a,'A'),log));
    await assertSucceeds(setDoc(ref(b,'B'),log));
    await assertSucceeds(getDoc(ref(a,'A')));
    await assertSucceeds(getDoc(ref(b,'B')));
    await assertFails(getDoc(ref(a,'B')));
    await assertFails(getDoc(ref(b,'A')));
    await assertFails(setDoc(ref(a,'B'),log));
    await assertFails(setDoc(ref(b,'A'),log));
    await assertFails(getDoc(ref(anon,'A')));
    await assertFails(setDoc(ref(anon,'A'),log));
    await assertFails(getDocs(collection(a,'trainingLogs')));
    await assertFails(deleteDoc(ref(a,'A')));
    await assertFails(setDoc(ref(a,'A'),{...log,unexpected:true}));
    await assertFails(setDoc(ref(a,'A'),{...log,payload:123}));
    await assertSucceeds(setDoc(ref(a,'A'),{...log,revision:'r2'}));
    await assertFails(setDoc(ref(a,'A'),{payload:log.payload}));
    await assertFails(setDoc(ref(a,'A'),{...log,revision:'x'.repeat(129)}));
    await assertFails(setDoc(ref(a,'A'),{...log,payload:'x'.repeat(950001)}));
    await assertFails(setDoc(doc(a,'unrelated','A'),log));
    console.log('19 Firestore owner-rule assertions passed (local emulator).');
  }finally{await env.cleanup();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
