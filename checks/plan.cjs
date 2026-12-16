// Offline integration checks for the supplied EGOX HTML. No browser data,
// credentials, API, network or application service required.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const page=read('../EGOX-Operations-v29.html');
const start=page.indexOf('const SEED='),end=page.indexOf('</script>',start);
assert(start>0&&end>start,'Missing application code');
const app=page.slice(start,end).replace(/\brender\(\);\s*$/,'');
async function check(script){
 const store=new Map();
 const document={addEventListener(){},querySelector:s=>s==='#root'||s==='#float'?{}:null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({setTimeout,clearTimeout,URL,TextEncoder,Intl,console,assert,document,window:{addEventListener(){}},innerWidth:1440,innerHeight:900,
  localStorage:{getItem(k){return store.get(k)},setItem(k,v){store.set(k,v)}}});
 const run=source=>vm.runInContext(source,ctx,{timeout:30000});
 run(app);await run(read(script))
}
(async()=>{for(const name of ['approval.js','booking.js','risks.js','events.js','evening.js','shifts.js','shift-kpi.js','field-kpi.js','categories.js','org.js','payroll.js','reviews.js','agent-facts.js','ai.js','intent.js','home.js','nav29.js','finance.js','tasks.js','popup.js','intake29.js','projection.js','analytics.js','executive.js'])await check(name)})().catch(err=>{console.error(err);process.exitCode=1});
