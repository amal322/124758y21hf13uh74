/* Only explicit publication arms a live scope. A restored backup, an unpaired
   chat or a second browser tab cannot quietly publish assignments. */
const liveScopes15=new Set(),opBusy15=new Set(),opSyncErrors15=new Map();
// Cached only for scopes that the dispatcher explicitly published in this session.
const livePayload18=new WeakMap();
function opPhase15(r,j,pid){
 if(opDone15(j)||j.state==='recording'||pid===j.crew[0].personId)return j.state;
 const e=r.events.filter(e=>e.jobId===j.id&&e.personId===pid);
 return e.some(v=>v.type==='arrive')?'arrived':e.some(v=>v.type==='depart')?'enroute':'planned'
}
// Personal checkpoints do not change the job's shared state. The lead can
// release a crew even if a helper lost contact, leaving that interval open.
function opSetup25(r,j,pid){
 if(!r.setup25)return undefined;
 let stage=0;
 for(const e of r.events)if(e.jobId===j.id&&e.personId===pid){
  if(e.type==='setupEnd')return 2;
  if(e.type==='setupStart')stage=1
 }
 return stage
}
function opNext25(r,j,pid){
 const phase=opPhase15(r,j,pid);
 if(phase==='planned')return 'depart';
 if(phase==='enroute')return 'arrive';
 if(phase==='arrived'&&r.setup25){
  const mark=opSetup25(r,j,pid);
  if(mark<2)return mark===0?'setupStart':'setupEnd'
 }
 if(pid!==j.crew[0].personId)return '';
 return ({arrived:'photo',ready:'start',recording:'done'})[phase]||''
}
function opPrior15(r,j,p){
 return r.jobs.filter(x=>x.id!==j.id&&opActive15(x)&&x.crew.some(q=>q.personId===p.personId&&q.depart<p.depart))
}
// A task belongs to a visit, not to a person's entire day. Keep waitFor local
// to a Telegram scope. Dependencies on other scopes are released by the shared
// dispatcher journal, including when the earlier task was recorded manually.
function opOtherWait18(r,j,p,minute=Infinity){
 const runs=opBookings16().filter(s=>s.date===r.date&&s.id!==r.id);
 let used=0;
 for(const s of runs){
  for(const x of s.jobs){
   if(x.state==='cancelled'||x.neverDeparted)continue;
   const leg=x.crew.find(q=>q.personId===p.personId);
   if(leg&&leg.depart<p.depart){
    const assisted=x.mode==='assisted'||x.mode==='unknown';
    const released=x.state==='issue'||x.state==='done'||(!assisted&&x.state==='recording');
    if(!released){
     const label=orderById7(s.orderId)?.name||'Заказ';
     return label+' · '+shiftLabel18(s)+' · '+x.name+'. '+(s.approved16?'Смена подтверждена. Проверьте предыдущий выезд с диспетчером.':assisted?'Сначала завершите сбор.':'Сначала подтвердите старт записи.')
    }
    const at=x.state==='issue'?x.releasedAt:s.events.find(e=>e.jobId===x.id&&e.type===(assisted?'done':'start'))?.minute;
    if(Number.isFinite(at)){
     const handoff=leg.handoff18?.by===p.depart?leg.handoff18.min:0;
     if(at+handoff>minute)return 'Предыдущий выезд и переезд до точки отправления ещё не завершены.'
    }
   }
   // Non-overlapping shifts may plan the same devices. At dispatch the
   // earlier shift must actually release them, or leave enough spare units.
   if(s.cfg.end>r.cfg.start)continue;
   if(opDone15(x)){
    // When facts are entered retrospectively the release must have happened
    // by the requested timestamp, not merely by the time we received it.
    const at=x.state==='issue'?x.releasedAt:s.events.find(e=>e.jobId===x.id&&e.type==='done')?.minute;
    if(!(at>minute))continue
   }
   if(x.siteId===j.siteId)return 'На площадке «'+x.name+'» ещё идёт предыдущая смена.';
   used+=x.state==='issue'?x.originalDevices||0:x.devices
  }
 }
 if(used){
  // Count once per visit. Honour planned departure order for the remaining
  // units too, so two operators cannot both see the same free equipment.
  let required=j.devices;
  const rank=(s,x)=>[Math.min(...x.crew.map(c=>c.depart)),s.id,x.id];
  const [at,scope,job]=rank(r,j);
  for(const s of [r,...runs]){
   if(s.cfg.end<=r.cfg.start||s.cfg.start>=r.cfg.end)continue;
   for(const x of s.jobs){
    if(s===r&&x.id===j.id||opDone15(x))continue;
    const [next,other,ticket]=rank(s,x);
    const before=next<at||next===at&&(other<scope||other===scope&&ticket<job);
    if(before||x.state!=='planned'||s.events.some(e=>e.jobId===x.id&&e.type==='depart'))required+=x.devices
   }
  }
  if(used+required>r.cfg.devices)return 'Дождитесь возврата устройств из предыдущей смены. Не хватает '+(used+required-r.cfg.devices)+' устр.'
 }
 return ''
}
function opWaiting15(r,j,p,minute){
 const prev=opPrior15(r,j,p);
 for(const x of prev){
  const assisted=x.mode==='assisted'||x.mode==='unknown';
  if(x.state!=='done'&&(assisted||x.state!=='recording'))return 'Завершите '+(assisted?'сбор':'настройку')+' на площадке «'+x.name+'».';
  const release=r.events.find(e=>e.jobId===x.id&&e.type===(assisted?'done':'start'));
  if(release&&release.minute>minute)return 'Предыдущий выезд ещё не завершён в это время.'
 }
 return opOtherWait18(r,j,p,minute)
}
function opBookings16(){return typeof capacityRuns16==='function'?capacityRuns16():opRuns15()}
function notice16(r,j){
 const incident=[...r.events].reverse().find(e=>e.jobId===j.id&&e.type==='issue');
 if(!incident)return '';
 const moves=r.jobs.filter(x=>incident.replacements?.includes(x.id));
 const steps=moves.map(x=>{
  const assigned=incident.moves17?.find(p=>p.id===x.id);
  return opClock15(assigned?.depart??x.crew[0].depart)+' · '+x.crew.map(p=>p.name).join(', ')+' → '+x.name+' · '+(assigned?.devices??x.originalDevices??x.devices)+' устр.'+(x.state==='issue'?' · замена отменена':'')
 });
 if(incident.free>incident.moved)steps.push('Без назначения '+(incident.free-incident.moved)+' устр. Свяжитесь с диспетчером.');
 return ['Перенос '+incident.moved+' из '+incident.free+' устр.',...steps].join('\n').slice(0,600)
}
// Uzbek (Latin) copy of the same notice for operators who chose O'zbekcha in the bot.
function noticeUz16(r,j){
 const incident=[...r.events].reverse().find(e=>e.jobId===j.id&&e.type==='issue');
 if(!incident)return '';
 const moves=r.jobs.filter(x=>incident.replacements?.includes(x.id));
 const steps=moves.map(x=>{
  const assigned=incident.moves17?.find(p=>p.id===x.id);
  return opClock15(assigned?.depart??x.crew[0].depart)+' · '+x.crew.map(p=>p.name).join(', ')+' → '+x.name+' · '+(assigned?.devices??x.originalDevices??x.devices)+' ta qurilma'+(x.state==='issue'?' · almashtirish bekor qilindi':'')
 });
 if(incident.free>incident.moved)steps.push('Biriktirilmagan '+(incident.free-incident.moved)+' ta qurilma. Dispetcher bilan bog\'laning.');
 return [incident.free+' ta qurilmadan '+incident.moved+' tasi ko\'chirildi',...steps].join('\n').slice(0,600)
}
// Uzbek (Latin) task text. The Russian text stays the source for the dispatcher.
function opTextUz15(o,r,j,p,i,addr){
 const assisted=j.mode==='assisted'||j.mode==='unknown';
 return [o.name+' · '+shiftNo18(r)+'-smena · '+opClock15(r.cfg.start)+'–'+opClock15(r.cfg.end),
  dt(r.date)+' · '+opClock15(p.depart)+' → '+opClock15(p.arrive)+' (Toshkent) · taksi ≈ '+(p.arrive-p.depart)+' daq',
  p.from+' → '+j.name,addr,j.process+' · '+j.devices+' ta qurilma · '+number(j.hours)+' soat',
  'Sozlash '+opClock15(j.start-j.setup)+' dan · yozuv '+opClock15(j.start)+'–'+opClock15(j.end),
  (i?'Yordamchi':'Mas\'ul')+' · '+opClock15(p.free)+' gacha'+(assisted?' · kuzatuv bilan':' · qurilmalarni topshirish'),
  p.handoff18?'Keyin «'+p.handoff18.to+'» ga '+opClock15(p.handoff18.by)+' gacha · yo\'lda ≈ '+p.handoff18.min+' daq':'',
  j.fromJob?'Zaxiradan almashtirish':'',i?'Jo\'nab ketish va yetib kelishni tasdiqlang. Yozuvni mas\'ul olib boradi.':'Tayyor joyning yuzlar va shaxsiy ma\'lumotlarsiz rasmini yuboring. Qurilmalarni ishga tushiring va boshlanishni tasdiqlang.'
 ].filter(Boolean).join('\n').slice(0,2600)
}
function opBlocked15(o,r,j){
 const errors=opReadiness15(o,r,j);
 if(opDone15(j)||j.state!=='planned')return errors;
 const prior=opBookings16().filter(s=>s.id!==r.id&&s.date===r.date);
 if(prior.length)errors.push(...scheduleConflicts18(r,prior,j.id));
 if(prior.length&&opRuns15().some(s=>s.id===r.id)){
  const line=o.plan.lines[j.line];
  const pending=[r,...prior.filter(s=>s.orderId===r.orderId&&!s.approved16)].reduce((n,s)=>
   n+s.jobs.reduce((t,x)=>t+(x.line===j.line&&!opDone15(x)?lifeUnits8(x.hours):0),0),0);
  if(pending+lifeUnits8(line.collected)>lifeUnits8(line.target))
   errors.push('Новый факт изменил остаток заказа. Пересчитайте смену перед выездом')
 }
 return uniq(errors)
}
function opPayload15(o,r){
 const tasks=[],blocked=[];
 for(const j of r.jobs){
  const l=findLoc(j.siteId),checks=opBlocked15(o,r,j);
  // If a site loses authorisation the next sync explicitly withdraws it.
  if(checks.length&&j.state!=='recording'){blocked.push(j.name+' · '+checks.join(', '));continue}
  for(const [i,p] of j.crew.entries()){
   const status=opPhase15(r,j,p.personId);
   const addr=l&&[l.city,siteAddress(l)||l.address].filter(Boolean).join(', ');
   const text=[o.name+' · '+shiftLabel18(r)+' · '+opClock15(r.cfg.start)+'–'+opClock15(r.cfg.end),
    dt(r.date)+' · '+opClock15(p.depart)+' → '+opClock15(p.arrive)+' (Ташкент) · такси ≈ '+(p.arrive-p.depart)+' мин',
    p.from+' → '+j.name,addr,j.process+' · '+j.devices+' устр. · '+hr7(j.hours),
    'Настройка с '+opClock15(j.start-j.setup)+' · запись '+opClock15(j.start)+'–'+opClock15(j.end),
    (i?'Помощник':'Старший')+' · до '+opClock15(p.free)+(j.mode==='assisted'||j.mode==='unknown'?' · сопровождение':' · передача устройств'),
    p.handoff18?'Затем до «'+p.handoff18.to+'» к '+opClock15(p.handoff18.by)+' · в пути ≈ '+p.handoff18.min+' мин':'',
    j.fromJob?'Замена из резерва':'',
    r.setup25?'Отметьте выезд и прибытие, затем начало и конец своей настройки. '+(i?'Запись ведёт старший.':'Пришлите фото без лиц и личных данных. Включите запись и подтвердите старт.'):i?'Подтвердите выезд и прибытие. Старший ведёт запись.':'Пришлите фото готовой площадки без лиц и личных данных. Запустите устройства и подтвердите старт.'
   ].filter(Boolean).join('\n').slice(0,2600);
   tasks.push({id:j.id,personId:p.personId,date:r.date,order:o.name,location:j.name,operator:p.name,depart:p.depart,assisted:j.mode==='assisted'||j.mode==='unknown',
    waitFor:opPrior15(r,j,p).filter(x=>x.state!=='done').map(x=>x.id),waitExternal:status==='planned'&&!!opOtherWait18(r,j,p),
    devices:j.devices,hours:j.hours,status,lead:!i,text,textUz:opTextUz15(o,r,j,p,i,addr),...(r.setup25?{setup25:opSetup25(r,j,p.personId)}:{}),...(notice16(r,j)?{notice:notice16(r,j),noticeUz:noticeUz16(r,j)}:{}),...(l?.exact?{lat:l.lat,lng:l.lng}:{})})
  }
 }
 return {scope:r.id,tasks,blocked}
}
function opSyncError15(r,message){
 if(message)opSyncErrors15.set(r.id,message);else opSyncErrors15.delete(r.id);
 const node=$('#opSyncMessage15');if(node?.dataset.key===r.id){node.textContent=message;node.hidden=!message}
}
async function opSend15(o,r,first=false){
 if(!liveScopes15.has(r.id)||!r.live)return false;
 const {tasks,blocked}=opPayload15(o,r);
 try{
  if(first&&(blocked.length||tasks.some(t=>!telegramReady15(t.personId))))throw Error('Проверьте локации и привязку команды.');
  const response=await telegramSend15({scope:r.id,tasks});
  livePayload18.set(r,JSON.stringify(tasks));
  const warnings=[blocked.length?'Приостановлено заданий — '+blocked.length+'. '+blocked[0]:'',response.unpaired.length?'Нет привязки у '+response.unpaired.length+' операторов.':''].filter(Boolean);
  opSyncError15(r,warnings.join(' '));
  if(first)toast('Telegram · в очереди '+response.queued+' · без изменений '+response.unchanged);
  return true
 }catch(e){
  opSyncError15(r,'Обновление не отправлено. '+e.message+' Нажмите «Повторить отправку».');
  return false
 }
}
async function opAvailability18(date){
 for(const r of opRuns15()){
  if(r.date!==date||!r.live||!liveScopes15.has(r.id)||opBusy15.has(r.id))continue;
  const o=orderById7(r.orderId);
  if(!o?.plan||JSON.stringify(opPayload15(o,r).tasks)===livePayload18.get(r))continue;
  await opSend15(o,r);opRefresh15(r)
 }
}
async function opPublish15(o,r,stop=false){
 if(typeof isTraining16==='function'&&isTraining16()||r.approved16)return false;
 if(opBusy15.has(r.id)||opSaved15(o,r.date,shiftNo18(r))!==r)return;
 opBusy15.add(r.id);
 try{
  if(stop){
   if(telegramReady15())await telegramSend15({scope:r.id,tasks:[]});
   r.live=false;liveScopes15.delete(r.id);livePayload18.delete(r);opSyncError15(r,'');
   orderCommit7(o,'Отправка смены остановлена',dt(r.date)+' · '+shiftLabel18(r))
  }else{
   if(!telegramReady15()||r.date!==day()||!storable)throw Error('Нужны сегодняшняя смена, подключённый бот и доступное хранилище.');
   const previousLive=r.live;r.live=true;liveScopes15.add(r.id);
   if(await opSend15(o,r,true)){
    orderCommit7(o,'Публикация смены в Telegram',dt(r.date)+' · '+shiftLabel18(r)+' · '+r.jobs.length+' выездов')
   }else if(!previousLive){r.live=false;liveScopes15.delete(r.id)}
  }
 }catch(e){opSyncError15(r,e.message)}
 finally{opBusy15.delete(r.id);opRefresh15(r);if(typeof reviewsPulse17==='function')reviewsPulse17()}
}
function opEventError15(r,j,e){
 if(!j||r.id!==e.scope||!opTypes15.includes(e.type)||!opId15(e.id)||!Number.isFinite(e.at)||!Number.isInteger(e.minute)||e.minute<0||e.minute>=1440)return 'Отметка не соответствует смене.';
 if(opDone15(j))return 'Выезд уже завершён.';
 if(!j.crew.some(p=>p.personId===e.personId))return 'Оператора нет в задании.';
 const last=r.events.filter(v=>v.jobId===j.id&&v.personId===e.personId).at(-1);
 if(last&&last.minute>e.minute)return 'Время раньше предыдущей отметки.';
 if(e.personId!==j.crew[0].personId&&!['depart','arrive'].includes(e.type)&&!opIsSetup25(e.type))return 'Событие отмечает старший оператор.';
 const phase=opPhase15(r,j,e.personId);
 if(e.type==='depart'){
  const waiting=opWaiting15(r,j,j.crew.find(p=>p.personId===e.personId),e.minute);
  if(waiting)return waiting
 }
 if(e.type==='issue')return phase==='recording'||!Number.isInteger(e.free)||e.free<=0||e.free>j.devices?'Проверьте число свободных устройств.':'';
 if(e.type!==opNext25(r,j,e.personId))return 'Сначала завершите предыдущий этап.';
 if(e.type==='start'&&r.setup25&&r.events.some(v=>v.jobId===j.id&&v.minute>e.minute))return 'Старт записи раньше отметок бригады. Проверьте время.';
 if(e.type==='photo'&&!e.photo)return 'Прикрепите фото площадки.';
 if(e.type==='start'&&!r.events.some(v=>v.jobId===j.id&&v.type==='photo'&&v.photo))return 'Сначала подтвердите настройку фотографией.';
 if(e.type==='done'&&(!lifeNumber8(e.hours)||e.hours>j.hours))return 'Факт должен быть в пределах задания.';
 return ''
}
function opReplacements15(o,r,j,e){
 const results=[],seen=new Set();
 const noMove=reason=>[{jobs:[],devices:0,hours:0,alerts:[reason]}];
 if(e.free===j.devices&&j.state==='enroute')return noMove('Нельзя определить, где находятся устройства в пути. Уточните точку встречи с оператором.');
 if(opBlocked15(o,r,j).length)return noMove('Проверьте данные выезда перед переносом.');
 const projected=opIncidentProjection15(r,j,e,opBookings16());
 r={...r,jobs:projected.jobs};j=r.jobs.find(x=>x.id===j.id);
 // Generate alternatives locally; the model receives ordinal choices, not
 // human names, addresses, Telegram identifiers or client requirements.
 for(const k of ['',...j.reserves.map(b=>b.siteId)]){
  const v=reroute15(o,r,j,e.free,e.minute,opBookings16(),k);
  const key=JSON.stringify(v.jobs.map(x=>[x.siteId,x.devices,x.crew.map(p=>p.personId)]));
  if(seen.has(key))continue;
  results.push(v);seen.add(key)
 }
 return results.sort((a,b)=>(b.devices||0)-(a.devices||0)||b.hours-a.hours)
}
async function opResolve15(o,r,j,e){
 const routes=opReplacements15(o,r,j,e);
 const option=v=>{
  const c=cost15({...r,jobs:v.jobs,events:[]});
  return {devices:v.devices,hours:v.hours,km:c.km,start:Math.min(...v.jobs.map(x=>x.start)),cost:c.total}
 };
 const candidates=routes.filter(v=>v.jobs.length&&v.devices===routes[0].devices&&!v.jobs.some(x=>x.blockers.length));
 const simple={route:candidates[0]||routes[0],by:'Правила'};
 if(r.cfg.aiRoutes16===0||typeof isTraining16==='function'&&isTraining16()||!candidates.length||!integr8.llm||!r.live||!liveScopes15.has(r.id))return simple;
 let timer;
 try{
  const {result:answer}=await Promise.race([api8('assist',{kind:'dispatch',routes:candidates.map(option)}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),9000)})]);
  const alt=candidates[+answer.choice-1];
  if(!alt)throw Error('invalid');
  return {route:alt,by:'LLM',reason:String(answer.reason||'').slice(0,330)}
 }catch{return {...simple,by:'Правила · модель недоступна'}}
 finally{clearTimeout(timer)}
}
function opApply15(o,r,e,decision){
 if(r.events.some(v=>v.id===e.id))return;
 const before=new Map(r.jobs.map(x=>[x.id,x.start]));
 let j=r.jobs.find(x=>x.id===e.jobId),error=opEventError15(r,j,e);
 if(error)throw Error(error);
 if(opIsSetup25(e.type)){
  // An individual may finish before the team. Only the shared photo and
  // recording markers drive release times, route changes and order totals.
  r.events.push(e);r.rev=(r.rev||0)+1;return
 }
 const lead=e.personId===j.crew[0].personId;
 const leg=j.crew.find(p=>p.personId===e.personId),original=r.baseline.find(v=>v.id===j.id)||j;
 const scheduled=original.crew.find(p=>p.personId===e.personId)||leg;
 const expected=({depart:scheduled.depart,arrive:scheduled.arrive,start:original.start,done:original.end})[e.type];
 const late=r.cfg.late16??15;
 if(late>0&&e.minute-expected>=late){
  e.delay16=e.minute-expected;
  r.alerts=uniq([...r.alerts,leg.name+' · '+j.name+' · '+opLabels15[e.type]+' позже плана на '+e.delay16+' мин.'])
 }
 if(e.type==='issue'){
  const pick=decision||{route:opReplacements15(o,r,j,e)[0],by:'Правила'};
  const {route}=pick;
  const projected=opIncidentProjection15(r,j,e,opBookings16());
  r.jobs=projected.jobs;r.alerts=uniq([...r.alerts,...projected.alerts]);
  j=r.jobs.find(x=>x.id===e.jobId);
  const remain=j.devices-e.free;
  j.originalHours??=j.hours;j.originalDevices??=j.devices;
  j.hours=Math.round(lifeUnits8(j.hours)*remain/j.devices)/100;j.devices=remain;
  if(!remain){
   j.neverDeparted=j.state==='planned'&&!r.events.some(v=>v.jobId===j.id&&v.type==='depart');
   j.state='issue';j.releasedAt=e.minute
  }
  const used=new Set(route.jobs.map(v=>v.siteId));
  j.reserves=j.reserves.filter(b=>!used.has(b.siteId));
  e.by=pick.by;e.reason=pick.reason||'';e.moved=route.jobs.reduce((n,x)=>n+x.devices,0);
  e.replacements=route.jobs.map(v=>v.id);
  e.moves17=route.jobs.map(v=>({id:v.id,devices:v.devices,hours:v.hours,name:v.name,crew:v.crew.map(p=>p.name),depart:v.crew[0].depart}));
  if(j.neverDeparted&&typeof rebaseJobs15==='function'){
   const adjusted=rebaseJobs15(r,j);r.jobs=adjusted.jobs;r.alerts=uniq([...r.alerts,...adjusted.alerts])
  }
  r.jobs.push(...route.jobs);
  flagIncident17(o,r,j,e);
  r.alerts=uniq([...r.alerts,...route.alerts.filter(t=>!t.startsWith('В других заданиях')), ...(e.free>e.moved?['Не удалось разместить '+(e.free-e.moved)+' устр. · '+j.name]:[])]);
 }else{
  if(lead)j.state=({depart:'enroute',arrive:'arrived',photo:'ready',start:'recording',done:'done'})[e.type];
  if(e.type==='done'){
   const line=o.plan.lines[j.line],sum=(lifeUnits8(line.collected)+lifeUnits8(e.hours))/100;
   if(!lifeNumber8(sum))throw Error('Превышен предел часов заказа.');
   j.actual=e.hours;line.collected=sum;
   if(e.hours<j.hours)r.alerts=uniq([...r.alerts,j.name+' · недобор '+hr7((lifeUnits8(j.hours)-lifeUnits8(e.hours))/100)+' учтён в остатке заказа.'])
  }
  const shifted=delayJobs15(r,j,e.minute,e.type,opBookings16(),e.personId);
  r.jobs=shifted.jobs;r.alerts=uniq([...r.alerts,...shifted.alerts])
 }
 const changes=r.jobs.filter(x=>before.has(x.id)&&before.get(x.id)!==x.start).map(x=>({id:x.id,from:before.get(x.id),to:x.start}));
 if(changes.length)e.adjusted15=changes;
 r.events.push(e);r.rev=(r.rev||0)+1;
 opRecount15(r)
}
function opRefresh15(r){
 if(view==='planning'&&f.orderId===r.orderId&&(!f.opDate||f.opDate===r.date)&&(!f.opShift18||+f.opShift18===shiftNo18(r))&&!fly){
  // Do not destroy a dispatcher's partially filled incident, shift or
  // acceptance form when a different operator reports a new event.
  if($('#op15Dirty')||$('#opCfg15')||['scenario','project'].includes(f.opTab)||$('#confirm12')){
   const note=$('#op15Refresh');if(note)note.hidden=false;return
  }
  render()
 }else if(view==='planning'&&f.opHistory&&!fly)render();
 else if(view==='people'&&(f.hrKpi||f.hrSchedule18||f.hrPay20)&&!f.personId&&!f.hrNew&&!fly&&!$('#pyModal21')){
  const q=document.activeElement?.id==='pySearch21'?document.activeElement:null,at=q?.selectionStart;render();
  if(q){const n=$('#pySearch21');n?.focus();n?.setSelectionRange(at,at)}
 }
}
async function opRecord15(event){
 const r=opRuns15().find(x=>x.id===event.scope);
 if(!r)return false;
 if(r.events.some(x=>x.id===event.id)){if(!storable)persist();return storable}
 const o=orderById7(r.orderId),j=r.jobs.find(x=>x.id===event.jobId);
 const remote=event.source==='telegram';
 if(!o?.plan||opBusy15.has(r.id)||remote&&!r.live)return false;
 const e={...event,minute:event.minute??opMinute15(event.at)};
 const invalid=opEventError15(r,j,e)||(remote&&opDay15(e.at)!==r.date?'Дата отметки не совпадает со сменой.':'')||
  (['depart','start'].includes(e.type)&&opBlocked15(o,r,j).length?'Условия выезда изменились. Требуется проверка.':'');
 if(invalid){
  if(!remote){toast(invalid);return false}
  // Preserve a rejected event in the shift audit rather than let it starve
  // the remaining operators' updates. Only ACK after the audit is persisted.
  if(!opId15(e.id))return false;
  if(!r.rejected15?.some(v=>v.id===e.id)){
   (r.rejected15??=[]).push({id:e.id,at:e.at,reason:invalid,jobId:e.jobId,personId:e.personId,type:e.type});
   r.alerts=uniq([...r.alerts,(j?.name||'Telegram')+' · '+opClock15(e.minute)+' · '+(opLabels15[e.type]||'Отметка')+' не учтена. '+invalid]);
   orderCommit7(o,'Отклонена отметка Telegram',invalid);opRefresh15(r)
  }else if(!storable)persist();
  return storable
 }
 if(!remote&&r.date>day()&&!(typeof isTraining16==='function'&&isTraining16())){toast('Проверьте дату выезда.');return false}
 opBusy15.add(r.id);
 try{
  const snapshot=JSON.stringify([r,o,db.people,db.locs,opBookings16()]);
  const decision=e.type==='issue'?await opResolve15(o,r,j,e):null;
  if(snapshot!==JSON.stringify([r,o,db.people,db.locs,opBookings16()]))throw Error('Данные изменились. Повторите отметку.');
  opApply15(o,r,e,decision);
  opDraft15=null;
  orderCommit7(o,opLabels15[e.type]+' · '+j.name,dt(r.date)+' · '+shiftLabel18(r)+' · '+opClock15(e.minute)+(e.type==='done'?' · '+hr7(e.hours):e.type==='issue'?' · свободно '+e.free+' · перенесено '+e.moved+' · '+e.by:''));
  if(!storable)throw Error('Не удалось сохранить данные. Скачайте резервную копию.');
  if(r.live&&liveScopes15.has(r.id))await opSend15(o,r);
  await opAvailability18(r.date);
  if(['done','issue'].includes(e.type)&&typeof adviceMaybe15==='function')adviceMaybe15();
  return true
 }catch(err){opSyncError15(r,err.message);return false}
 finally{opBusy15.delete(r.id);opRefresh15(r);if(typeof reviewsPulse17==='function')reviewsPulse17()}
}
async function telegramEvent15(e){
 if(!e||!Number.isFinite(e.at))return false;
 return opRecord15({...e,source:'telegram',minute:opMinute15(e.at)})
}
// Manual proof belongs to the local service or the standalone browser. JSON exports omit the image bytes.
function opProof15(key,file=null){
 return onServer23?photoStore23(key,file):legacyProof23(key,file)
}
function legacyProof23(key,file=null){
 return new Promise((ok,fail)=>{
  if(!window.indexedDB)return fail(Error('Для фото нужен доступ к хранилищу браузера.'));
  const open=window.indexedDB.open('egox.operator.proof',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('proof');
  open.onerror=()=>fail(Error('Хранилище фото недоступно.'));
  open.onsuccess=()=>{
   const d=open.result,tx=d.transaction('proof',file?'readwrite':'readonly'),box=tx.objectStore('proof');
   const req=file?box.put(file,key):box.get(key);
   tx.oncomplete=()=>{d.close();ok(req.result)};
   tx.onabort=()=>{d.close();fail(Error('Ошибка чтения или сохранения фото.'))}
  }
 })
}

