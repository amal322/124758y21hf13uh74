/* Dispatch is a projection. Hours are integer hundredths while scheduling.
   A delivery consumes devices for that shift. An operator can continue after
   setup only if the venue runs the recording. ETAs are estimates, not traffic. */
function geoOK15(p){
 return Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180
}
function routeKm15(a,b){
 if(!geoOK15(a)||!geoOK15(b))return null;
 const rad=Math.PI/180;
 const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lng-b.lng)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))))
}
function dispatchClock15(v){
 if(Number.isInteger(v)&&v>=0&&v<=1440)return v;
 const m=String(v??'').trim().match(/^(\d{1,2})[:.](\d{2})$/);
 if(!m||+m[2]>=60||+m[1]>24||+m[1]===24&&+m[2]!==0)return null;
 return Number(m[1])*60+Number(m[2])
}
function venueWindows15(value){
 const raw=String(value||'').trim();
 if(/^(?:24\s*\/\s*7|круглосуточно|24 часа)$/i.test(raw))return [[0,1440]];
 const ranges=raw.split(/\s*[,;]\s*/).map(row=>row.split(/\s*[-‐‑–—−]\s*/).map(dispatchClock15));
 if(ranges.some(r=>r.length!==2||r.includes(null)||r[0]===r[1]))return [];
 return ranges.flatMap(([a,b])=>b<a?[[0,b],[a,1440]]:[[a,b]]).filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0])
}
// Evaluate the legal scope on the date of the visit. A stale, revoked or
// incomplete document cannot be silently cleared by a green location status.
function dispatchPermit15(l,date){
 const m=l.memo;
 if(m?.state==='declined'||m?.approval==='revoked'||m?.state==='signed'&&
   (m.until&&m.until<date||m.start&&m.start>date||m.signed>date))return 'denied';
 if(m?.approval!=='yes'||m?.state!=='signed'||!m.checked||m.checked>date)return 'review';
 if(permitState(l)==='yes')return 'yes';
 if(permitState(l)==='future'&&!memoCheck(m)&&!memoChanged(l)&&m.checked<=day())return 'yes';
 return 'review'
}
// The confirmed shift freezes these policy values. Legacy shifts continue
// to use their former staffing and reserve rules.
function dispatchQuota15(status,cfg){
 const n=status==='green'?cfg?.greenReserve:cfg?.yellowReserve;
 return Number.isSafeInteger(n)&&n>0?n:status==='green'?1:3
}
function dispatchCrew15(site,cfg){
 const size=siteSize13(site);
 if(!size)return 1;
 const n=cfg?.[site.roomSize+'Crew'];
 if(!Number.isSafeInteger(n)||n<=0)return siteCrew13(site)||1;
 return site.roomSize==='large'&&site.crew>2?Math.max(n,site.crew):n
}
function shiftChoice16(cfg,siteId){
 const rule=cfg?.overrides16?.find(v=>v.siteId===siteId);
 return {priority:rule?.priority||'normal',assigned:rule?.people||[]}
}
function shiftPriority16(c){
 if(c.priority==='high')return c.assigned.length?0:1;
 if(c.priority==='low')return c.assigned.length?5:6;
 return c.assigned.length?2:c.preferred?3:4
}
// An unknown collection mode is budgeted conservatively as supervised.
function mobileMode17(mode){return mode==='high'||mode==='short'}
function dutyKind17(mode){return mobileMode17(mode)?'travel':'onsite'}
function reserveFits16(source,c){
 // A broad client L1 can allow several processes. A substitution must
 // still preserve the exact operation and L2 of the affected ticket.
 if(!source||!source.process||fold(source.process)!==fold(c.p.name))return false;
 if(Number.isInteger(source.l2))return c.p.l2===source.l2;
 const l=findLoc(source.siteId);
 const possible=uniq((l?.processes||[]).filter(p=>fold(p.name)===fold(source.process)).map(p=>p.l2));
 return possible.length===1?possible[0]===c.p.l2:l?.cats?.length===1&&l.cats[0]===c.p.l2
}
// Construct legal and operational alternatives for one requirement. The same
// category match, exclusion list, client shortlist and prices as the order UI.
function dispatchCandidates15(o,index,date,reasons,cfg){
 const r=o.requirements[index],choices=[];
 for(const m of orderMatches(o,r)){
  const {loc:l}=m,permit=dispatchPermit15(l,date);
  const skip=reason=>reasons?.add(reason);
  const choice=shiftChoice16(cfg,l.id);
  if(choice.priority==='exclude'){skip('Исключено диспетчером');continue}
  if(!['green','yellow'].includes(l.status)||!m.direct||m.hit?.kind==='idea'||!l.cats.length)continue;
  if(permit==='denied'){skip('Нет действующего соглашения');continue}
  if(!isRate(m.rate)||!l.cap||m.unavailable){skip('Нет ставки, мест или доступных работников');continue}
  const blockers=[];
  const windows=venueWindows15(l.hours);
  if(permit!=='yes')blockers.push('Проверить юридическое соглашение');
  if(m.hit&&r.l2==null&&new Set(l.cats.filter(k=>!r.l1||TAX[k]?.[0]===r.l1).map(k=>priceFor(l,k))).size>1)
    blockers.push('Уточнить ставку процесса');
  if(!l.exact||!geoOK15(l))blockers.push('Уточнить GPS');
  if(!windows.length)blockers.push('Уточнить часы работы');
  if(!siteCrew13(l))blockers.push('Указать размер помещения');
  let work=m.work.filter(p=>p.workers>0&&p.hours>0&&isRate(priceFor(l,p.l2))&&(o.maxRate==null||priceFor(l,p.l2)<=o.maxRate));
  if(!work.length){
   if(m.work.length){skip('Нет работников по ставке заказа');continue}
   blockers.push('Уточнить работников и часы процесса');
   work=[{name:r.topic||TAX[m.cat]?.[1]||l.task||l.name,l2:m.cat,workers:null}]
  }
  // The same people can work on several operations. Pick one process per
  // venue and shift instead of adding nominal headcounts across processes.
  for(const p of work){
   // The same venue can allow unattended recording for one L2 and
   // require supervision for another. Never share a blocker across L2s.
   const mode=modeKey11(l,p.l2),hours=collection19(l,p.l2)?.hours;
   if(hours===0){skip('Нулевая выработка');continue}
   if(cfg?.minYield16>0&&(hours??(mode==='high'?5:0))<cfg.minYield16){
    skip('Не подтверждён минимум часов на устройство');continue
   }
   const maxHours=hours??(mode==='short'?3:5);
   if(p.workers===null)p.hours=maxHours;
   if(cfg?.minYield16>0&&p.hours<cfg.minYield16){
    skip('Выработка процесса ниже минимума часов на устройство');continue
   }
   const cap=Math.min(l.cap,p.workers??l.cap,cfg?.maxSiteDevices16||Infinity);
   const per=lifeUnits8(Math.min(p.hours,maxHours,o.hoursPerDevice??24,cfg?.maxHours16||24));
   if(!cap||!per)continue;
   // Matching a shared word in two operations is not permission for both.
   // For a category-only order the signed location task can itself be the
   // approved scope. An explicit process query needs its own matching entry.
   const checks=blockers.slice(),issues=[];
   if(mode==='unknown')checks.push('Уточнить класс партнёра');
   if(l.status==='yellow')issues.push('Первый выезд');
   if(hours==null)issues.push('Оценка '+maxHours+' ч/устр.');
   if(permit==='yes'&&!exactProcessScope(l,{kind:'known',text:p.name})&&
    (m.hit||!l.task||!exactProcessScope(l,{kind:'known',text:l.task})))
    checks.push('Сверить процесс с соглашением');
   choices.push({l,mode,rate:priceFor(l,p.l2),p,cap,per,crew:dispatchCrew15(l,cfg),...choice,
    windows:windows.length?windows:[[0,1440]],issues,blockers:checks,index,
    preferred:!!r.preferredIds?.includes(l.id),
    frozen:!!o.plan?.lines[index]?.sites.some(s=>s.id===l.id)})
  }
 }
 return choices
}
function dispatchBlockers15(o,date,job,cfg){
 if(!o?.requirements?.[job.line])return ['Требование заказа изменилось'];
 const x=dispatchCandidates15(o,job.line,date,null,cfg).find(c=>c.l.id===job.siteId&&(!job.process||job.process===c.p.name)&&
   (job.l2==null||job.l2===c.p.l2));
 if(!x)return ['Локация или процесс недоступны по условиям заказа'];
 const errors=[...x.blockers,...job.blockers||[]];
 if(cfg?.greenOnly16&&!job.fromJob&&x.l.status!=='green')errors.push('В основной план разрешены только зелёные площадки');
 if(x.assigned.length&&(x.assigned.length!==job.crew.length||x.assigned.some((k,i)=>k!==job.crew[i].personId)))errors.push('Изменилось назначение операторов');
 if(cfg?.maxTrip16&&job.crew.some(p=>p.arrive-p.depart>cfg.maxTrip16))errors.push('Превышен лимит времени в пути');
 if(job.devices>x.cap||lifeUnits8(job.hours)>x.per*job.devices)errors.push('Изменилась выработка площадки');
 if(x.l.status!==job.status||x.mode!==job.mode||(job.partnerClass&&job.partnerClass!==partnerClass28(x.l,x.p.l2))||x.crew!==job.crew.length||job.rate!==x.rate)errors.push('Изменились данные локации');
 if(!x.windows.some(([a,b])=>a<=job.start-job.setup&&job.end<=b))errors.push('Вне часов площадки');
 if(job.lat!=null&&(x.l.lat!==job.lat||x.l.lng!==job.lng))errors.push('Изменился адрес выезда');
 if(o.plan&&(date<o.plan.start||date>o.plan.end)||o.due&&date>o.due)errors.push('Вне срока заказа');
 return [...new Set(errors)]
}
function dispatchDistance15(a,b,cfg){
 const km=routeKm15(a,b);
 if(km==null)return {km:0,min:15+cfg.buffer,unknown:true};
 const road=km*cfg.factor;
 return {km:Math.round(road*100)/100,min:road===0?0:Math.ceil(road*60/cfg.speed)+cfg.buffer}
}
// Operators occupy actual legs, not entire orders. Sites and equipment are
// allocated for the shift. Two shifts that touch at an endpoint may reuse them.
function shiftsOverlap18(a,b){
 return (a?.start??0)<(b?.end??1440)&&(b?.start??0)<(a?.end??1440)
}
// If a later departure is already booked, do not change its pickup point.
// Budget a return from the new stop to that point before the next departure.
function transit18(origin,leg,destination,cfg){
 const from={lat:leg.fromLat,lng:leg.fromLng};
 const point=geoOK15(from)?from:findLoc(leg.originId)||destination;
 const trip=dispatchDistance15(origin,point,cfg);
 return {...trip,originId:leg.originId||'',lat:point?.lat,lng:point?.lng,
  to:leg.from?.split(' → ')[0]||point?.name||'Следующая точка выезда',by:leg.depart}
}
function span18(j,leg,events=[]){
 const fail=j.state==='issue';
 if(j.state==='cancelled'||fail&&j.neverDeparted)return null;
 const target=findLoc(j.siteId)||j;
 const handoff=!fail&&leg.handoff18;
 const delivered=mobileMode17(j.mode)?'start':'done';
 const actual=j.state==='done'||j.state==='recording'&&delivered==='start'?
  events.find(e=>e.jobId===j.id&&e.type===delivered)?.minute:null;
 const released=fail?(j.releasedAt??leg.free):actual??Math.max(leg.free,leg.projectedFree??0);
 const end=released+(handoff?.min||0);
 const where=handoff?{id:handoff.originId,lat:handoff.lat,lng:handoff.lng,exact:true}:target;
 const depart=events.find(e=>e.jobId===j.id&&e.personId===leg.personId&&e.type==='depart')?.minute;
 return {start:Math.min(leg.depart,depart??leg.depart,end),end,where,from:handoff?.to||j.name,leg,target,
  unsafe:!geoOK15(where)||!where.exact||!!j.blockers?.length}
}
function freeWindows18(start,end,where,from,unsafe,spans){
 const windows=[];
 let at=start,last=-1;
 for(const span of spans){
  if(span.start>at&&end>at)windows.push({at,end:Math.min(span.start,end),where,from,unsafe,next:span});
  if(span.start>=end)return windows;
  if(span.end>last){
   at=Math.max(at,span.end);last=span.end;
   ({where,from,unsafe}=span)
  }
 }
 if(end>at)windows.push({at,end,where,from,unsafe});
 return windows
}
function roster15(date,cfg,people,busy,after=0,missing=null){
 const base=findLoc(cfg.baseId);
 const weekday=(new Date(date+'T00:00Z').getUTCDay()+6)%7;
 const seen=new Set,team=[];
 const skip=k=>{if(missing)missing.set(k,(missing.get(k)||0)+1)};
 for(const p of people){
  if(!operator20(p)||seen.has(p.id))continue;
  seen.add(p.id);
  if(cfg.team?.length&&!cfg.team.includes(p.id)){skip('вне выбранной команды');continue}
  if(p.paused||!p.week?.includes(weekday)){skip('пауза или выходной');continue}
  const s=p.dispatch||{},where=geoOK15(s)?s:base;
  const start=Math.max(cfg.start,s.start??0);
  let end=Math.min(cfg.end,s.end??1440);
  if(p.capacity>0){
   // HR capacity is DATA hours, not a shift length. Outside workload is
   // reserved as a fraction of time, never as an equivalent number of hours.
   end-=Math.ceil(Math.max(0,end-start)*(p.external||0)/p.capacity)
  }else if(p.capacity===0){skip('нет доступной нагрузки в HR');continue}
  const other=busy.get(p.id);
  const limit18=Math.min(cfg.maxStops16||Infinity,other?.limit18||Infinity);
  if((other?.stops||0)>=limit18){skip('лимит выездов');continue}
  if(end<=Math.max(start,after)){skip('вне графика или времени смены');continue}
  const windows18=freeWindows18(Math.max(start,after),end,where,
   (where===s?s.base||'Точка выезда':where?.name)||'База не указана',
   !geoOK15(where)||where!==s&&!where?.exact,other?.spans18||[]);
  if(!windows18.length){skip('весь интервал занят');continue}
  const first=windows18[0];
  team.push({p,at:first.at,end,where:first.where,from:first.from,unsafe:first.unsafe,
   windows18,originTime18:first.at,limit18,
   duty17:other?.duty17||'',strictDuty17:!!other?.strictDuty17,
   stops:other?.stops||0,history:hrPerf10(p)})
 }
 return team
}
// A setup wave can handle one worker per operator. Evaluate each feasible
// wave count, so adding devices cannot reduce throughput near closing time.
function wave15(maxN,per,target,k,minutes,unit){
 const waves=Math.min(Math.ceil(maxN/k),Math.floor((minutes-1)/unit));
 let best=null;
 for(let i=1;i<=waves;i++){
  const setup=i*unit,perDevice=Math.min(per,Math.floor((minutes-setup)*100/60));
  if(!perDevice)break;
  const count=Math.min(k*i,maxN),u=Math.min(target,perDevice*count);
  if(!best||u>best.u){
   const n=Math.ceil(u/perDevice);
   best={u,n,setup,duration:Math.ceil(u*60/(n*100))};
   if(u===target)break
  }
 }
 return best
}
function dispatchTicket15(c,cfg,team,devices,units,pickup=null){
 team=team.filter(t=>!(cfg.duty17===1||t.strictDuty17)||!t.duty17||t.duty17===dutyKind17(c.mode));
 if(team.length<c.crew||devices<1||units<=0)return null;
 const ids=c.assigned||[];
 if(ids.length){
  if(ids.length!==c.crew||new Set(ids).size!==ids.length)return null;
  team=ids.map(k=>team.find(t=>t.p.id===k));
  if(team.some(t=>!t))return null
 }
 const supervised=!mobileMode17(c.mode);
 // Keep a single team member in the roster even when they have several
 // gaps. A stop can start before, between, or after two existing bookings.
 const routes=[];
 for(const member of team){
  if(member.stops>=(member.limit18||cfg.maxStops16||Infinity))continue;
  for(const slot of member.windows18||[member]){
   if(slot.end<=member.at)continue;
   const at=Math.max(slot.at,member.at);
   const t=(member.originTime18??member.at)>=slot.at?member:slot;
   const hand=slot.next?transit18(c.l,slot.next.leg,slot.next.target,cfg):null;
   const end=slot.end-(hand?.min||0);
   if(at+cfg.setup>end)continue;
   let route=dispatchDistance15(t.where,c.l,cfg),from=t.from;
   if(pickup&&t.where?.id!==pickup.id){
    const a=dispatchDistance15(t.where,pickup,cfg),b=dispatchDistance15(pickup,c.l,cfg);
    route={km:Math.round((a.km+b.km)*100)/100,min:a.min+b.min,unknown:a.unknown||b.unknown};
    from+=' → '+pickup.name
   }
   if(cfg.maxTrip16&&(route.min>cfg.maxTrip16||hand?.min>cfg.maxTrip16))continue;
   routes.push({t:{p:member.p,end,where:t.where,history:member.history},route,from,hand,
    unsafe:t.unsafe||route.unknown||!!hand?.unknown,eta:at+route.min})
  }
 }
 let best=null;
 for(const [open,close] of c.windows){
  const distance=(a,b)=>a.route.min+(a.hand?.min||0)-b.route.min-(b.hand?.min||0)||a.route.km-b.route.km;
  const availability=(a,b)=>Math.max(open,a.eta)-Math.max(open,b.eta);
  const available=routes.filter(v=>v.eta+cfg.setup<=v.t.end&&v.eta+cfg.setup<close)
    .sort((a,b)=>+a.unsafe-+b.unsafe||distance(a,b)||availability(a,b)||b.t.history-a.t.history);
  const early=available.slice().sort((a,b)=>+a.unsafe-+b.unsafe||availability(a,b)||distance(a,b)||b.t.history-a.t.history);
  // Compare cohorts with later shift endings as well: the first arrivals
  // may have too little time left to supervise a useful recording.
  // Nearest first from the previous stop, with an earlier-arrival option if
  // a short shift or a busy driver would otherwise lose requested hours.
  for(const until of new Set(available.map(v=>v.t.end)))for(const pool of [available,early]){
   // All selected slots contain the same setup instant. Distinct
   // intervals for a single person therefore cannot count as two people.
   const selected=pool.filter(v=>v.t.end>=until&&Math.max(open,v.eta)+cfg.setup<=until).slice(0,c.crew);
   if(selected.length<c.crew)continue;
   if(ids.length)selected.sort((a,b)=>ids.indexOf(a.t.p.id)-ids.indexOf(b.t.p.id));
   const meet=Math.max(open,...selected.map(v=>v.eta));
   const staffEnd=Math.min(...selected.map(v=>v.t.end));
   const span=Math.min(close,cfg.end,supervised?staffEnd:1440)-meet;
   if(span<=cfg.setup)continue;
   const cap=Math.min(c.cap,devices,c.crew*Math.floor((staffEnd-meet)/cfg.setup));
   const wave=wave15(cap,c.per,units,c.crew,span,cfg.setup);
   if(!wave)continue;
   const {n,u,setup,duration}=wave;
   const start=meet+setup,end=start+duration;
   const free=supervised?end:start;
   const crew=selected.map(({t,from,route,hand})=>({
    personId:t.p.id,name:t.p.name,from,originId:t.where?.id||'',fromLat:t.where?.lat??null,fromLng:t.where?.lng??null,
    via:pickup&&t.where?.id!==pickup.id?pickup.id:'',depart:meet-route.min,arrive:meet,free,km:route.km,rate:t.p.dispatch?.rate??cfg.wage,unknown:!!route.unknown,
    ...(hand?.min?{handoff18:{...hand,at:free,end:free+hand.min}}:{})
   }));
   const km=crew.reduce((a,b)=>a+b.km+(b.handoff18?.km||0),0);
   const unsafe=selected.some(v=>v.unsafe);
   const trip=crew.reduce((sum,p)=>sum+p.arrive-p.depart+(p.handoff18?.min||0),0);
   const rank=[+unsafe,-u,trip,km,start];
   if(!best||dispatchCompare15(rank,best.rank)<0)
    best={start,end,setup,crew,n,u,km,unsafe,close,staffEnd,rank,trip}
  }
 }
 return best
}
