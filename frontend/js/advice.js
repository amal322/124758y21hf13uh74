/* Aggregate before the API boundary. No orders, sites, coordinates, notes,
   photos, timestamps, identities or per-person values are sent to the model.
   The version and the exact observed sample are rechecked at approval. */
const adviceMetrics15={greenReserve:'greenJobs',yellowReserve:'yellowJobs',largeCrew:'largeJobs',mediumCrew:'mediumJobs',smallCrew:'smallJobs',setup:'setupSamples',late16:'peakDelay',maxStops16:'repeatLate',greenFirst16:'issues'};
function adviceEvidence16(key,days,settings){
 if(key==='greenFirst16'){
  const total=k=>days.reduce((sum,d)=>sum+d[k],0);
  const g=total('greenJobs'),y=total('yellowJobs');
  const difference=total('yellowIssues')*g-total('greenIssues')*y;
  // The switch can only add or remove the preference. It never authorises a site.
  return g>=2&&y>=2&&(settings.greenFirst16===1?difference<0:difference>0)
 }
 if(key==='late16')return days.some(d=>d.peakDelay>0);
 if(key==='maxStops16')return days.some(d=>d.peakStops>1&&d.repeatLate>0);
 return days.some(d=>d[adviceMetrics15[key]]>0)
}
const advice15={auto:false,seen:new Set(),busy:null,report:null,note:'',error:false};
let adviceBase15=null;
function adviceDays15(runs=opRuns15(),today=day()){
 const daily=new Map(),clock=x=>Number.isInteger(x)&&x>=0&&x<=1440;
 for(const r of runs){
  if(!lifeDate8(r.date)||r.date>today||!r.jobs.length||r.demo)continue;
  if(!daily.has(r.date))daily.set(r.date,[]);
  daily.get(r.date).push(r)
 }
 const sample=[];
 for(const date of [...daily.keys()].sort().reverse()){
  const shifts=daily.get(date);
  // An open order on this date would distort total daily performance.
  if(shifts.some(r=>r.jobs.some(j=>!opDone15(j))))continue;
  const d={date,jobs:0,completed:0,issues:0,plannedHours:0,actualHours:0,travelPlan:0,travelFact:0,
   setupPlan:0,setupFact:0,greenIssues:0,yellowIssues:0,late:0,freeDevices:0,reassigned:0,
   travelSamples:0,setupSamples:0,greenJobs:0,yellowJobs:0,largeJobs:0,mediumJobs:0,smallJobs:0,
   peakDelay:0,peakTrip:0,peakStops:0,repeatLate:0};
  const visits=new Map();
  for(const r of shifts){
   const baseline=new Map((r.baseline||[]).map(j=>[j.id,j])),events=new Map();
   for(const e of r.events){
    if(e.scope!==r.id||!['telegram','manual'].includes(e.source)||!clock(e.minute))continue;
    if(!events.has(e.jobId))events.set(e.jobId,[]);
    events.get(e.jobId).push(e)
   }
   // The original assignment is the denominator. A replacement uses released
   // devices, so it adds measured output, but no extra hours to the baseline.
   for(const j of r.baseline||[])d.plannedHours+=lifeUnits8(j.hours);
   for(const j of r.jobs){
    if(j.state==='cancelled'||!j.crew.length)continue;
    const data=events.get(j.id)||[],lead=j.crew[0].personId;
    const find=(t,id=lead)=>data.find(e=>e.personId===id&&e.type===t);
    const incidents=data.filter(e=>e.type==='issue'&&e.personId===lead);
    const done=j.state==='done'&&find('done');
    if(!incidents.length&&!done)continue;
    d.jobs++;d[j.status+'Jobs']++;
    if(['large','medium','small'].includes(j.roomSize))d[j.roomSize+'Jobs']++;
    if(done){d.completed++;d.actualHours+=lifeUnits8(j.actual)}
    if(incidents.length){
     d.issues++;d[j.status+'Issues']++;
     for(const e of incidents){
      if(Number.isSafeInteger(e.free)&&e.free>0){
       d.freeDevices+=e.free;
       if(Number.isSafeInteger(e.moved)&&e.moved>0)d.reassigned+=Math.min(e.free,e.moved)
      }
     }
    }
    const initial=baseline.get(j.id)||j.baseline||j;
    const arr=[];
    for(const c of j.crew){
     const plan=initial.crew?.find(v=>v.personId===c.personId)||c;
     const depart=find('depart',c.personId)?.minute,arrive=find('arrive',c.personId)?.minute;
     if(clock(arrive))arr.push(arrive);
     if(!clock(depart)||!clock(arrive)||arrive<depart||!clock(plan.arrive)||!clock(plan.depart)||plan.arrive<plan.depart)continue;
     d.travelSamples++;
     d.travelPlan+=plan.arrive-plan.depart;d.travelFact+=arrive-depart;
     d.peakTrip=Math.max(d.peakTrip,arrive-depart);
     d.peakDelay=Math.max(d.peakDelay,arrive-plan.arrive);
     if(!visits.has(c.personId))visits.set(c.personId,[]);
     visits.get(c.personId).push({depart,late:arrive>plan.arrive});
     if(arrive>plan.arrive)d.late++
    }
    const start=find('start')?.minute,setup=initial.setup??j.setup;
    if(clock(start)&&clock(setup)&&arr.length===j.crew.length&&start>=Math.max(...arr)){
     d.setupSamples++;d.setupPlan+=setup;d.setupFact+=start-Math.max(...arr)
    }
   }
  }
  // Only aggregate matched legs across the whole day. A second crew member
  // on the same trip does not count as a repeated visit for the first.
  for(const legs of visits.values()){
   d.peakStops=Math.max(d.peakStops,legs.length);
   d.repeatLate+=legs.sort((a,b)=>a.depart-b.depart).slice(1).filter(v=>v.late).length
  }
  if(d.jobs){
   d.plannedHours/=100;d.actualHours/=100;
   sample.push(d);
   if(sample.length===3)break
  }
 }
 return sample.reverse()
}
function adviceSnapshot15(){
 const {version,values}=logicCurrent15(),days=adviceDays15();
 const settings=Object.fromEntries(Object.keys(adviceMetrics15).map(k=>[k,values[k]]));
 const stamp=JSON.stringify([version,values,days]);
 return {version,settings,days,stamp,required:values.reviewDays16??2,latest:days.at(-1)?.date}
}
function adviceValidated15(raw,snap){
 if(!Array.isArray(raw)||raw.length>3||!raw.length)throw Error('Модель не предложила подходящих изменений.');
 const seen=new Set();
 return raw.map(item=>{
  const {key,value,reason,uncertainty}=item||{};
  if(typeof key!=='string'||!Object.hasOwn(adviceMetrics15,key)||seen.has(key)||!adviceEvidence16(key,snap.days,snap.settings))
    throw Error('Для одного из советов недостаточно наблюдений. Повторите анализ после следующей смены.');
  const [,min,max,step]=logicDefs15[key];
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max||Math.abs(value/step-Math.round(value/step))>1e-6||
    snap.settings[key]===value||typeof reason!=='string'||!reason.trim()||reason.length>280||
    typeof uncertainty!=='string'||!uncertainty.trim()||uncertainty.length>220)
     throw Error('Модель вернула неподходящее значение или объяснение. Правила не изменены.');
  seen.add(key);
  return {key,value,reason:reason.trim(),uncertainty:uncertainty.trim(),selected:true}
 })
}
function adviceReset15(){
 // Never carry permission or recommendations across a database replacement.
 if(adviceBase15!==db){
  adviceBase15=db;
  Object.assign(advice15,{auto:false,seen:new Set(),busy:null,report:null,note:'',error:false})
 }
 if(!integr8.llm||adviceTraining16())advice15.auto=false
}
const adviceTraining16=()=>typeof trainingMode16==='function'&&trainingMode16();
const adviceOnline15=()=>!!(!adviceTraining16()&&localMode8()&&integr8.available&&integr8.llm&&!apiErr8);
const adviceDirty15=()=>$('#logicForm15')?.dataset.dirty==='1';
function adviceDates15(days){
 return days.map(d=>dt(d.date).slice(0,5)).join(', ')
}
function adviceSummary15(days){
 if(!days.length)return '';
 const sum=k=>days.reduce((a,d)=>a+d[k],0);
 const avg=(name,samples)=>sum(samples)?number(Math.round(sum(name)/sum(samples)*10)/10):'—';
 const pair=(k,n)=>avg(k+'Plan',n)+' / '+avg(k+'Fact',n);
 const stats=[['Часы сбора',hr7(Math.round(sum('plannedHours')*100)/100)+' / '+hr7(Math.round(sum('actualHours')*100)/100)],
  ['Путь, мин',pair('travel','travelSamples')],['Настройка, мин',pair('setup','setupSamples')],['Выезды со сбоем',sum('issues')+' из '+sum('jobs')]];
 return '<details class="advFacts15"><summary>'+ico('chevron-right',13)+'Итоги за '+adviceDates15(days)+' · '+count(sum('jobs'),'выезд','выезда','выездов')+'</summary>'+
  '<div>'+stats.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
  '<p>План / факт. Путь усреднён по маршрутам с обеими отметками, настройка — по выездам с прибытием всей команды и стартом записи.</p></details>'
}
function advicePanel15(){
 adviceReset15();
 const snap=adviceSnapshot15(),n=snap.days.length,state=advice15,on=adviceOnline15();
 const report=state.report,stale=report&&report.stamp!==snap.stamp,busy=!!state.busy;
 const selected=report?.rows.filter(c=>c.selected).length||0;
 const hint=n<snap.required?'Нужны закрытые смены с фактом. Учтено '+n+' из '+snap.required+' дней.':
  'Для анализа берём последние '+n+' дня с фактом. Новые значения вступят в силу только после одобрения.';
 const tool=btn('advice15Auto','', '<i></i>Анализировать автоматически','advToggle15','Анализировать автоматически',
   'role="switch" aria-checked="'+state.auto+'"'+(!on&&!state.auto?' disabled':''));
 const ask=btn('advice15Ask','',ico(busy?'refresh-cw':'sparkles',14)+(busy?'Анализируем…':report||state.note?'Повторить анализ':'Запросить анализ'),'btn','',
   (!on||n<snap.required||busy?' disabled':''));
 const cards=report?'<div class="advList15">'+report.rows.map(c=>{
  const fld=logicLabel16(c.key),from=logicDisplay16(c.key,report.settings[c.key]),to=logicDisplay16(c.key,c.value);
  return btn('advice15Select',c.key,'<i>'+(c.selected?ico('check',13):'')+'</i><span><strong>'+esc(fld)+'</strong>'+
   '<span class="advValues15">'+from+ico('arrow-right',13)+'<b>'+to+'</b></span><span>'+esc(c.reason)+'</span><small>'+esc(c.uncertainty)+'</small></span>',
   'advChoice15','','role="checkbox" aria-checked="'+c.selected+'"'+(busy||stale?' disabled':''))
 }).join('')+'</div>'+
 (stale?'<p class="advNote15">Данные или версия правил изменились. Нужен новый анализ.</p>':'')+
 '<div class="advActions15">'+btn('advice15Reject','','Отклонить','txt','',busy?'disabled':'')+
 btn('advice15Apply','','Одобрить выбранные · '+selected,'btn violet','',busy||stale||!selected?'disabled':'')+'</div>':'';
 return '<section id="advicePanel15" class="advPanel15"><div class="advTitle15">'+ico('sparkles',16)+'<b>Советы по итогам смен</b>'+tool+'</div>'+
  '<p>'+hint+'</p>'+adviceSummary15(snap.days)+
  (state.note?'<p class="advNote15'+(state.error?' warning':'')+'" role="status">'+esc(state.note)+'</p>':'')+cards+
  '<div class="advFoot15"><p>'+(adviceTraining16()?'В учебном режиме отправка в OpenAI отключена. ':on?'':'Подключите OpenAI в «Подключениях». ')+
  'В OpenAI уходят 9 числовых настроек и сводки по дням без дат и имён. Запросы оплачиваются через ваш аккаунт. Автоанализ запускается при включении, если данных достаточно, и после каждого нового дня до перезагрузки страницы.</p>'+ask+'</div></section>'
}
function adviceRefresh15(){
 const el=$('#advicePanel15');
 if(!el||view!=='planning'||!f.opLogic)return;
 const html=advicePanel15();
 if(el.rendered===html)return;
 const open=el.querySelector('details')?.open,focus=el.contains(document.activeElement)?document.activeElement:null;
 el.outerHTML=html;
 const box=$('#advicePanel15');
 if(!box)return;
 box.rendered=html;
 const detail=box.querySelector('details');if(detail&&open)detail.open=true;
 if(focus?.dataset.act)$$('button',box).find(b=>b.dataset.act===focus.dataset.act&&b.dataset.key===focus.dataset.key)?.focus({preventScroll:true})
}
function adviceMaybe15(){
 adviceReset15();
 if(view==='planning'&&f.opLogic)adviceRefresh15();
 if(!advice15.auto||advice15.busy||!adviceOnline15())return;
 const snap=adviceSnapshot15();
 if(snap.days.length>=snap.required&&!advice15.seen.has(snap.latest))return adviceRequest15(snap)
}
async function adviceRequest15(snap=adviceSnapshot15()){
 adviceReset15();
 const state=advice15;
 if(state.busy||!adviceOnline15()||snap.days.length<snap.required)return;
 state.note='';state.error=false;
 state.seen.add(snap.latest);
 state.busy=snap;
 const original=db;
 adviceRefresh15();
 try{
  const reply=await api8('assist',{kind:'tune',settings:snap.settings,days:snap.days});
  if(original!==db||state.busy!==snap||adviceTraining16())return;
  if(adviceSnapshot15().stamp!==snap.stamp)throw Error('Во время анализа изменились правила или итоги смен. Запросите анализ ещё раз.');
  const rows=adviceValidated15(reply?.result?.changes,snap);
  state.report={stamp:snap.stamp,settings:snap.settings,rows};
  if((view!=='planning'||!f.opLogic)&&$('#toast'))toast('Новые советы в разделе «Логика планирования»')
 }catch(e){
  if(original===db&&state.busy===snap){
   state.note=String(e.message||'Анализ не получен. Повторите запрос.').slice(0,300);
   state.error=true
  }
 }finally{
  if(state.busy===snap){
   state.busy=null;
   // If another shift date closed while the first request was in flight,
   // permit one analysis for the new date. Never retry a failed paid call.
   adviceMaybe15()
  }
 }
}
function adviceAction15(a,k){
 if(view!=='planning'||!f.opLogic)return;
 adviceReset15();
 const state=advice15;
 if(a==='advice15Auto'){
  if(!state.auto&&!adviceOnline15())return;
  state.auto=!state.auto;
  return adviceMaybe15()
 }
 if(state.busy)return;
 if(a==='advice15Ask')return adviceRequest15();
 const report=state.report;
 if(!report)return;
 if(a==='advice15Reject'){
  state.report=null;state.note='Советы отклонены. Правила не изменились.';state.error=false;
  return adviceRefresh15()
 }
 const snap=adviceSnapshot15();
 if(report.stamp!==snap.stamp)return adviceRefresh15();
 if(a==='advice15Select'){
  const row=report.rows.find(c=>c.key===k);
  if(row)row.selected=!row.selected;
  return adviceRefresh15()
 }
 if(a!=='advice15Apply'||report.rows.some(c=>!Object.hasOwn(adviceMetrics15,c.key)))return;
 if(adviceDirty15())return toast('Сначала сохраните или отмените ручные правки.');
 const chosen=report.rows.filter(c=>c.selected);
 if(!chosen.length)return;
 const values={...logicCurrent15().values};
 for(const c of chosen)values[c.key]=c.value;
 const reason='Анализ смен за '+adviceDates15(snap.days)+'. '+chosen.map(c=>logicLabel16(c.key)+' — '+c.reason).join(' ');
 if(logicCommit15(values,reason,'LLM')){
  state.report=null;state.error=false;
  state.note='Изменения одобрены. Они действуют для новых смен.';
  render()
 }
}

