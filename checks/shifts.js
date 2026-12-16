(()=>{
 let n=0,msg='';
 const ok=(x,t)=>{assert.ok(x,t||msg);n++},eq=(a,b)=>{assert.deepStrictEqual(a,b,msg);n++};
 render=()=>{};toast=v=>msg=v;view='planning';KEY=trainingKey16;
 const reset=()=>{
  db=trainingDb16();f={...blankFilters(),orderId:'train16_main'};opDraft15=null;storable=true;readError=false;
  return currentShift16()
 };
 let t=reset(),d=t.r.date;
 // Hourly readings use [start,end), ignore canceled/failed work and
 // only increment confirmed hours when the completion was received.
 const visit={id:'onsite',start:510,end:570,devices:4,hours:3.5,state:'done',actual:3};
 const points=timelinePoints17([visit,{...visit,id:'failed',state:'issue'},{...visit,id:'off',state:'cancelled'}],
   [{jobId:'onsite',type:'done',minute:575}],[510,540,570,575]);
 eq(points.map(x=>[x.devices,x.planned,x.actual]),[[4,0,0],[4,1.75,0],[0,3.5,0],[0,3.5,3]]);
 const late=clone(t.r),leg=late.jobs[0].crew[0];
 leg.projectedFree=leg.free+23;
 ok(timeline15('list',late,t.o).includes('data-title="Свободен"><b>'+opClock15(leg.projectedFree)));
 ok(timeline15('gantt',late,t.o).includes('Ожидание · 23 мин'));
 const hourly=simHours17({run:{jobs:[{...visit,crew:[{personId:'staff',depart:480,free:540,handoff18:{end:545}}]}],cfg:{start:480,end:600},date:d},planned:{operators:1,devices:4}});
 ok(hourly.includes('9:00 · 1 оп.'));
 const a={start:480,end:840,target:0},b={start:840,end:1200,target:0};
 const pair=()=>{
  let c=currentShift16(),raw=c.raw;
  const pick=suggestSplit18(c.o,d,{...shiftCfg18(raw,d,1),...a},{...shiftCfg18(raw,d,2),...b},c.r.target);
  eq(pick.missing,0);eq(lifeUnits8(pick.first)+lifeUnits8(pick.second),21800);
  eq(shiftPair18(c,{...a,target:pick.target},b),'');return pick
 };
 ok(planner11().includes('Вторая смена'));ok(!planner11().includes('Локации и команда'));ok(!planner11().includes('>Правки<'));
 shiftAction18('shift18Edit');ok(planner11().includes('Рассчитать две смены'));
 ok(shiftPair18(t,{...a,end:841},b).includes('пересекаются'));eq(proposals16().length,0);
 let pick=pair();f.opTab='gantt';eq(proposals16().length,2);ok(valid(db));
 eq(currentShift16().r.hours,pick.first);ok(planner11().includes('За день'));
 shiftAction18('shift18Pick','2');t=currentShift16();eq(t.r.hours,pick.second);eq(t.r.previewAfter18,pick.first);ok(!confirmShift16(t));eq(capacityRuns16().length,0);
 shiftAction18('shift18Pick','1');t=currentShift16();ok(confirmShift16(t));ok(!t.raw.plan);eq(capacityRuns16().length,1);
 shiftAction18('shift18Pick','2');t=currentShift16();eq(flowErrors16(t),[]);ok(confirmShift16(t));ok(valid(db));ok(!t.raw.plan);
 eq(capacityRuns16().length,2);eq(opRuns15().length,0);
 const ids=capacityRuns16().map(r=>r.id);eq(new Set(ids).size,2);
 db=normalize(JSON.parse(JSON.stringify(db)));ok(valid(db));eq(shiftNo18(currentShift16().r),2);
 const overlap=clone(db);overlap.proposals16.find(p=>p.cfg.shift18===1).cfg.end=841;ok(!valid(overlap));
 const morning=()=>{shiftAction18('shift18Pick','1');return currentShift16()};
 const later=()=>{shiftAction18('shift18Pick','2');return currentShift16()};
 eq(flowRecheck16(morning()),[]);eq(flowRecheck16(later()),[]);
 let t1=morning();ok(launchShift16(t1));eq(opRuns15().length,1);eq(capacityRuns16().length,2);ok(valid(db));
 let r1=morning().r;eq(shiftNo18(r1),1);ok(r1.jobs.length);
 // Accurate first-shift progress cannot make a valid second assignment stale.
 for(const j of r1.jobs){
  const marks=j.crew.flatMap(p=>[['depart',p.depart,p],['arrive',p.arrive,p]]);
  marks.sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0])*-1);
  for(const p of j.crew)marks.push(['setupStart',j.start-j.setup,p]);
  for(const p of j.crew)marks.push(['setupEnd',j.start,p]);
  marks.push(['photo',j.start,j.crew[0]],['start',j.start,j.crew[0]],['done',j.end,j.crew[0]]);
  for(const [type,minute,p] of marks){
    const e={scope:r1.id,id:'proof'+(++n),jobId:j.id,personId:p.personId,type,minute,at:Date.parse(d+'T00:00:00+05:00')+minute*60000,source:'manual',hours:j.hours,photo:type==='photo'?'proofimg':undefined};
    opApply15(t1.raw,r1,e);ok(r1.events.some(x=>x.id===e.id))
  }
 }
 let t2=later();eq(flowRecheck16(t2),[]);ok(launchShift16(t2));ok(valid(db));eq(opRuns15().length,2);eq(proposals16().length,0);
 const r2=opSaved15(t2.raw,d,2);eq(r2.id,ids[1]);eq(opSaved15(t2.raw,d).id,ids[0]);
 eq(lifeUnits8(r2.hours)+lifeUnits8(r1.hours),21800);
 eq(opSummary15(r2).facts,0);
 // Viewing the PM shift must not forget its booking after AM is finished.
 for(const current of [morning(),later()]){
  const hold=simBuild15(current.o,current.r).pending;
  eq(hold?.count,1);eq(hold.hours,r2.hours);eq(hold.runs[0].id,r2.id)
 }
 const firstPeople=r1.jobs.flatMap(j=>j.crew.map(c=>c.personId));
 ok(r2.jobs.some(j=>j.crew.some(p=>firstPeople.includes(p.personId))));
 ok(!r2.jobs.some(j=>opBlocked15(t2.raw,r2,j).length));
 db=normalize(JSON.parse(JSON.stringify(db)));eq(shiftNo18(morning().r),1);eq(shiftNo18(later().r),2);
 // One staff member with two disjoint roles on distinct orders.
 t=reset();const o=t.raw,other=clone(o);other.id='other18';other.name='Заказ 2';db.orders.push(other);
 o.requirements=[o.requirements.find(x=>x.preferredIds.includes('kondit'))];other.requirements=[other.requirements.find(x=>x.preferredIds.includes('teplica'))];
 db.people=[db.people[0]];opDraft15=null;
 const c=currentShift16();ok(writeDraft16(c,{...c.r.cfg,start:780,end:1080,target:4}));ok(confirmShift16(currentShift16()));
 f.orderId=other.id;opDraft15=null;t=currentShift16();ok(writeDraft16(t,{...t.r.cfg,start:480,end:780,target:5}));
 t=currentShift16();ok(t.r.jobs.length);ok(confirmShift16(t));ok(valid(db));
 const orders=capacityRuns16();eq(orders.length,2);
 eq(orders[0].jobs[0].crew[0].personId,orders[1].jobs[0].crew[0].personId);
 for(const row of orders)eq(scheduleConflicts18(row,orders),[]);
 ok(launchShift16(currentShift16()));f.orderId=o.id;ok(launchShift16(currentShift16()));eq(opRuns15().length,2);
 console.log('PASS',n,'shift checks · two approvals, recalculation, plan/fact, persistence, HR, two different projects in reverse booking order');
})();
