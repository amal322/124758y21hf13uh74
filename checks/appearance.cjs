// Offline test for the compiled packs (including the isolated finance iframe).
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const bundle=read('EGOX-Operations-v29.html');
const money=Buffer.from(bundle.match(/atob\('([A-Za-z0-9+/=]{100000,})'\),c=>c.charCodeAt\(0\)\)\);\s*const \{lang,theme\}/)[1],'base64').toString('utf8');
function check(page,isFinance){
 const start=page.indexOf('/* Display settings are local'),end=page.indexOf('\n})();',start);
 assert(start>0&&end>start);
 const script=page.slice(start,end+6);
 const listeners={},body={nodeType:1,matches:()=>false,hasAttribute:()=>false,tagName:'BODY',firstChild:null};
 const doc={documentElement:{dataset:{}},body,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){},getElementById(){return null}};
 const w={addEventListener(k,fn){listeners[k]=fn}};
 w.parent=w;
 const ctx={document:doc,window:w,Intl,MutationObserver:class {observe(){}},localStorage:{getItem(){return JSON.stringify({lang:'en',theme:'light'})}}};
 vm.runInNewContext(script,ctx);
 const tr=w.EgoxUI.label;
 assert.equal(doc.documentElement.lang,'en');
 assert.equal(doc.documentElement.dataset.theme,'light');
 assert.equal(tr('$12\u00a0345,67'),'$12,345.67');
 assert.equal(tr('12 345,67 $'),'$12,345.67');
 assert.equal(tr('−1 234,56 $'),'−$1,234.56');
 assert.equal(tr('19,37%'),'19.37%');
 assert.equal(tr('ID 11 222'),'ID 11 222');
 assert.equal(tr('1 заказ'),'1 order');
 assert.equal(tr('11 заказов'),'11 orders');
 assert.equal(tr('Деньги'),'Finance');
 assert.equal(tr('Подключено 2 из 4'),'2 of 4 connected');
 assert.equal(tr('Главная · 1 непрочитанный сигнал'),'Home · 1 unread alert');
 assert.equal(tr('17 нояб. – 16 дек. 2026'),'Nov 17 – Dec 16, 2026');
 assert.equal(tr('Локации, 21 локация'),'Locations, 21 locations');
 const switchTo=(lang,theme)=>listeners.storage({key:'egox.ui.v27',newValue:JSON.stringify({lang,theme})});
 body.firstChild={nodeType:3,data:'Задачи',parentElement:body};
 switchTo('uz','dark');
 assert.equal(doc.documentElement.lang,'uz-Latn');
 assert.equal(body.firstChild.data,'Vazifalar');
 assert.equal(tr('Деньги'),'Moliya');
 assert.equal(tr('Настройки'),'Sozlamalar');
 assert.equal(tr('17 нояб. – 16 дек. 2026'),'17-noy – 16-dek 2026');
 if(isFinance){
  assert.equal(tr('Правила учёта'),'Hisob qoidalari');
  assert.equal(tr('Снять на неделю'),'Haftalik naqd pul');
  assert(!page.includes(`<small translate="no">'+esc(m.name)`))
 }
 else assert.equal(tr('История смен'),'Smenalar tarixi');
 switchTo('ru','light');
 assert.equal(body.firstChild.data,'Задачи');
 assert.equal(tr('Customers and Orders'),'Клиенты и заказы');
 assert.equal(tr('HR & Payroll'),'Команда и зарплаты');
 assert.equal(tr('12 345,67 $'),'12 345,67 $');
 assert.equal(tr('Analytics'),'Аналитика');
 assert.equal(tr('Reviews'),'Контроль смен');
 assert.equal(tr('Gmail · Slack · Telegram · OpenAI'),'Gmail · Slack · Telegram · OpenAI');
 switchTo('bad','other');
 assert.equal(doc.documentElement.lang,'ru');
 assert.equal(doc.documentElement.dataset.theme,'dark');
 assert(page.includes(':root[data-theme="light"]'));
 assert(!page.includes('/*LANG_TABLE*/[]'));
}
check(bundle,false);
check(money,true);
for(const f of fs.readdirSync(path.join(__dirname,'../frontend/i18n')).filter(f=>f.endsWith('.json'))){
 for(const row of JSON.parse(read('frontend/i18n/'+f))){
  const keys=t=>(t.match(/\{\d+\}/g)||[]).sort();
  for(const text of row.slice(1))assert.deepEqual(keys(text),keys(row[0]),f+' '+row[0]);
 }
}
console.log('PASS · Language packs, dates, module names, counts, reversible switching, finance and light mode');
