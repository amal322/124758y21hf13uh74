function dispatchCompare15(a,b){
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
 return 0
}
// A split is a target share of devices actually put to work, not a hard
// quota against idle inventory. Estimate the fleet needed for this volume
// using each mode's yield. Allow spillover when the other mode is short.
function deviceSplit17(offers,cfg,stock,target,usedMobile,usedOnsite){
 const ratio=cfg.mix17/100;
 const eligible=offers.filter(v=>!v.blockers.length);
 const ready=eligible.length?eligible:offers;
 const byMode=[ready.filter(v=>mobileMode17(v.c.mode)),ready.filter(v=>!mobileMode17(v.c.mode))];
 if(byMode.some(group=>!group.length))return null;
 const yields=byMode.map(group=>group.reduce((max,v)=>Math.max(max,v.t.u/v.t.n),0));
 const average=ratio*yields[0]+(1-ratio)*yields[1];
 const amount=Math.min(stock,Math.ceil(target/average));
 const mobile=Math.round(amount*ratio);
 const remaining=[mobile-usedMobile,amount-mobile-usedOnsite];
 const category=v=>mobileMode17(v.c.mode)?0:1;
 const rank=v=>[v.score[0],v.score[1],+(remaining[category(v)]<=0),...v.score.slice(2)];
 // Manual assignment and verification are always stronger than a ratio.
 const best=ready.reduce((a,b)=>dispatchCompare15(rank(a),rank(b))<=0?a:b);
 const side=category(best),budget=remaining[side];
 if(budget<=0||budget>=best.t.n)return {best};
 return {best,budget,others:byMode[1-side],average}
}
function dispatch15(o,date,cfg,people,prior=[],opts={}){
 const jobs=[],notices=new Set(),alerts=[];
 const ledger=dispatchLedger15(o,date,prior,cfg);
 const {busy,taken,used,reserved,visited,pending,known,atSite}=ledger;
 const after=Math.max(0,Math.floor(opts.after||0),date===day()&&Number.isInteger(cfg.startFrom16)?cfg.startFrom16:0);
 const missing=new Map(),team=roster15(date,cfg,people,busy,after,missing);
 const stock=Math.max(0,Math.min(cfg.devices-ledger.devices,opts.devices??Infinity));
 let devices=stock;
 const room=c=>Math.max(0,Math.min(o.siteLimit==null?Infinity:lifeUnits8(o.siteLimit),o.hoursPerDevice==null?Infinity:lifeUnits8(o.hoursPerDevice)*c.l.cap)-(used.get(c.l.id)||0));
 const lines=[];
 let unassigned=0;
 for(const [index,r] of o.requirements.entries()){
  if(opts.line!=null&&opts.line!==index)continue;
  const row=o.plan?.lines[index],recorded=lifeUnits8(row?.collected||0);
  unassigned+=Math.max(0,recorded-known[index]);
  const remaining=Math.max(0,lifeUnits8(row?.target??r.hours)-Math.max(recorded,known[index])-pending[index]);
  if(!remaining)continue;
  const reasons=new Set();
  const candidates=dispatchCandidates15(o,index,date,reasons,cfg);
  for(const c of candidates)if(c.frozen){
   const split=row.sites.find(s=>s.id===c.l.id);
   c.frozen=(atSite[index].get(c.l.id)||0)<lifeUnits8(split.hours)
  }
  lines.push({index,remaining,reasons,candidates,label:r.topic||TAX[r.l2]?.[1]||r.l1||'Позиция '+(index+1)})
 }
 const limit=opts.units??(cfg.target>0?lifeUnits8(cfg.target):Infinity);
 const outstanding=lines.reduce((sum,x)=>sum+x.remaining,0);
 const target=Math.min(outstanding,limit);
 let gap=target;
 const limited=unassigned>0&&(o.siteLimit!=null||o.hoursPerDevice!=null);
 if(limited)alerts.push('В заказе есть факт без привязки к площадке. Сверьте остатки лимитов.');
 if(!target)alerts.push(outstanding?'Не задан объём перераспределения':'Остаток уже покрыт фактом или другими заданиями.');
 const outOfRange=!lifeDate8(date)||o.plan&&date<o.plan.start||!opts.ignoreEnd&&((o.plan&&date>o.plan.end)||(o.due&&date>o.due));
 if(outOfRange)alerts.push('Дата смены вне периода заказа.');
 if(!team.length)alerts.push('Нет доступных операторов. '+(!people.some(operator20)?'Добавьте операторов в HR и укажите график работы.':
  [...missing].map(([reason,n])=>n+' — '+reason).join(' · ')));
 if(!stock&&target)alerts.push('Нет свободных устройств в этой смене.');
 if(ledger.carry)alerts.push('Не закрыты выезды предыдущих смен. До сверки удержано устройств — '+ledger.carry+'.');
 if(ledger.devices>ledger.carry&&target)notices.add('В других заданиях в это время уже занято устройств — '+(ledger.devices-ledger.carry)+'.');
 const hardErrors=(c,t)=>[...c.blockers,...(t.unsafe?['Проверить точку выезда оператора']:[]),
  ...(limited?['Уточнить распределение факта по локациям']:[])];
 const permitIds=opts.allowed&&new Set(opts.allowed);
 const ticket=(c,devices,units,team,from)=>dispatchTicket15(c,cfg,team,devices,Math.min(units,room(c)),from);
 const split17=!opts.fromJob&&Number.isFinite(cfg.mix17)&&cfg.mix17>=0&&cfg.mix17<=100;
 let usedMobile=0,usedOnsite=0;
 while(!outOfRange&&team.length&&gap>0&&devices>0){
  let best=null;
  const offers=[];
  for(const line of lines){
   if(!line.remaining)continue;
   const options=line.candidates.filter(c=>!taken.has(c.l.id)&&room(c)>0&&
    (!cfg.greenOnly16||opts.fromJob||c.l.status==='green')&&(!permitIds||permitIds.has(c.l.id))&&
    (!opts.source16||reserveFits16(opts.source16,c)&&(!cfg.reserveKm16||geoOK15(opts.pickup16)&&geoOK15(c.l)&&
     dispatchDistance15(opts.pickup16,c.l,cfg).km<=cfg.reserveKm16)));
   const count=new Set(options.map(c=>c.l.id)).size;
   for(const c of options){
    if(!permitIds&&reserved.has(c.l.id))continue;
    const t=ticket(c,devices,Math.min(line.remaining,gap),team,opts.pickup);
    if(!t)continue;
    const blockers=hardErrors(c,t);
    if(opts.realOnly&&blockers.length)continue;
    // Prioritise a cleared alternative and scarce requirements. For equal
    // quality balance start time, distance, market tier and attainable volume.
    const objective=cfg.priorityMode16===1?t.crew.reduce((sum,leg)=>sum+leg.arrive-leg.depart,0):cfg.priorityMode16===2?c.rate:cfg.priorityMode16===3?-t.u:0;
    const score=[+!!blockers.length,shiftPriority16(c),opts.preferredId&&c.l.id===opts.preferredId?0:1,objective,
     cfg.priorityMode16===1?t.km:0,count,
     +!c.preferred,cfg.greenFirst16===0?0:+(c.l.status!=='green'),+!c.frozen,blockers.length,
     t.start-t.setup+t.km*2+(cfg.selfFirst16===0?0:modeRank11(c.l,c.p.l2)*6)+levelRank9(c.l)*2+c.rate-Math.min(90,t.u/100),
     t.start,-t.u];
    const offer={c,t,line,score,blockers};
    if(split17)offers.push(offer);
    if(!best||dispatchCompare15(score,best.score)<0)best=offer
   }
  }
  if(!best)break;
  if(split17){
   const split=deviceSplit17(offers,cfg,stock,target,usedMobile,usedOnsite);
   if(split)best=split.best;
   if(split?.budget){
    // Simulate the proposed stop before counting complementary capacity.
    // A solo driver in separate-duty mode cannot serve both kinds of site.
    const {c,t,line}=best;
    const quota=ticket(c,split.budget,Math.min(line.remaining,gap),team);
    if(quota){
     const future=team.map(s=>{
      const leg=quota.crew.find(p=>p.personId===s.p.id);
      return !leg?s:{...s,at:leg.free,originTime18:leg.free,where:c.l,from:c.l.name,stops:s.stops+1,duty17:dutyKind17(c.mode)}
     });
     const spare=new Map();
     for(const alt of split.others){
      if(alt.c.l.id===c.l.id)continue;
      const free=ticket(alt.c,devices-quota.n,Math.min(alt.line.remaining,gap-quota.u),future);
      if(!free||free.unsafe)continue;
      const row=spare.get(alt.line)||new Map();
      row.set(alt.c.l.id,Math.max(free.u,row.get(alt.c.l.id)||0));spare.set(alt.line,row)
     }
     let maxOther=0;
     for(const [v,row] of spare)maxOther+=Math.min(v.remaining,[...row.values()].reduce((n,x)=>n+x,0));
     const must=Math.min(gap,Math.round(devices*split.average))-maxOther;
     const cap=Math.max(split.budget,Math.ceil(must*t.n/t.u));
     if(maxOther&&cap<t.n){
      const revised=cap===split.budget?quota:ticket(c,cap,Math.min(line.remaining,gap),team);
      if(revised&&(!revised.unsafe||t.unsafe))best={...best,t:revised}
     }
    }
   }
  }
  const {c,t,line,blockers}=best,l=c.l;
  const job={id:id(),line:c.index,siteId:l.id,name:l.name,lat:l.lat??null,lng:l.lng??null,
   area:diamondCell14(l.lat,l.lng,13)?.id||'',process:c.p.name,l2:c.p.l2,workers:c.p.workers,roomSize:l.roomSize||'',level:l.level||'',
   priority16:c.priority,pinned16:!!c.assigned.length,
   devices:t.n,hours:t.u/100,rate:c.rate,status:l.status,mode:c.mode,partnerClass:partnerClass28(c.l,c.p.l2),crew:t.crew,setup:t.setup,start:t.start,end:t.end,
   close:t.close,staffEnd:t.staffEnd,reserves:[],issues:[...c.issues,...blockers],blockers,state:'planned',actual:0};
  if(opts.fromJob)job.fromJob=opts.fromJob;
  jobs.push(job);
  if(mobileMode17(c.mode))usedMobile+=t.n;else usedOnsite+=t.n;
  taken.add(l.id);devices-=t.n;gap-=t.u;line.remaining-=t.u;
  for(const leg of t.crew){
   const staff=team.find(x=>x.p.id===leg.personId);
   staff.duty17=dutyKind17(c.mode);
   // A newly inserted stop in the same gap supersedes the previous
   // return journey. Only the last stop must get back to the fixed pickup.
   if(staff.last18?.handoff18?.by>leg.depart)delete staff.last18.handoff18;
   staff.last18=leg;staff.originTime18=leg.free;
   staff.where=l;staff.from=l.name;staff.at=leg.free;staff.unsafe=!!blockers.length;staff.stops++
  }
 }
 // A manual assignment is a hard constraint on that location. Never replace
 // missing operators there with an automatic crew or hide a skipped request.
 if(!opts.fromJob)for(const rule of cfg.overrides16||[]){
  const key=rule.siteId,ids=rule.people||[];
  if(rule.priority==='exclude'||rule.priority!=='high'&&!ids.length||jobs.some(j=>j.siteId===key))continue;
  const l=findLoc(key),n=l&&dispatchCrew15(l,cfg);
  const options=lines.flatMap(x=>x.candidates.filter(c=>c.l.id===key));
  const unavailable=ids.filter(id=>!team.some(x=>x.p.id===id));
  const why=!l?'площадка удалена':
   !target?'нет непокрытых часов':
   l.status==='red'?'съёмка недоступна':
   taken.has(key)?'уже занята в другой смене':
   reserved.has(key)?'зарезервирована на другой выезд':
   cfg.greenOnly16&&l.status!=='green'?'в основе только зелёные площадки':
   !options.length?'не подходит под условия заказа, соглашения или выработки':
   !options.some(c=>room(c))?'исчерпан лимит часов':
   ids.length&&ids.length!==n?'нужно операторов — '+n+', назначено — '+ids.length:
   ids.length!==new Set(ids).size?'в назначении повторяется оператор':
   unavailable.length?'нет в смене или занят — '+unavailable.map(id=>people.find(p=>p.id===id)?.name||'оператор').join(', '):
   cfg.duty17===1&&ids.some(id=>team.some(t=>t.p.id===id&&t.duty17&&t.duty17!==dutyKind17(options[0].mode)))?'оператор уже назначен на другую роль':
   options.every(c=>c.blockers.length)?options[0].blockers.join(', '):
   !stock?'нет свободных устройств':
   !gap?'объём распределён на других площадках':
   'проверьте график, число выездов, остаток устройств и лимит пути';
  alerts.push((l?.name||'Локация')+' · '+(ids.length?'назначение не выполнено':'высокий приоритет не учтён')+' · '+why)
 }
 if(gap&&!outOfRange&&team.length&&stock){
  if(!devices)notices.add('Весь парк распределён на смену.');
  for(const x of lines.filter(x=>x.remaining>0)){
   const reasons=x.reasons;
   if(!x.candidates.length&&!reasons.size)reasons.add('нет подходящих площадок');
   if(x.candidates.some(c=>taken.has(c.l.id)))reasons.add('площадка занята, другой процесс переносится на следующую смену');
   if(x.candidates.some(c=>!room(c)))reasons.add('исчерпан лимит площадки');
   if(x.candidates.some(c=>c.crew>team.length))reasons.add('недостаточно операторов для совместного выезда');
   if(cfg.duty17===1&&x.candidates.some(c=>team.filter(t=>!t.duty17||t.duty17===dutyKind17(c.mode)).length<c.crew))
    reasons.add('не хватает операторов при раздельных ролях');
   if(opts.realOnly&&x.candidates.some(c=>c.blockers.length))reasons.add('нужно проверить данные площадки');
   if(cfg.greenOnly16&&!opts.fromJob&&x.candidates.some(c=>c.l.status!=='green'))reasons.add('в основе только зелёные площадки');
   if(!reasons.size)reasons.add('ограничение парка, маршрута или смены');
   if(notices.size<8)notices.add(x.label+' · '+[...reasons].join(' · '))
  }
 }
 // Reserve places are alternatives, never credited as production. Assign
 // one to each route first, then fill each configured quota without overlap.
 // A projected alternative assumes failure on arrival. Do not erase a
 // driver's later commitments when simulating a diversion. The actual issue
 // will recompute these legs from the latest known releases and positions.
 const backupOptions=(j,staff,candidates,second=false)=>{
  const start=j.start-j.setup,where=findLoc(j.siteId);
  const local=staff.map(t=>{
   const here=j.crew.some(leg=>leg.personId===t.p.id)&&(second||t.where?.id===j.siteId);
   if(!here)return {...t,at:Math.max(start,t.at)};
   return {...t,at:start,originTime18:start,from:j.name,where,unsafe:!where.exact||!geoOK15(where),
    stops:t.stops+Number(second),duty17:dutyKind17(j.mode)}
  });
  const options=[];
  // When the current ticket is itself a replacement, promote only the
  // pre-planned branch. Legacy shifts without a tree can still calculate one.
  const branch=opts.tree17?.find(b=>b.siteId===j.siteId)?.next17;
  const shortlist=Array.isArray(branch)?new Set(branch.map(b=>b.siteId)):null;
  for(const c of candidates){
   const loc=c.l;
   if(shortlist&&!shortlist.has(loc.id)||loc.id===j.siteId||loc.status!=='yellow'||taken.has(loc.id)||
    reserved.has(loc.id)||!room(c)||loc.country!==where.country||!reserveFits16(j,c))continue;
   const trip=dispatchDistance15(where,loc,cfg);
   if(cfg.reserveKm16&&(trip.unknown||trip.km>cfg.reserveKm16))continue;
   const t=ticket(c,j.devices,lifeUnits8(j.hours),local,where);
   if(!t)continue;
   const blockers=hardErrors(c,t);
   if((opts.realOnly||second)&&blockers.length)continue;
   const area=diamondCell14(loc.lat,loc.lng,13)?.id||'';
   const backup={siteId:loc.id,name:loc.name,area,devices:t.n,hours:t.u/100,km:trip.km,rate:c.rate,process:c.p.name,l2:c.p.l2,
    workers:c.p.workers,status:loc.status,mode:c.mode,partnerClass:partnerClass28(c.l,c.p.l2),lat:loc.lat,lng:loc.lng,roomSize:loc.roomSize||'',
    blockers,issues:[...c.issues,...blockers],crew:t.crew,setup:t.setup,start:t.start,end:t.end,next17:[]};
   options.push({backup,score:[+!!blockers.length,shiftPriority16(c),+!!trip.unknown,
    t.start-t.setup-start,trip.min,trip.km,+!c.frozen,+!visited.has(loc.id),+!c.preferred,-t.u,+(area!==j.area)]})
  }
  options.sort((a,b)=>dispatchCompare15(a.score,b.score));
  return {job:j,options,local,candidates}
 };
 const optionsForJob=jobs.map(j=>backupOptions(j,team,lines.find(v=>v.index===j.line).candidates))
  .sort((a,b)=>a.options.length-b.options.length);
 const rounds=Math.min(db.locs.length,Math.max(dispatchQuota15('green',cfg),dispatchQuota15('yellow',cfg)));
 for(let slot=0;slot<rounds;slot++)for(const {job,options} of optionsForJob){
  if(slot>=dispatchQuota15(job.status,cfg))continue;
  const best=options.find(v=>!reserved.has(v.backup.siteId));
  if(best){reserved.add(best.backup.siteId);job.reserves.push(best.backup)}
 }
 // Level two is conditional. It never consumes stock or reserves a site
 // against another primary. No branch recurses beyond this extra level.
 if(!opts.tree17)for(const {job,local,candidates} of optionsForJob){
  for(const b of job.reserves){
   if(b.blockers.length)continue;
   const seen=new Set();
   for(const {backup} of backupOptions(b,local,candidates,true).options){
    if(seen.has(backup.siteId))continue;
    seen.add(backup.siteId);b.next17.push(backup);
    if(seen.size>=dispatchQuota15('yellow',cfg))break
   }
  }
 }
 for(const job of jobs){
  const quota=dispatchQuota15(job.status,cfg);
  const ready=job.reserves.filter(b=>!b.blockers.length).length;
  if(ready<quota){
   const reason='Проверено резервов '+ready+' из '+quota;
   job.issues.push(reason);notices.add(job.name+' · '+reason.toLowerCase())
  }
 }
 if(jobs.some(j=>j.blockers.length))alerts.push('Есть задания только для оценки. До отправки устраните замечания.');
 if(split17&&usedMobile+usedOnsite&&Math.round((usedMobile+usedOnsite)*cfg.mix17/100)!==usedMobile)
  notices.add('Автономный сбор · '+usedMobile+' из '+(usedMobile+usedOnsite)+' устр. при цели '+cfg.mix17+' %. Учтены доступные площадки, назначения и график.');
 if(jobs.some(j=>j.crew.some(t=>t.unknown)))
  alerts.push('Без координат заложено 15 мин на дорогу плюс буфер. Пробег такого участка не учтён.');
 return {jobs,alerts:[...alerts,...notices],unfilled:gap/100,hours:(target-gap)/100,target:target/100,devices:stock-devices,available:team.length}
}
