// Exercise the same renderer against the server projection of every role.
// All records are temporary, credentials never leave the Python child.
'use strict'
const fs = require('node:fs'), assert = require('node:assert/strict')
const {execFileSync}=require('node:child_process'),vm=require('node:vm')
const json = execFileSync(process.env.PYTHON || 'python3',['-c',`
import sys, json, tempfile
sys.path.insert(0,'service')
from money.api import Money,normalized
from money.schema import ROLES
d={}
with tempfile.TemporaryDirectory() as folder:
    app=Money(folder,{},env={})
    data,diff=normalized({},[
      dict(table='orders',row=dict(name='SAMPLE-PRIVATE',budget='900',sow='4')),
      dict(table='tx',row=dict(kind='expense',date='2026-01-01',order='SAMPLE-PRIVATE',category='Транспорт',person='Испытатель',amount='1.35',currency='USD',account='Test',note='Проверка <b>текста</b>')),
    ],'amal','2026-01-02')
    app.store.read=lambda:(0,data)
    for role in ROLES:
        tok=app.login(app.keys[role])['token']
        d[role]=app.handle({'op':'list'},tok)
print(json.dumps(d))
`],{encoding:'utf8',maxBuffer:5*1024*1024})
const views=JSON.parse(json)
const code=fs.readFileSync('frontend/money/app.js','utf8')
const el={addEventListener(){},close(){},showModal(){},reset(){},querySelector(){return null}}
let renders=0
for(const [role,state] of Object.entries(views)){
 const doc={querySelector:s=>s==='#edit'?null:el,addEventListener(){}}
 const ctx=vm.createContext({document:doc,window:el,C:{logo:'',icons:{}},state,assert})
 vm.runInContext(code,ctx)
 assert.match(el.innerHTML,/Личный ключ/)
 renders+=vm.runInContext(`
 S=state;F=state.forms;
 const savedRate=S.config.rate;
 for(const rate of [null,'','0',undefined]){S.config.rate=rate;assert.equal(uz(1),'Нет данных')}
 S.config.rate=savedRate;owner=['amal','islam'].includes(S.role);
 for(const [t,list] of Object.entries(S.data))for(const row of list) if(row.id)source[row.id]={t,row};
 const tabs=['overview','data','queue','chat',...Object.keys(S.pages)];
 if(F.fields.settings)tabs.push('settings');
 for(const k of tabs){
   tab=k;paint();
   assert.ok(el.innerHTML.includes('<h1>'+title[k]+'</h1>'),k);
   assert.ok(!el.innerHTML.includes('<b>текста</b>'));
   if(!owner){
     assert.ok(!el.innerHTML.includes('SAMPLE-PRIVATE'));
     assert.ok(!el.innerHTML.includes('Зарплаты и KPI'));
   }
 }
 if(owner)assert.equal(S.metrics.length,6);
 for(const t of Object.keys(F.fields)){
   editRow(t);
   assert.ok(modal.innerHTML.includes('id="edit"'));
 }
 tabs.length`,ctx)
}
console.log('PASS · Деньги · 4 roles · '+renders+' page projections and all forms')
