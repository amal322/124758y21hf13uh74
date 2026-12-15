// Project a same-day rescue without editing the original assignment. Credit
// only freed devices, never reassign the unavailable site or silently fall back
// to an unreviewed venue. A different driver must pass the source to pick up.
function reroute15(o,run,job,free,minute,prior=[],preferredId=''){
 const fail=(note,u=0)=>({jobs:[],alerts:[note],target:u/100,hours:0,unfilled:u/100,devices:0,available:0});
 const current=run.jobs.find(j=>j.id===job.id);
 if(!Number.isInteger(free)||free<1||free>job.devices||!Number.isInteger(minute)||minute<0||minute>1440||
  run.orderId!==o.id||!current||current.siteId!==job.siteId||current.line!==job.line||current.process!==job.process||
  current.devices!==job.devices||current.hours!==job.hours||
  [job.state,current.state].some(s=>['done','cancelled','issue','recording'].includes(s)))
  return fail('Перенос недоступен. Сверьте время, статус задания и число свободных устройств.');
 const remain=job.devices-free;
 const units=lifeUnits8(job.hours)-Math.round(lifeUnits8(job.hours)*remain/job.devices);
 const neverDeparted=job.state==='planned'&&!(run.events||[]).some(e=>e.jobId===job.id&&['depart','arrive','photo','start'].includes(e.type));
 const original=findLoc(job.siteId);
 const pickup=neverDeparted?null:original;
 const other=prior.filter(r=>r!==run&&(!run.id||r.id!==run.id)&&!(r.orderId===run.orderId&&r.date===run.date&&r.jobs.some(j=>j.id===job.id)));
 const held=new Set([...other,run].filter(r=>r.date===run.date&&shiftsOverlap18(r.cfg,run.cfg)).flatMap(r=>r.jobs.filter(j=>j.id!==job.id&&!['done','issue','cancelled'].includes(j.state)).flatMap(j=>j.reserves.map(x=>x.siteId))));
 const allowed=current.reserves.map(x=>x.siteId).filter(id=>id!==job.siteId&&!held.has(id)&&findLoc(id)?.status==='yellow'&&findLoc(id)?.country===original?.country);
 if(!allowed.length||!original)return fail('В резерве нет доступных площадок для этого процесса.',units);
 if(minute>=run.cfg.end)return fail('Смена уже закончилась.',units);
 const replacement=remain?{...current,
  devices:remain,hours:(lifeUnits8(job.hours)-units)/100
 }:{...job,state:'issue',releasedAt:minute,neverDeparted};
 const visible={...run,jobs:run.jobs.map(j=>j.id===job.id?replacement:j)};
 const opts={allowed,tree17:current.reserves,devices:free,after:minute,line:job.line,units,pickup,fromJob:job.id,source16:current,pickup16:original,preferredId,realOnly:true};
 const choice=dispatch15(o,run.date,run.cfg,db.people,[...other,visible],opts);
 if(!choice.jobs.length)choice.alerts.unshift('Нет подходящего резерва с учётом остатка, операторов и времени выезда.');
 else if(choice.devices<free)choice.alerts.unshift('Без назначения осталось устройств — '+(free-choice.devices)+'.');
 return choice
}
// If some devices still stay, the lead and assistants must finish the
// original setup. Project this delay before seeking another driver, then
// apply the same projection when committing the incident to the journal.
function opIncidentProjection15(run,job,event,externalRuns=[]){
 const phase={planned:'depart',enroute:'arrive',arrived:'arrive',ready:'photo'}[job?.state];
 if(!phase||event?.type!=='issue'||!Number.isInteger(event.free)||event.free<1||event.free>=job.devices)
  return {jobs:clone(run.jobs),alerts:[]};
 return delayJobs15(run,job,event.minute,phase,externalRuns,event.personId)
}
// Move only downstream work. Preserve published baselines for plan vs fact
// and HR. Stop at a previously dispatched stop or the shift/venue boundary.
// Existing assignments belonging to another run are never silently edited.
function delayJobs15(run,job,minute,type,prior=[],personId=''){
 const jobs=clone(run.jobs),alert=new Set();
 const source=jobs.find(j=>j.id===job.id);
 const output=()=>({jobs,alerts:[...alert]});
 if(!source||!Number.isInteger(minute)||minute<0||minute>1440)return output();
 const leg=source.crew.find(p=>p.personId===personId)||source.crew[0];
 const supervised=j=>j.mode==='assisted'||j.mode==='unknown';
 const expected={depart:leg.depart,arrive:leg.arrive,photo:source.start,start:source.start,done:source.end}[type];
 if(!Number.isFinite(expected)||minute<=expected||type==='done'&&!supervised(source))return output();
 const delay=minute-expected;
 const pending=new Map();
 // Actuals may come from several operators on the same ticket. Retain the
 // latest implied release once instead of stacking each confirmation delay.
 const released=(p,offset)=>Math.max(p.free+offset,p.projectedFree??0)+(p.handoff18?.min||0);
 const moveReturn=p=>{
  const h=p.handoff18;
  if(!h)return;
  h.at=p.projectedFree??p.free;h.end=h.at+h.min;
  if(h.end>h.by)alert.add(p.name+' · оператор не успеет к следующему выезду в '+opClock15(h.by)+'.')
 };
 for(const p of source.crew){
  p.projectedFree=Math.max(p.projectedFree??p.free,p.free+delay);
  moveReturn(p)
 }
 if(source.end+delay>Math.min(run.cfg.end,source.close??1440))
  alert.add(source.name+' · запись может выйти за часы работы. Уточните доступный объём.');
 const add=(j,delta,blocked=false)=>{
  for(const p of j.crew)pending.set(p.personId,{after:p.free,at:released(p,delta),blocked})
 };
 add(source,delay);
 const external=prior.filter(x=>x.date===run.date&&x.id!==run.id).flatMap(x=>x.jobs)
   .filter(j=>!['cancelled','issue','done'].includes(j.state));
 const mark=(j,reason)=>{
  j.blockers=[...new Set([...(j.blockers||[]),reason])];
  j.issues=[...new Set([...(j.issues||[]),reason])];
  alert.add(j.name+' · '+reason);
 };
 const externalConflict=(crew,offset)=>{
  for(const j of external)for(const leg of j.crew){
   const mine=crew.find(x=>x.personId===leg.personId);
   if(mine&&mine.depart<released(leg,0)&&released(mine,offset)>leg.depart)
    return 'Конфликт со сменой «'+j.name+'»'
  }
  return ''
 };
 const overlap=externalConflict(source.crew,delay);
 if(overlap)alert.add(source.name+' · '+overlap);
 const rows=jobs.filter(j=>j!==source&&!['cancelled','issue','done'].includes(j.state)).sort((a,b)=>a.start-b.start);
 for(const j of rows){
  const dependency=j.crew.some(p=>{
   const prev=pending.get(p.personId);
   return prev?.blocked&&p.depart>=prev.after
  });
  const shift=Math.max(0,...j.crew.map(p=>{
   const prev=pending.get(p.personId);
   return prev&&p.depart>=prev.after?prev.at-p.depart:0
  }));
  if(!shift&&!dependency)continue;
  const end=j.end+shift;
  const departed=j.state!=='planned'||(run.events||[]).some(e=>e.jobId===j.id&&e.type==='depart');
  const reason=departed?'Задание уже в работе. Проверьте пересечение':
   dependency?'Проверьте выезд после изменения предыдущего участка':
   end>Math.min(run.cfg.end,j.close??1440)||Math.max(...j.crew.map(p=>p.free))+shift>(j.staffEnd??1440)?'После задержки не хватает времени на сбор':
   externalConflict(j.crew,shift);
  add(j,shift,!!reason);
  if(reason){mark(j,reason);continue}
  if(!j.baseline)j.baseline={start:j.start,end:j.end,crew:clone(j.crew)};
  for(const p of j.crew){
   p.depart+=shift;p.arrive+=shift;p.free+=shift;moveReturn(p);
  }
  j.start+=shift;j.end+=shift;
  alert.add(j.name+' · выезд позже на '+shift+' мин')
 }
 return output()
}
// The failed visit was removed before departure. Recalculate the *next*
// travel leg from its true origin, keeping the already agreed meeting time.
// A driver must never be moved through a booking that has already begun.
function rebaseJobs15(run,job){
 const jobs=clone(run.jobs),messages=new Set();
 if(!job.neverDeparted||job.state!=='issue')return {jobs,alerts:[]};
 for(const source of job.crew){
  const route=jobs.flatMap(j=>j.crew.filter(p=>p.personId===source.personId&&p.depart>=source.free&&
   j.id!==job.id&&!['cancelled','issue'].includes(j.state)).map(p=>({j,p}))).sort((a,b)=>a.p.depart-b.p.depart);
  if(!route.length)continue;
  const {j,p}=route[0];
  if(p.originId!==job.siteId&&p.from!==job.name)continue;
  const where={lat:source.fromLat,lng:source.fromLng},target=findLoc(j.siteId);
  const via=p.via?findLoc(p.via):null;
  const a=dispatchDistance15(where,via||target,run.cfg),b=via?dispatchDistance15(via,target,run.cfg):{min:0,km:0};
  const depart=p.arrive-a.min-b.min;
  const changed=(run.events||[]).some(e=>e.jobId===j.id&&e.personId===p.personId&&e.type==='depart');
  const reason=changed||j.state!=='planned'?'Выезд уже начат. Сверьте путь с оператором':
   a.unknown||b.unknown||source.unknown?'Уточнить новую точку выезда':
   run.cfg.maxTrip16&&a.min+b.min>run.cfg.maxTrip16?'Новый путь дольше лимита на поездку':
   depart<Math.max(source.depart,job.releasedAt||0)?'Проверьте время выезда после отмены':'';
  if(reason){
   j.blockers=uniq([...j.blockers,reason]);
   j.issues=uniq([...j.issues,reason]);messages.add(j.name+' · '+reason);continue
  }
  if(!j.baseline)j.baseline={start:j.start,end:j.end,crew:clone(j.crew)};
  p.from=source.from+(via?' → '+via.name:'');p.originId=source.originId||'';
  p.fromLat=where.lat;p.fromLng=where.lng;
  p.depart=depart;p.km=Math.round((a.km+b.km)*100)/100;p.unknown=false;
  messages.add(j.name+' · точка выезда обновлена после отмены')
 }
 return {jobs,alerts:[...messages]}
}

