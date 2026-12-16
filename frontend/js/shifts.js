/* Shift records live alongside orders. The order's original launch split stays
   immutable; day assignments are an operational journal with a separate baseline. */
const opDefaults15={greenReserve:1,yellowReserve:3,smallCrew:1,mediumCrew:1,largeCrew:2,devices:50,setup:5,speed:25,factor:1.3,buffer:5,baseId:'',start:480,end:1080,wage:4,kmRate:0.3,yieldPct:90,target:0,team:[]};
const opTypes15=['depart','arrive','setupStart','setupEnd','photo','start','issue','done'];
const opStates15={planned:'К выезду',enroute:'В пути',arrived:'На месте',ready:'Фото принято',recording:'Идёт запись',issue:'Проблема',done:'Завершено',cancelled:'Снято'};
const opLabels15={depart:'Выезд',arrive:'На месте',setupStart:'Начало настройки',setupEnd:'Настройка завершена',photo:'Фото',start:'Начало записи',issue:'Проблема',done:'Завершение'};
const opNum15=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
const opId15=s=>typeof s==='string'&&/^[a-zA-Z0-9._:-]{1,180}$/.test(s);
const opStrings15=a=>Array.isArray(a)&&a.every(v=>typeof v==='string');
const opClock15=t=>Number.isFinite(t)?String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0'):'—';
const opMoney15=n=>Number.isFinite(n)?ordUSD(n):'—';
const opMinute15=(at=Date.now())=>Math.floor((at+18e6)%86400000/60000);
const opDay15=(at=Date.now())=>new Date(at+18e6).toISOString().slice(0,10);
const opPlus15=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const opActive15=j=>!['issue','cancelled'].includes(j.state);
const opDone15=j=>!opActive15(j)||j.state==='done';
const opRuns15=()=>db.runs15||[];
// Unnumbered shifts from earlier releases always belong to slot 1.
const shiftNo18=r=>(r?.cfg?.shift18??r?.shift18)===2?2:1;
const shiftLabel18=r=>'Смена '+shiftNo18(r);
const opSaved15=(o,d,n=1)=>opRuns15().find(r=>r.orderId===o.id&&r.date===d&&shiftNo18(r)===n);
const opSlot15=r=>r.orderId+'|'+r.date+'|'+shiftNo18(r);
const opNumRules15={
 devices:['Парк устройств',1,99999,1],setup:['Настройка на человека, мин',1,120,1],
 target:['Цель смены, ч',0,1e6,.01],speed:['Скорость, км/ч',1,150,1],
 factor:['Коэффициент пути',1,4,.01],buffer:['Запас на дорогу, мин',0,180,1],
 wage:['Оператор, $/ч',0,99999,.01],kmRate:['Транспорт, $/км',0,99999,.01],
 yieldPct:['Ожидаемая приёмка, %',1,100,.01]
};
function opValidCfg15(c){
 return !!c&&(c.shift18===undefined||[1,2].includes(c.shift18))&&logicValid15({...logicInitial15.values,...Object.fromEntries(Object.keys(logicDefs15).filter(k=>k in c).map(k=>[k,c[k]]))})&&opStrings15(c.team)&&c.team.every(opId15)&&typeof c.baseId==='string'&&Number.isInteger(c.start)&&Number.isInteger(c.end)&&c.start>=0&&c.start<c.end&&c.end<=1440&&
  Object.entries(opNumRules15).every(([key,[,lo,hi,step]])=>Number.isFinite(c[key])&&c[key]>=lo&&c[key]<=hi&&(step!==1||Number.isInteger(c[key])))
}
// New shifts track each operator's own setup interval. Legacy shifts may
// have a photo without these marks and must keep their original workflow.
const opIsSetup25=type=>type==='setupStart'||type==='setupEnd';
function validSetupLog25(r){
 if(r.setup25===undefined)return !r.events.some(e=>opIsSetup25(e.type));
 if(r.setup25!==true)return false;
 const jobs=new Map(r.jobs.map(j=>[j.id,{j,people:new Map(),started:false,latest:-1}]));
 for(const e of r.events){
  const lane=jobs.get(e.jobId),lead=e.personId===lane.j.crew[0].personId;
  const person=lane.people.get(e.personId)||{step:'depart',at:-1};
  if(e.minute<person.at)return false;
  if(e.type!=='issue'){
   if(e.type!==person.step||(!lead&&['photo','start','done'].includes(e.type)))return false;
   if(lane.started&&e.type!=='done'||e.type==='photo'&&!e.photo)return false;
   if(e.type==='start'){
    if(e.minute<lane.latest)return false;
    lane.started=true
   }
   person.step=({depart:'arrive',arrive:'setupStart',setupStart:'setupEnd',setupEnd:'photo',photo:'start',start:'done'})[e.type]
  }else if(!lead||lane.started)return false;
  person.at=e.minute;lane.people.set(e.personId,person);lane.latest=Math.max(lane.latest,e.minute)
 }
 for(const {j,people} of jobs.values()){
  if(!opActive15(j))continue;
  const lead=people.get(j.crew[0].personId);
  const state=lead?({depart:'planned',arrive:'enroute',setupStart:'arrived',setupEnd:'arrived',photo:'arrived',start:'ready',done:'recording'})[lead.step]||'done':'planned';
  if(j.state!==state)return false
 }
 return true
}
function validRuns15(x){
 if(!logicLogValid15(x))return false;
 if(typeof validScenarios15==='function'&&!validScenarios15(x))return false;
 if(x.shiftConfig15!==undefined&&(!Array.isArray(x.shiftConfig15)||!x.shiftConfig15.every(p=>opId15(p.orderId)&&opValidCfg15(p.cfg))))return false;
 if(x.runs15===undefined)return true;
 if(!Array.isArray(x.runs15)||new Set(x.runs15.map(r=>r.id)).size!==x.runs15.length||new Set(x.runs15.map(opSlot15)).size!==x.runs15.length)return false;
 return x.runs15.every(r=>{
  const o=x.orders.find(v=>v.id===r.orderId);
  if(!o?.plan||!lifeDate8(r.date)||!opId15(r.id)||!opValidCfg15(r.cfg)||typeof r.live!=='boolean'||!opStrings15(r.alerts)||!Array.isArray(r.events)||!Array.isArray(r.jobs)||!Array.isArray(r.baseline))return false;
  const clock=t=>Number.isInteger(t)&&t>=0&&t<=1440;
  if(!Number.isSafeInteger(r.rev)||r.rev<0||![r.target,r.hours,r.devices,r.available,r.unfilled].every(opNum15)||r.logicVersion!==undefined&&(!Number.isSafeInteger(r.logicVersion)||r.logicVersion<1))return false;
  const check=j=>opId15(j.id)&&opId15(j.siteId)&&typeof j.name==='string'&&Object.hasOwn(opStates15,j.state)&&Number.isInteger(j.line)&&!!o.plan.lines[j.line]&&
   ['green','yellow'].includes(j.status)&&Object.hasOwn(modeDefs11,j.mode)&&
   (j.partnerClass===undefined||j.partnerClass===j.mode||j.mode==='high'&&j.partnerClass==='boundary')&&opStrings15(j.blockers)&&opStrings15(j.issues)&&
   [j.start,j.end,j.setup].every(clock)&&j.start>=j.setup&&j.end>=j.start&&typeof j.process==='string'&&
   [j.hours,j.devices,j.rate,j.actual].every(opNum15)&&Number.isInteger(j.devices)&&j.actual<=j.hours&&
   Array.isArray(j.crew)&&j.crew.length&&j.crew.every(p=>opId15(p.personId)&&typeof p.name==='string'&&typeof p.from==='string'&&[p.arrive,p.depart,p.free].every(clock)&&p.depart<=p.arrive&&p.arrive<=j.start&&p.free>=j.start&&p.free<=j.end&&opNum15(p.km)&&opNum15(p.rate)&&(p.projectedFree===undefined||opNum15(p.projectedFree)))&&
   Array.isArray(j.reserves)&&j.reserves.every(b=>opId15(b.siteId)&&typeof b.name==='string'&&opStrings15(b.blockers)&&[b.devices,b.hours,b.km,b.rate].every(opNum15));
  if(r.earlier15!==undefined&&(!Array.isArray(r.earlier15)||!r.earlier15.every(h=>Number.isSafeInteger(h.at)&&h.at>=0&&h.at<8640000000000000&&Number.isSafeInteger(h.logicVersion)&&Array.isArray(h.jobs)&&h.jobs.every(check))))return false;
  if(r.rejected15!==undefined&&(!Array.isArray(r.rejected15)||!r.rejected15.every(x=>opId15(x.id)&&Number.isFinite(x.at)&&typeof x.reason==='string')))return false;
  if(!r.jobs.every(check)||!r.baseline.every(check)||new Set(r.jobs.map(j=>j.id)).size!==r.jobs.length)return false;
  return new Set(r.events.map(e=>e.id)).size===r.events.length&&r.events.every(e=>opId15(e.id)&&e.scope===r.id&&r.jobs.some(j=>j.id===e.jobId&&j.crew.some(p=>p.personId===e.personId))&&opTypes15.includes(e.type)&&Number.isFinite(e.at)&&clock(e.minute)&&e.minute<1440&&(e.type!=='done'||lifeNumber8(e.hours))&&(e.type!=='issue'||Number.isInteger(e.free)&&e.free>0&&opNum15(e.moved))&&(!e.photo||typeof e.photo==='string'))&&validSetupLog25(r)
 })
}
function opDate15(o){
 const d=lifeDate8(f.opDate)?f.opDate:day();
 return d<o.plan.start?o.plan.start:d>o.plan.end?o.plan.end:d
}
function opConfig15(o){
 const rules=logicCurrent15().values;
 const base={...opDefaults15,devices:rules.fleet16??opDefaults15.devices,wage:rules.pay16??opDefaults15.wage,kmRate:rules.taxi16??opDefaults15.kmRate,yieldPct:rules.accept16??opDefaults15.yieldPct};
 const cfg={...clone(base),...clone(db.shiftConfig15?.find(p=>p.orderId===o.id)?.cfg||{}),...rules};
 return cfg
}
function opPreview15(o,date,cfg=opConfig15(o)){
 const prior=(typeof capacityRuns16==='function'?capacityRuns16():opRuns15()).filter(r=>r.orderId!==o.id||r.date!==date||shiftNo18(r)!==shiftNo18(cfg));
 const v=dispatch15(o,date,cfg,db.people,prior);
 return {...v,logicVersion:logicCurrent15().version,id:'run_'+id(),orderId:o.id,date,cfg:clone(cfg),baseline:clone(v.jobs),events:[],live:false,rev:0,createdAt:Date.now()}
}
let opDraft15=null,opDemoDb15=null;
function opRun15(o){
 const d=opDate15(o),n=selectedShift18(o,d),saved=opSaved15(o,d,n);
 if(saved)return saved;
 // Keep IDs for click-through from a preview; a navigation or a data change
 // rebuilds the projection instead of persisting provisional assignments.
 if(!opDraft15||opDraft15.orderId!==o.id||opDraft15.date!==d||shiftNo18(opDraft15)!==n)opDraft15=opPreview15(o,d,shiftCfg18(o,d,n));
 return opDraft15
}
function opStore15(run){
 db.runs15??=[];
 const idx=db.runs15.findIndex(x=>opSlot15(x)===opSlot15(run));
 if(idx<0)db.runs15.push(run);else db.runs15[idx]=run;
 opDraft15=null
}
function opRecount15(r){
 const jobs=r.jobs.filter(opActive15);
 r.devices=jobs.reduce((n,j)=>n+j.devices,0);
 r.hours=jobs.reduce((n,j)=>n+lifeUnits8(j.hours),0)/100;
 r.unfilled=Math.max(0,lifeUnits8(r.target)-lifeUnits8(r.hours))/100;
 return r
}
function opReadiness15(o,r,j){
 if(opDone15(j))return [];
 const checks=[...dispatchBlockers15(o,r.date,j,r.cfg)];
 if(j.state==='planned'){
  const line=o.plan.lines[j.line];
  const pending=r.jobs.filter(x=>x.line===j.line&&!opDone15(x)).reduce((n,x)=>n+lifeUnits8(x.hours),0);
  if(pending+lifeUnits8(line.collected)>lifeUnits8(line.target))
   checks.push('Новый факт изменил остаток заказа. Пересчитайте смену перед выездом')
 }
 for(const leg of j.crew){
  const p=db.people.find(p=>p.id===leg.personId);
  // A helper may already be en route while the lead's job is still marked
  // planned. Preserve reports for an active crew even if a role then changes.
  if(p&&!operator20(p)){
   if(j.state==='planned'&&!r.events?.some(e=>e.jobId===j.id&&e.type==='depart'))
    checks.push(leg.name+' · выезды отключены в HR');
   continue
  }
  if(!p||p.paused||!p.week.includes((new Date(r.date+'T00:00Z').getUTCDay()+6)%7)||!p.capacity||p.external>=p.capacity)checks.push(leg.name+' · нет в смене');
  else if(j.state==='planned'){
   const start=Math.max(r.cfg.start,p.dispatch?.start??0),end=Math.min(r.cfg.end,p.dispatch?.end??1440);
   const until=end-Math.ceil((end-start)*p.external/p.capacity);
   if(leg.depart<start||leg.free>until)checks.push(leg.name+' · изменились часы или загрузка в HR')
  }
 }
 return uniq(checks)
}
function opSummary15(r){
 const jobs=r.jobs.filter(opActive15),facts=r.jobs.reduce((n,j)=>n+lifeUnits8(j.actual||0),0)/100;
 const planned=r.baseline.reduce((n,j)=>n+lifeUnits8(j.hours),0)/100;
 const needed=jobs.reduce((n,j)=>n+dispatchQuota15(j.status,r.cfg),0);
 const reserve=new Set(jobs.flatMap(j=>j.reserves.filter(b=>!b.blockers.length).map(b=>b.siteId)).filter(k=>!r.jobs.some(j=>j.siteId===k)));
 return {jobs,planned,facts,needed,reserve:reserve.size,people:uniq(jobs.flatMap(j=>j.crew.map(p=>p.personId))).length,cost:cost15(r)}
}
// This fixture exists only in memory. Data, agreements, assignments and facts are
// fictitious. No writes, provider calls, exports or user records in the sandbox.
function makeDemo15(){
 const date=day(),people=['Азиз Каримов','Малика Алиева','Тимур Саидов','Нодира Юсупова'].map((name,i)=>({
  id:'sampleop'+i,name,week:[0,1,2,3,4,5,6],capacity:80,external:0,night:0,paused:false,tasks:0,onTime:0,pay:{},
  dispatch:{base:['База · Центр','База · Центр','База · Север','База · Юг'][i],lat:[39.654,39.657,39.679,39.629][i],lng:[66.946,66.944,66.966,66.962][i],start:480,end:1140,rate:4}
 }));
 const locs=[],requirements=[];
 function group(category,task,target,rows){
  const k=TAX.findIndex(q=>q[1]===category);
  requirements.push({l1:TAX[k][0],l2:k,hours:target,topic:'',preferredIds:['example'+locs.length]});
  for(const [name,workers,hrs,lat,lng,state,opening,supervised=false] of rows){
   const big=workers>=16, l={id:'example'+locs.length,name,org:name,agent:'',country:'UZ',city:'Самарканд',address:'Учебная площадка',note:'',io:'Indoor',phone:'',contact:'',origin:'Пример',
    cap:workers,status:state,rate:category==='Auto Repair'?4:3,rates:{},task,hours:opening+'–18:00',lat,lng,exact:true,fav:false,cats:[k],
    collection:{type:supervised?'assisted':'self',hours:hrs,band:''},roomSize:big?'large':workers>7?'medium':'small',crew:big?2:1,
    processes:[{l2:k,hours:hrs,name:task,workers,id:'line'+locs.length}]};
   l.memo={...memoDraft(l),state:'signed',our:'Пример',partner:name,ourRep:'Представитель',partnerRep:'Партнёр',signed:date,ref:'Пример',scope:task,approval:'yes',reviewer:'Демо',checked:date};
   locs.push(l)
  }
 }
 group('Bread Bakery','Выпечка хлеба',100,[['Пекарня «Зар»',20,5,39.658,66.95,'green','08:00'],['Пекарня «Нон»',9,5,39.661,66.953,'yellow','08:30']]);
 group('Auto Repair','Ремонт автомобилей',30,[['Автосервис «Мотор»',6,5,39.68,66.963,'yellow','08:00',true],['Автосервис «Шарк»',6,5,39.684,66.96,'yellow','08:00'],['Автосервис «Уста»',6,5,39.679,66.957,'yellow','08:00'],['Автосервис «Восток»',6,5,39.676,66.971,'yellow','09:00']]);
 group('Greenhouse','Уход за растениями',40,[['Теплица «Бахор»',8,5,39.63,66.961,'green','08:30'],['Теплица «Навруз»',8,5,39.62,66.957,'yellow','08:00']]);
 group('Cake Shop','Украшение тортов',18,[['Кондитерская «Асал»',6,3,39.661,66.962,'green','10:00'],['Кондитерская «Мева»',6,3,39.665,66.96,'yellow','10:00']]);
 group('Furniture Reupholstery','Перетяжка мебели',30,[['Мебельный цех',10,3,39.638,66.965,'green','11:30',true],['Мастерская «Чинор»',10,3,39.639,66.955,'yellow','10:00']]);
 for(const [i,name,lat,lng] of [[1,'Пекарня «Уют»',39.666,66.957],[2,'Пекарня «Заря»',39.668,66.951],[3,'Пекарня «Восток»',39.661,66.966]]){
  const l=clone(locs[1]);Object.assign(l,{id:'exampleB'+i,name,org:name,lat,lng});
  l.processes[0].id='extraBread'+i;l.memo.partner=name;l.memo.site=memoSite(l);l.memo.num='DEMO-B'+i;locs.push(l)
 }
 const o={id:'ex15',name:'Пример · 218 ч',client:'Учебный заказ',owner:'Диспетчер',due:opPlus15(date,5),maxRate:null,country:'UZ',city:'Самарканд',locationIds:[],note:'',stage:'active',requirements};
 o.plan={start:date,end:o.due,launchedAt:new Date().toISOString(),lines:requirements.map(r=>{
  const l=locs.find(l=>l.id===r.preferredIds[0]);return {key:ordKey(r),target:r.hours,collected:0,accepted:0,gap:0,sites:[{id:l.id,name:l.name,hours:r.hours,bucket:l.status==='green'?'main':'reserve'}]}
 })};
 const demo={people,locs,orders:[o],runs15:[],agents:[],events:[],contracts:[],scenarios15:[],v:3,customers:[]};
 normalizeCustomers9(demo);return demo
}
function withDemo15(fn){
 const real=db;
 opDemoDb15??=makeDemo15();db=opDemoDb15;
 try{
  if(!db.runs15.length)opStore15({...opPreview15(db.orders[0],db.orders[0].plan.start,{...opDefaults15,overrides16:[{siteId:'example0',people:[],priority:'high'}]}),setup25:true});
  return fn(db.orders[0],db.runs15[0])
 }finally{db=real}
}

