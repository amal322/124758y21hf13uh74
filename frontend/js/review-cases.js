/* Reviews is a projection of the shift journal. Only the dispatch screen can
   change an operational event. Review metadata is private to this workspace. */
const rvCaseFields22=['reviewDate17','rvOrder17','rvShift18','rvSite17','rvPerson17','rvState17'];
const rvSignalFields22=['rvCase17','rvSeverity22','rvKind22','rvOwner22'];
const rvText22=v=>String(v??'').trim();
const rvStatusText22={seen:'Отмечено как прочитанное',ack:'В работе',resolved:'Решено',reopen:'Возвращено в работу',assign:'Назначен ответственный',note:'Комментарий'};
const rvSource22=e=>({telegram:'Telegram',manual:'Вручную',demo:'Учебная отметка',simulation:'Симуляция'})[e?.source]||'Система';
const rvMoment22=t=>Number.isFinite(t)?dt(opDay15(t))+' · '+rvClock17(opMinute15(t)):'—';
function rvSample22(){
 // Use the in-memory dispatch example. Never launch a shift in the user's
 // workspace, never synthesize a mark in a real run or initiate any delivery.
 return withDemo15((o,r)=>{
  if(r.events.length||r.sample22)return;
  r.sample22=true;
  opSimulate15(o,r);
  function visit(site,delay,loss,setup,finish=true){
   const job=()=>r.jobs.find(j=>j.siteId===site);
   const j=job();if(!j||j.state!=='planned'||j.crew.length!==1)return;
   const driver=j.crew[0];
   function add(type,minute,fields={}){
    const ev={scope:r.id,id:id(),source:'demo',personId:driver.personId,jobId:j.id,type,minute,
     at:Date.parse(r.date+'T00:00:00+05:00')+minute*60000,...fields};
    if(opEventError15(r,job(),ev))return false;
    opApply15(o,r,ev);return true
   }
   const arr=driver.arrive+delay,start=Math.max(arr+j.setup,j.start+delay)+setup;
   if(!add('depart',driver.depart)||!add('arrive',arr))return;
   if(r.setup25&&(!add('setupStart',Math.max(arr,j.start-j.setup))||!add('setupEnd',start)))return;
   if(!add('photo',r.setup25?start:start-1,{photo:'sample'})||!add('start',start))return;
   if(finish)add('done',Math.max(start+1,j.end),{hours:Math.max(0,j.hours-loss)})
  }
  visit('example2',18,6,0);
  visit('example6',0,0,0);
  visit('example8',0,3,17);
  visit('example1',0,0,0,false);
  visit('example10',0,0,0,false)
 })
}
function rvInit22(){
 f.opReviews=true;
 if(trainingMode16()&&!(db.runs15||[]).length&&!(db.proposals16||[]).some(p=>p.approved?.night17)){
  rvSample22();f.demoReview17=true
 }
}
function rvPeople22(feed){
 if(!feed.prefs.fixture)return db.people||[];
 const people=new Map();
 for(const v of feed.visits)for(const p of v.j.crew)people.set(p.personId,{name:p.name,id:p.personId});
 return [...people.values()]
}
function rvCase22(feed,x){
 const entry=feed.prefs.entries[x.id]||{};
 return {...x,owner:typeof entry.owner==='string'?entry.owner:'',ownerName:typeof entry.ownerName==='string'?entry.ownerName:'',
  history:Array.isArray(entry.trail22)?entry.trail22.filter(h=>h&&Number.isFinite(h.at)&&Object.hasOwn(rvStatusText22,h.action)):[]}
}
function rvStore22(feed,rows,action,args={}){
 if(!rows.length||!Object.hasOwn(rvStatusText22,action))return 'Этот сигнал больше не активен. Обновите список.';
 const prefs=feed.prefs,at=Date.now(),note=rvText22(args.note);
 if(note.length>900)return 'Оставьте до 900 знаков.';
 if(action==='note'&&!note)return 'Введите комментарий.';
 const owner=action==='assign'&&rvPeople22(feed).find(p=>p.id===args.owner);
 if(action==='assign'&&!owner)return 'Выберите ответственного из команды.';
 if(!prefs.fixture&&typeof tgStale15!=='undefined'&&tgStale15)return 'Смена изменилась в другой вкладке. Обновите страницу.';
 if(!prefs.fixture&&readError)return 'База открыта только для чтения.';
 const pending=[];
 for(const x of rows){
  const current=feed.items.find(v=>v.id===x.id);
  if(!current||current.status!==x.status)return 'Статус изменился. Откройте сигнал заново.';
  const prev=prefs.entries[x.id]||{};
  const status=action==='note'?x.status:action==='assign'||action==='reopen'?'ack':action;
  if(prev.status&&Object.hasOwn(rvLabels17,prev.status)&&prev.status!==x.status)return 'Обновите статус сигнала.';
  if(x.status==='resolved'&&!['note','reopen'].includes(action)||x.status!=='resolved'&&action==='reopen'||
    action==='seen'&&x.status!=='new'||action==='ack'&&x.status==='ack')return 'Действие уже выполнено.';
  const v=x.visit,r=v.r;
  const log={at,action,note,ownerName:owner?owner.name:prev.ownerName||'',title:x.title,
   order:r.orderId,orderName:v.order?.name||'Заказ',date:r.date,shift:shiftNo18(r),ref:v.ref,
   pid:x.pid,site:v.j?.siteId||'',name:v.j?.name||'',operator:x.pid?rvWho17(v,x.pid):'',team:x.personal25?[x.pid]:v.j?.crew.map(p=>p.personId)||[],state:v.j?.state||''};
  pending.push([x.id,{...prev,status,at,sent:true,...(owner?{owner:owner.id,ownerName:owner.name}:{}),
    trail22:[log,...rvCase22(feed,x).history]}])
 }
 for(const [key,value] of pending)prefs.entries[key]=value;
 return rvSave17(prefs)||''
}
function rvHistory22(feed){
 const history=[];
 for(const [id,entry] of Object.entries(feed.prefs.entries)){
  if(!Array.isArray(entry?.trail22))continue;
  for(const h of entry.trail22){
   if(!h||!Number.isFinite(h.at)||!Object.hasOwn(rvStatusText22,h.action)||typeof h.date!=='string')continue;
   if(f.reviewDate17&&h.date!==f.reviewDate17||f.rvOrder17&&h.order!==f.rvOrder17||
      f.rvShift18&&h.shift!==+f.rvShift18||f.rvSite17&&h.site!==f.rvSite17||
      f.rvState17&&h.state!==f.rvState17||f.rvPerson17&&h.pid!==f.rvPerson17&&(!Array.isArray(h.team)||!h.team.includes(f.rvPerson17)))continue;
   history.push({...h,id})
  }
 }
 return history.sort((a,b)=>b.at-a.at)
}
function rvSelection22(feed,list){
 const q=fold(f.rvQuery22||'');
 return list.filter(x=>{
  if(f.rvCase17&&(f.rvCase17==='open'?x.status==='resolved':x.status!==f.rvCase17))return false;
  if(f.rvSeverity22&&x.priority!==f.rvSeverity22||f.rvKind22&&x.category22!==f.rvKind22)return false;
  if(f.rvOwner22&&(f.rvOwner22==='-'?x.owner:x.owner!==f.rvOwner22))return false;
  return !q||fold([x.title,x.visit.j?.name,x.visit.order?.name,x.text,x.ownerName,...(x.visit.j?.crew||[]).map(p=>p.name)].join(' ')).includes(q)
 }).sort((a,b)=>+(a.status==='resolved')-+(b.status==='resolved')||+(b.priority==='bad')-+(a.priority==='bad')||
   b.visit.r.date.localeCompare(a.visit.r.date)||(b.minute??1440)-(a.minute??1440))
}
function rvModel22(feed){
 const jobs=feed.visits.filter(v=>rvFits17(v));
 const signals=feed.items.filter(x=>rvFits17(x.visit,x.pid,x.event?.type)).map(x=>rvCase22(feed,x));
 const events=feed.events.filter(x=>rvFits17(x.visit,x.pid,x.e?.type));
 const decisions=rvHistory22(feed),list=rvSelection22(feed,signals),status=f.rvTab17||'signals';
 const selected=list.find(x=>x.id===f.rvFocus17)||list[0];
 const metrics=rvSummary22(jobs,signals,feed.today);
 return {feed,jobs,events,signals,decisions,list,selected,status,metrics}
}
function rvSummary22(visits,signals,today=opDay15(Date.now())){
 // Compare each shift with its original commitment. A completed replacement
 // offsets its own shortfall, never one from another project or date.
 const narrow=!!(f.rvSite17||f.rvPerson17||f.rvState17);
 let plan=0,fact=0,active=0,done=0,devices=0,gap=0;
 const runs=new Map(),team=new Set();
 for(const v of visits){
  const {j,r}=v;
  if(!runs.has(r.id)){
   const target=narrow?0:(r.baseline?.length?r.baseline:r.jobs).reduce((n,j)=>n+lifeUnits8(j.hours),0);
   runs.set(r.id,{target,recorded:0,forecast:0});
  }
  const shift=runs.get(r.id);
  if(narrow)shift.target+=lifeUnits8(j.hours);
  j.crew.forEach(p=>{if(!f.rvPerson17||f.rvPerson17===p.personId)team.add(p.personId)});
  if(j.state==='recording'&&(v.rehearsal||r.date===today)){active++;devices+=j.devices}
  if(j.state==='done'){shift.recorded+=lifeUnits8(j.actual);done++}
  else if((v.rehearsal||r.date>=today)&&!opDone15(j)&&!j.blockers?.length)shift.forecast+=lifeUnits8(j.hours)
 }
 for(const s of runs.values()){
  plan+=s.target;fact+=s.recorded;gap+=Math.max(0,s.target-s.recorded-s.forecast)
 }
 const open=signals.filter(x=>x.status!=='resolved');
 return {plan:plan/100,fact:fact/100,gap:gap/100,active,devices,done,team:team.size,
  fresh:open.filter(x=>x.status==='new').length,open:open.length,critical:open.filter(x=>x.priority==='bad').length}
}
function rvCsv22(m){
 const rows=[];
 const label=m.feed.prefs.fixture?'Пример смены':trainingMode16()?'Учебная база':'EGOX';
 if(m.status==='decisions'){
  rows.push(['Дата решения','Дата смены','Смена','Заказ','Локация','Сигнал','Действие','Ответственный','Комментарий']);
  for(const h of m.decisions)rows.push([rvMoment22(h.at),h.date,h.shift,h.orderName,h.name,h.title,rvStatusText22[h.action],h.ownerName,h.note])
 }else if(m.status==='events'){
  rows.push(['Дата смены','Смена','Заказ','Локация','Оператор','Источник','Дата события','Время','Событие','Подробности']);
  for(const e of m.events)rows.push([e.visit.r.date,shiftNo18(e.visit.r),e.visit.order?.name,e.visit.j?.name,e.pid?rvWho17(e.visit,e.pid):'',rvSource22(e.e),e.eventDate||e.visit.r.date,rvClock17(e.minute),e.title,e.text])
 }else if(['metrics','team'].includes(m.status)){
  rows.push(['Дата','Смена','Заказ','Локация','Оператор','Статус','Дорога по плану, мин','Дорога по факту, мин','Общая настройка по плану, мин','Общая настройка по факту, мин','Запуск по плану','Запуск по факту','Доля фактического сбора, ч','Начало личной настройки','Окончание личной настройки','Личная настройка, мин','Проверка отметок настройки']);
  for(const v of m.jobs)for(const [i,l] of v.timings.legs.entries()){
   const pid=l.p.personId;
   if(f.rvPerson17&&f.rvPerson17!==pid)continue;
   const value=v.j.state==='done'?lifeUnits8(v.j.actual):null,n=v.j.crew.length;
   const own=v.r.setup25?l.setup25:null;
   rows.push([v.r.date,shiftNo18(v.r),v.order?.name,v.j.name,l.p.name,opStates15[v.j.state],l.plan,l.road,v.timings.setupPlan,v.timings.setup,rvClock17(v.base.start),rvClock17(v.timings.start),
    value===null?null:(Math.floor(value/n)+(i<value%n?1:0))/100,
    rvClock17(own?.start),rvClock17(own?.end),own?.minutes,own?.warning])
  }
 }else{
  rows.push(['Дата','Смена','Заказ','Локация','Оператор','Время','Важность','Тип','Сигнал','Описание','Статус','Ответственный','Рекомендация','Последняя запись']);
  for(const s of m.list)rows.push([s.visit.r.date,shiftNo18(s.visit.r),s.visit.order?.name,s.visit.j?.name,s.pid?rvWho17(s.visit,s.pid):'',rvClock17(s.minute),s.priority==='bad'?'Критично':'Внимание',rvCategories22[s.category22],s.title,s.text,rvSingle17[s.status],s.ownerName,s.advice22,s.history[0]?.note])
 }
 return payExportTable21(rows.map((r,i)=>[i?label:'Источник данных',...r]))
}

