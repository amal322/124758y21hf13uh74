/* Reviews projects recorded events. Acknowledging a signal cannot change
   an operational event, the shift state, billed hours, or a Telegram task. */
const rvLabels17={new:'Новые',seen:'Просмотрены',ack:'В работе',resolved:'Решены'};
const rvSingle17={new:'Новый',seen:'Просмотрен',ack:'В работе',resolved:'Решён'};
const rvScope17=()=>KEY+'-reviews17';
const rvTemp17={entries:Object.create(null),enabled:false,fixture:true};
let rvLocal17,rvMark17='',rvError17='';
function rvPrefs17(){
 const scope=rvScope17();
 if(rvLocal17?.scope!==scope)rvLocal17={scope,entries:Object.create(null),enabled:false,temporary:false};
 if(!rvLocal17.temporary)try{
  const raw=onServer23?store23.reviewsRaw:localStorage.getItem(scope)??previousStorage19(trainingMode16(),'-reviews17');
  if((raw||'')!==(rvLocal17.raw||'')){
   const stored=JSON.parse(raw||'{}');
   if(onServer23)Object.assign(stored,localOptions23());
   rvLocal17.raw=raw;rvLocal17.enabled=stored?.enabled===true;rvLocal17.critical=stored?.critical===true;
   rvLocal17.entries=Object.assign(Object.create(null),stored?.entries||{})
  }
 }catch{rvLocal17.temporary=true}
 return rvLocal17
}
function rvSave17(store){
 if(store.fixture)return;
 try{
  const entries=Object.entries(store.entries);
  if(entries.length>12000)store.entries=Object.fromEntries(entries.sort((a,b)=>b[1]?.at-a[1]?.at).slice(0,10000));
  if(onServer23){
   const text=JSON.stringify({entries:store.entries});
   if(store23.dirty)throw Error('Сначала сохраните изменения базы.');
   serviceSave23(store23.dbRaw,text);
   try{localStorage.setItem(store.scope+'-bell',JSON.stringify({enabled:store.enabled,critical:!!store.critical}))}catch{}
   store.raw=text;store.temporary=false;return
  }
  const text=JSON.stringify({entries:store.entries,enabled:store.enabled,critical:!!store.critical});
  localStorage.setItem(store.scope,text);
  store.raw=text;store.temporary=false
 }catch(e){
  if(onServer23){
   // Roll back the in-memory status as well, so the item can be retried.
   store.raw=undefined;
   notice23(e,false);
   return e.message||'Не удалось сохранить решение.'
  }
  store.temporary=true
 }
}
const rvKey17=(...parts)=>JSON.stringify(parts);
const rvMin17=(a,b)=>Number.isInteger(a)&&Number.isInteger(b)&&b>=a?b-a:null;
const rvClock17=m=>Number.isInteger(m)?opClock15(m):'—';
// An individual interval must be attributable to this person. A coworker's
// confirmation or a crew photograph cannot substitute for a missing mark.
function rvPersonalSetup25(events,personId,arrival,release){
 const times=type=>events.filter(e=>e.personId===personId&&e.type===type).map(e=>e.minute);
 const starts=times('setupStart'),ends=times('setupEnd'),start=starts[0],end=ends[0];
 const clock=m=>Number.isInteger(m)&&m>=0&&m<1440;
 let warning='';
 if(starts.length>1||ends.length>1)warning='Повторные отметки настройки';
 else if(start!==undefined&&(!clock(start)||!clock(arrival)||start<arrival||clock(release)&&start>release)||
         end!==undefined&&(!clock(end)||!clock(start)||end<start||clock(release)&&end>release))
  warning='Нарушен порядок отметок настройки';
 else if(clock(release)){
  if(!clock(start))warning='Нет отметок начала и окончания настройки';
  else if(!clock(end))warning='Нет отметки окончания настройки'
 }
 return {start,end,warning,minutes:warning?null:rvMin17(start,end)}
}
function rvTimings17(j,base,events){
 const mark=(p,t)=>events.find(e=>e.personId===p.personId&&e.type===t)?.minute;
 const lead=j.crew[0],start=mark(lead,'start'),done=mark(lead,'done');
 const legs=j.crew.map(p=>{
  const original=base?.crew?.find(q=>p.personId===q.personId)||p;
  const depart=mark(p,'depart'),arrive=mark(p,'arrive');
  const setup25=rvPersonalSetup25(events,p.personId,arrive,start);
  // Keep the source stamps for review, exclude interrupted visits from KPI.
  if(j.state==='issue'||j.state==='cancelled')setup25.minutes=null;
  return {p,original,depart,arrive,road:rvMin17(depart,arrive),plan:rvMin17(original.depart,original.arrive),setup25}
 });
 const arrived=legs.length&&legs.every(x=>Number.isInteger(x.arrive))?Math.max(...legs.map(x=>x.arrive)):null;
 return {legs,start,done,setup:rvMin17(arrived,start),setupPlan:base?.setup??j.setup}
}
function rvEvent17(e,r,j,base,timings){
 const type=e.type,late=r.cfg?.late16??15,leg=base?.crew?.find(p=>p.personId===e.personId)||j.crew.find(p=>p.personId===e.personId);
 const expected={depart:leg?.depart,arrive:leg?.arrive,start:base?.start??j.start,done:base?.end??j.end}[type];
 const delay=late>0&&Number.isInteger(expected)&&e.minute-expected>=late?e.minute-expected:0;
 const missed=type==='done'?Math.max(0,lifeUnits8(j.hours)-lifeUnits8(e.hours))/100:0;
 const text=[];
 if(type==='setupEnd'&&r.setup25){
  const setup=timings?.legs.find(l=>l.p.personId===e.personId)?.setup25;
  if(setup?.warning)text.push(setup.warning);
  else if(Number.isInteger(setup?.minutes))text.push('Личная настройка · '+rvClock17(setup.start)+'–'+rvClock17(setup.end)+' · '+setup.minutes+' мин')
 }
 if(type==='done')text.push('Собрано '+hr7(e.hours)+' из '+hr7(j.hours));
 if(type==='issue'){
  const moved=e.moved||0;
  text.push('Перенесено '+moved+' из '+e.free+' устр.'+(moved<e.free?' Без назначения — '+(e.free-moved)+'.':''));
  const replacements=r.jobs.filter(x=>Array.isArray(e.replacements)&&e.replacements.includes(x.id));
  for(const x of replacements){
   const assignment=Array.isArray(e.moves17)&&e.moves17.find(m=>m.id===x.id);
   text.push('→ '+(assignment?.name||x.name)+' · '+(assignment?.devices??x.originalDevices??x.devices)+' устр. · '+(assignment?.crew||x.crew.map(p=>p.name)).join(', '))
  }
  if(e.by)text.push('Подбор · '+e.by)
 }
 if(e.note)text.push(e.note);
 if(e.reason)text.push(e.reason);
 if(Array.isArray(e.adjusted15))for(const c of e.adjusted15){
  const affected=r.jobs.find(x=>x.id===c?.id);
  if(affected)text.push('Старт · '+affected.name+' · '+rvClock17(c.from)+' → '+rvClock17(c.to))
 }
 return {type,title:opLabels15[type]||'Отметка',expected,delay,missed,text:text.join('\n')}
}
function rvFeed17(at=Date.now()){
 const prefs=typeof opDemoDb15!=='undefined'&&db===opDemoDb15?rvTemp17:rvPrefs17(),items=[],events=[],visits=[],today=opDay15(at),now=opMinute15(at);
 const simulated=typeof trainingMode16==='function'&&trainingMode16()||typeof opDemoDb15!=='undefined'&&db===opDemoDb15;
 const orders=new Map(db.orders.map(o=>[o.id,o]));
 const handoffs=(db.proposals16||[]).map(p=>p.approved).filter(r=>r?.night17);
 for(const r of [...(db.runs15||[]),...handoffs]){
  const order=orders.get(r.orderId);
  const rehearsal=simulated||r.demo||r.simulated||r.training16||r.events.some(e=>['demo','simulation'].includes(e.source));
  const current=!rehearsal&&r.date===today&&(r.launchedAt16?at>=r.launchedAt16:r.live||r.events.length>0);
  const baseJobs=new Map((r.baseline||[]).map(j=>[j.id,j])),byJob=new Map();
  for(const e of r.events){
   if(e.scope&&e.scope!==r.id)continue;
   if(!byJob.has(e.jobId))byJob.set(e.jobId,[]);
   byJob.get(e.jobId).push(e)
  }
  const run={r,order,ref:rvKey17(r.id),rehearsal};
  const signal=(visit,key,minute,title,text,priority='warn',pid='',event=null)=>{
   const id=rvKey17(r.id,visit.j?.id||'',...key),stored=prefs.entries[id];
   const status=Object.hasOwn(rvLabels17,stored?.status)?stored.status:'new';
   items.push({visit,id,minute,status,title,text,priority,pid,event,at:stored?.at})
  };
  if(Number.isFinite(r.launchedAt16))events.push({visit:run,minute:opMinute15(r.launchedAt16),e:{at:r.launchedAt16},
   eventDate:opDay15(r.launchedAt16),title:'Смена запущена',text:dt(r.date)+' · выездов по плану '+baseJobs.size});
  const byId=new Map();
  for(const j of r.approved16?[]:r.jobs){
   const log=byJob.get(j.id)||[],base=baseJobs.get(j.id)||j.baseline||j;
   const timings=rvTimings17(j,base,log);
   const visit={...run,j,base,ref:rvKey17(r.id,j.id),log,timings};
   visits.push(visit);byId.set(j.id,visit);
   for(const e of log){
    const ev=rvEvent17(e,r,j,base,timings),type=e.type;
    events.push({...ev,visit,e,minute:e.minute,pid:e.personId});
    if(type==='issue'){
     const full=j.state==='issue'&&e===log.filter(q=>q.type==='issue').at(-1);
     if(full){ev.text='Весь выезд отменён. '+ev.text;events.at(-1).text=ev.text}
     signal(visit,['issue',e.id],e.minute,e.moved<e.free?'Нужна замена':full?'Сбой · площадка недоступна':'Перенос устройств',ev.text,full||e.moved<e.free?'bad':'warn',e.personId,e)
    }else if(ev.missed||ev.delay&&!rehearsal||e.adjusted15?.length){
     const what=ev.missed?'Недобор '+hr7(ev.missed):ev.delay&&!rehearsal?ev.title+' позже плана на '+ev.delay+' мин':'Изменился график';
     signal(visit,[type,e.personId],e.minute,what,ev.text||'План '+rvClock17(ev.expected)+' · факт '+rvClock17(e.minute),ev.missed?'bad':'warn',e.personId,e)
    }
   }
   if(opDone15(j))continue;
   const checks=current&&order?.plan&&j.state==='planned'?opBlocked15(order,r,j):j.blockers||[];
   if(checks.length)signal(visit,['blocked',...checks],j.start,'Выезд заблокирован',checks.join(' · '),'bad');
   const threshold=r.cfg?.late16??15;
   if(!current||threshold<=0||checks.length)continue;
   // Only the next missing milestone per person. Never infer a missed mark
   // on a future run, a preview, or from the wall clock in training.
   for(const [index,leg] of timings.legs.entries()){
    // Once the lead starts recording, the missing personal marks are
    // grouped into one review for each affected assistant.
    if(r.setup25&&index&&Number.isInteger(timings.start))continue;
    let type='',expected;
    if(!Number.isInteger(leg.depart)){type='depart';expected=leg.p.depart}
    else if(!Number.isInteger(leg.arrive)){type='arrive';expected=leg.p.arrive}
    else if(!index&&(Number.isInteger(timings.start)||timings.legs.every(x=>Number.isInteger(x.arrive)))){
     // A late individual setup already has its own actionable alert.
     if(r.setup25&&!Number.isInteger(timings.start)&&!Number.isInteger(leg.setup25.end))continue;
     if(!Number.isInteger(timings.start)){type='start';expected=j.start}
     else if(!Number.isInteger(timings.done)){type='done';expected=j.end}
    }
    if(type&&Number.isInteger(expected)&&now-expected>=threshold){
     signal(visit,[type,leg.p.personId],expected+threshold,'Нет отметки «'+opLabels15[type]+'»',
      'По графику '+rvClock17(expected)+' · прошло '+(now-expected)+' мин. Уточните статус у оператора.','bad',leg.p.personId)
    }
   }
  }
  for(const e of Array.isArray(r.rejected15)?r.rejected15:[]){
   if(!e?.id)continue;
   const visit=byId.get(e.jobId)||run;
   const title='Отметка Telegram отклонена',minute=Number.isFinite(e.at)?opMinute15(e.at):null;
   signal(visit,['reject',e.id],minute,title,String(e.reason||'Проверьте последовательность событий.'),'bad',e.personId,e);
   events.push({visit,pid:e.personId,minute,e:{...e,source:'telegram'},title,text:e.reason})
  }
  const night=r.night17;
  if(night&&Array.isArray(night.operators)&&Number.isFinite(night.at)){
   for(const entry of night.operators){
    if(!entry?.personId)continue;
    const pid=entry.personId,minute=opMinute15(night.at),visit={...run,personId:pid};
    const result={sent:'Отправлено',failed:'Ошибка отправки',pending:'В очереди',unpaired:'Telegram не привязан',sample:'Учебный пример',withdrawn:'Маршрут отозван'}[entry.status]||'Статус неизвестен';
    const text=(night.revoking?'Отзыв маршрута · ':'Вечерний бриф · ')+result;
    events.push({visit,pid,minute,e:{source:night.training?'demo':'telegram',at:night.at},title:text,text:'Выезд '+dt(r.date),eventDate:opDay15(night.at)});
    if(['failed','unpaired'].includes(entry.status))signal(visit,['night',pid,entry.status],minute,text,'Проверьте привязку сотрудника и повторите отправку.','bad',pid)
   }
  }
  const error=typeof opSyncErrors15!=='undefined'&&opSyncErrors15.get(r.id);
  if(error)signal(run,['sync',r.rev||0],null,'Проверьте связь с Telegram',error,'bad')
 }
 rvAugment22({items,events,visits,prefs},at);
 const recent=(a,b)=>(b.eventDate||b.visit.r.date).localeCompare(a.eventDate||a.visit.r.date)||(b.minute??1440)-(a.minute??1440);
 items.sort((a,b)=>+(a.status==='resolved')-+(b.status==='resolved')||recent(a,b));
 events.sort(recent);
 visits.sort((a,b)=>b.r.date.localeCompare(a.r.date)||a.j.start-b.j.start);
 return {items,events,visits,prefs,today}
}
function reviewsCount17(feed=rvFeed17()){return feed.items.filter(x=>x.status==='new').length}
const rvSupported17=()=>typeof Notification==='function'&&typeof Notification.requestPermission==='function';
const rvEnabled17=store=>!!store.enabled&&rvSupported17()&&Notification.permission==='granted';
function rvNotify17(feed){
 const {prefs,items}=feed;
 if(!rvEnabled17(prefs))return;
 const fresh=items.filter(x=>x.status==='new'&&!prefs.entries[x.id]?.sent&&(!prefs.critical||x.priority==='bad'));
 if(!fresh.length)return;
 try{
  const first=fresh.find(x=>x.priority==='bad')||fresh[0];
  // No operator, venue or customer names on a locked screen.
  const notice=new Notification((first.visit.rehearsal?'Пример смены · ':'')+'Reviews · '+count(fresh.length,'новый сигнал','новых сигнала','новых сигналов'),
   {body:(first.priority==='bad'?'Критическое отклонение':'Изменение в смене')+' · '+dt(first.visit.r.date)+' · '+shiftLabel18(first.visit.r)+'\nОткрыть центр контроля',tag:'egox-reviews-'+prefs.scope,silent:true});
  notice.onclick=()=>{window.focus?.();notice.close?.();if(prefs.scope===rvScope17())act('rv17Open',first.id)};
  for(const item of fresh)prefs.entries[item.id]={...prefs.entries[item.id],status:'new',sent:true,at:Date.now()};
  rvSave17(prefs)
 }catch{
  prefs.enabled=false;rvError17='Системные уведомления недоступны. Сигналы остаются в Reviews.';rvSave17(prefs)
 }
}
async function rvToggle17(){
 const prefs=rvPrefs17();rvError17='';
 if(rvEnabled17(prefs)){prefs.enabled=false;rvSave17(prefs);reviewsPulse17(true);return}
 if(!rvSupported17())return;
 try{
  if(Notification.permission!=='granted')await Notification.requestPermission();
  if(Notification.permission==='granted'){
   prefs.enabled=true;
   // Opting in must not generate a storm of historic alerts.
   for(const x of rvFeed17().items)prefs.entries[x.id]={...prefs.entries[x.id],sent:true,at:Date.now()};
   rvSave17(prefs)
  }else rvError17='Уведомления не разрешены. Измените разрешение в настройках браузера.'
 }catch{rvError17='Не удалось включить уведомления в этом браузере.'}
 reviewsPulse17(true)
}
const rvPageFeed17=()=>f.demoReview17?withDemo15(()=>rvFeed17()):rvFeed17();
const rvWho17=(v,pid)=>v.j?.crew.find(p=>p.personId===pid)?.name||db.people?.find(p=>p.id===pid)?.name||'Оператор';
function rvFits17(v,pid,type){
 if(['start','photo','done','issue'].includes(type))pid='';
 return (!f.reviewDate17||v.r.date===f.reviewDate17)&&(!f.rvOrder17||v.r.orderId===f.rvOrder17)&&(!f.rvShift18||shiftNo18(v.r)===+f.rvShift18)&&
 (!f.rvSite17||v.j?.siteId===f.rvSite17)&&(!f.rvState17||v.j?.state===f.rvState17)&&
 (!f.rvPerson17||(pid?pid===f.rvPerson17:v.j?.crew.some(p=>p.personId===f.rvPerson17)||v.personId===f.rvPerson17))
}
function rvOpen17(v,label='Открыть'){
 return btn('rv17Route',v.ref,label+ico('arrow-up-right',13),'txt link','Открыть '+(v.j?v.j.name:'смену'))
}
function rvRef17(v,pid){
 return esc([v.order?.name||'Заказ',journalShift18(v.r),v.j?.name,pid?rvWho17(v,pid):v.j?.crew.map(p=>p.name).join(', ')].filter(Boolean).join(' · '))
}
function rvTransaction17(x){
 const {visit:v,e}=x;
 const stamp=Number.isInteger(x.expected)?'План '+rvClock17(x.expected):'';
 const delta=Number.isInteger(x.expected)?x.minute-x.expected:null;
 const source=({manual:'Вручную',telegram:'Telegram',demo:'Учебная отметка'})[e.source]||'Система';
 return '<article class="rvEntry17 event"><div class="rvWhen17"><span>'+dt(x.eventDate||v.r.date)+'</span><b>'+rvClock17(x.minute)+'</b></div>'+
 '<div class="rvEntryBody17"><h3>'+esc(x.title)+'<small>'+esc(source)+'</small></h3>'+
 '<small>'+rvRef17(v,x.pid)+'</small>'+(x.text?'<p>'+esc(x.text)+'</p>':'')+'</div>'+
 '<div class="rvDelta17">'+stamp+(delta!==null?'<small class="'+(delta>0?'rvLate17':'')+'">'+(delta>0?'+':'')+delta+' мин</small>':'')+'</div>'+
 rvOpen17(v,e.photo&&!v.rehearsal?'К фото':'Открыть')+'</article>'
}
function rvVisit17(v){
 const {j,timings:t}=v;
 const planFact=(label,plan,actual)=>{
  const gap=Number.isInteger(actual)&&Number.isInteger(plan)?actual-plan:null;
  return '<div><small>'+label+'</small><b>'+rvClock17(plan)+' → '+rvClock17(actual)+'</b>'+
   (gap!==null?'<small class="'+(gap>0?'rvLate17':'')+'">'+(gap>0?'+':'')+gap+' мин</small>':'')+'</div>'
 };
 const duration=(label,plan,actual,detail='')=>'<div><small>'+label+'</small><b>'+((plan??'—')+' → '+(actual??'—'))+' мин</b>'+(detail?'<small>'+detail+'</small>':'')+'</div>';
 const speed=l=>l.road>0&&l.p.km>0?number(Math.round(l.p.km*60/l.road))+' км/ч':'—';
 const legs=t.legs.filter(l=>!f.rvPerson17||l.p.personId===f.rvPerson17);
 return '<section class="rvVisit17"><div class="rvRow17"><b translate="no">'+esc(j.name)+'</b><span class="rvTag17">'+esc(opStates15[j.state])+'</span>'+
 '<small>'+dt(v.r.date)+' · '+esc(v.order?.name)+' · '+journalShift18(v.r)+' · '+esc(j.process)+'</small><span class="spacer"></span>'+rvOpen17(v,'Выезд')+'</div>'+
 legs.map(l=>'<div class="rvGrid17"><div><b>'+esc(l.p.name)+'</b><small>'+esc(l.p.from)+' → '+esc(j.name)+'</small></div>'+
 planFact('Выезд',l.original.depart,l.depart)+planFact('Прибытие',l.original.arrive,l.arrive)+duration('Дорога',l.plan,l.road,v.r.setup25?speed(l):'')+
 (v.r.setup25?duration('Личная настройка',t.setupPlan,l.setup25.minutes):
 '<div><small>Расчётная скорость</small><b>'+speed(l)+'</b></div>')+'</div>').join('')+
 '<div class="rvGrid17 shared"><div><b>Бригада · '+j.devices+' устр.</b><small>Сбор '+hr7(j.hours)+' → '+(j.state==='done'?hr7(j.actual):'—')+'</small></div>'+
 planFact('Начало записи',v.base.start,t.start)+planFact('Завершение',v.base.end,t.done)+duration('Подготовка бригады',t.setupPlan,t.setup)+
 '<div><small>Минут на устройство</small><b>'+(j.devices&&t.setup!==null?number(hrRound10(t.setup/j.devices)):'—')+'</b></div></div></section>'
}
function reviewsPulse17(force=false){
 if(typeof opDemoDb15!=='undefined'&&db===opDemoDb15)return;
 const feed=rvFeed17();
 rvNotify17(feed);
 for(const dot of $$('[data-rv22-dot]'))dot.hidden=!reviewsCount17(feed);
 for(const node of $$('[data-rv17-count]')){
  const fresh=(f.opDemo||f.demoReview17)?withDemo15(()=>reviewsCount17()):reviewsCount17(feed);node.textContent=String(fresh);node.classList?.toggle('rvNew17',!!fresh)
 }
 if(view!=='planning'||!f.opReviews||fly||$('#confirm12')||$('#rvDialog22'))return;
 const area=$('#reviews17');
 if(!area)return;
 const content=rvContent17(f.demoReview17?rvPageFeed17():feed);
 if(force||rvMark17!==content){
  rvPaint22(area,content,force)
 }
}
function reviewsAction17(a,k,el){
 if(a==='rv17Open'){
  const sample=k==='demo'||!k&&trainingMode16()&&!(db.runs15||[]).length&&!(db.proposals16||[]).some(p=>p.approved?.night17);
  if(sample&&k!=='demo')rvSample22();
  return go('planning',{opReviews:true,demoReview17:sample,rvFocus17:sample?'':k||'',rvPeek22:!!k&&!sample})
 }
 if(view!=='planning'||!f.opReviews)return;
 if(a==='rv17Notify'&&!f.demoReview17)return rvToggle17();
 const feed=rvPageFeed17();
 if(a==='rv17Route'){
  const ref=feed.visits.find(v=>v.ref===k)||[...feed.events,...feed.items].find(x=>x.visit.ref===k)?.visit;
  if(!ref)return;
  return go('planning',{...(f.demoReview17?{opDemo:true}:{orderId:ref.r.orderId,opDate:ref.r.date,opShift18:shiftNo18(ref.r)}),opTab:ref.r.approved16?'night':'fact',opJob:ref.j?.id||''})
 }
 return rvActPage22(a,k,feed)
}

