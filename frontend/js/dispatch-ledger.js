// Read confirmed jobs once. Never subtract completed hours twice: the order's
// collected field already includes them. Outstanding commitments and historic
// site usage are separate accounting dimensions.
function dispatchLedger15(o,date,prior,cfg){
 const taken=new Set(),busy=new Map(),used=new Map(),reserved=new Set(),visited=new Set();
 const pending=o.requirements.map(()=>0),known=pending.slice(),atSite=o.requirements.map(()=>new Map());
 const loads=[];
 let devices=0,carry=0;
 const seen=new Set();
 for(const run of prior){
  if(run.id&&seen.has(run.id))continue;
  if(run.id)seen.add(run.id);
  const sameOrder=run.orderId===o.id,sameDay=run.date===date;
  const overlap=sameDay&&shiftsOverlap18(cfg,run.cfg);
  let held=0;
  for(const j of run.jobs||[]){
   if(j.state==='cancelled')continue;
   const failed=j.state==='issue',done=j.state==='done';
   const unresolved=run.date<date&&!run.approved16&&!failed&&!done&&
    (j.state!=='planned'||(run.events||[]).some(e=>e.jobId===j.id&&e.type==='depart'));
   if(unresolved){carry+=j.devices;taken.add(j.siteId)}
   if(overlap){
    taken.add(j.siteId);
    if(!failed)held+=j.devices;
    if(!done&&!failed)for(const b of j.reserves||[])reserved.add(b.siteId)
   }
   if(sameDay)for(const leg of j.crew){
    const span=span18(j,leg,run.events);
    if(!span)continue;
    const row=busy.get(leg.personId)||{at:-1,spans18:[],stops:0,limit18:Infinity};
    const role=dutyKind17(j.mode);
    row.duty17=!row.duty17||row.duty17===role?role:'mixed';
    row.strictDuty17||=run.cfg?.duty17===1;
    row.limit18=Math.min(row.limit18,run.cfg?.maxStops16||Infinity);
    row.stops++;row.spans18.push(span);
    if(row.at<span.end)Object.assign(row,{at:span.end,from:span.from,where:span.where,unsafe:span.unsafe});
    busy.set(leg.personId,row)
   }
   if(!sameOrder||j.line>=pending.length)continue;
   const amount=lifeUnits8(failed||done?(j.actual||0):j.hours);
   if(done||failed){
    known[j.line]+=amount;
    if(amount>0)visited.add(j.siteId)
   }else if(run.date>=date||unresolved)pending[j.line]+=amount;
   else continue;
   used.set(j.siteId,(used.get(j.siteId)||0)+amount);
   const line=atSite[j.line];
   line.set(j.siteId,(line.get(j.siteId)||0)+amount)
  }
  if(held){
   loads.push([Math.max(cfg?.start??0,run.cfg?.start??0),held]);
   loads.push([Math.min(cfg?.end??1440,run.cfg?.end??1440),-held])
  }
 }
 for(const row of busy.values())row.spans18.sort((a,b)=>a.start-b.start||a.end-b.end);
 // When one long shift overlaps two successive ones, the same fleet is
 // used twice. Only the peak concurrent commitment is unavailable.
 let load=0;
 for(const [,delta] of loads.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
  load+=delta;devices=Math.max(devices,load)
 }
 return {taken,busy,used,reserved,visited,pending,known,devices:devices+carry,atSite,carry}
}
// Validate frozen reservations using the current shared calendar. A later
// reservation must not invalidate an earlier one merely by existing, and a
// gap is usable only when its next departure can still be reached on time.
// A job-scoped call is used for live controls and ignores unrelated reserves.
function scheduleConflicts18(r,prior=[],jobId=''){
 const errors=new Set(),focus=jobId?j=>j.id===jobId:()=>true;
 const others=prior.filter(p=>p!==r&&(!r.id||p.id!==r.id));
 const {taken,reserved,devices,busy}=dispatchLedger15({id:null,requirements:[]},r.date,others,r.cfg);
 const local=new Map();
 let assigned=0;
 for(const j of r.jobs){
  if(j.state==='cancelled')continue;
  if(j.state!=='issue')assigned+=j.devices;
  if(focus(j)&&!opDone15(j)){
   if(taken.has(j.siteId)||reserved.has(j.siteId))
    errors.add(j.name+' · площадка занята в другой смене в это время.');
   if(!jobId&&j.reserves?.some(b=>taken.has(b.siteId)||reserved.has(b.siteId)))
    errors.add(j.name+' · запасная площадка занята в другой смене.');
  }
  for(const leg of j.crew){
   if(!busy.has(leg.personId))continue;
   const span=span18(j,leg,r.events);
   if(!span)continue;
   const slots=local.get(leg.personId)||[];
   slots.push({...span,own:true,focus:focus(j),role:dutyKind17(j.mode)});
   local.set(leg.personId,slots)
  }
 }
 if(!jobId&&assigned+devices>r.cfg.devices)errors.add('В эти часы на все смены не хватает устройств.');
 for(const [personId,slots] of local){
  const current=slots.find(s=>s.focus);
  if(!current)continue;
  const prior=busy.get(personId),who=current.leg.name+' · ';
  if(prior.stops+slots.length>Math.min(prior.limit18,r.cfg.maxStops16||Infinity))errors.add(who+'превышен дневной лимит выездов.');
  if((prior.strictDuty17||r.cfg.duty17===1)&&slots.some(s=>s.focus&&s.role!==prior.duty17))
   errors.add(who+'в другой смене назначен иной режим сбора.');
  const all=[...prior.spans18,...slots].sort((a,b)=>a.start-b.start||a.end-b.end);
  let last=null;
  for(const span of all){
   if(last&&!!last.own!==!!span.own&&(span.focus||last.focus)){
    if(last.end>span.start)errors.add(who+'пересечение по времени с другим выездом.');
    else if(last.end+transit18(last.where,span.leg,span.target,r.cfg).min>span.start)
     errors.add(who+'не хватает времени до следующей точки выезда.');
   }
   if(!last||last.end<=span.end)last=span
  }
 }
 return [...errors]
}
