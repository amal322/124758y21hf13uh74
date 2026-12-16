(()=>{
 let n=0;
 const ok=(v,msg)=>{n++;assert.ok(v,msg)},eq=(a,b,msg)=>{n++;assert.deepStrictEqual(a,b,msg)};
 let msg;
 render=()=>{};toast=x=>{msg=x};view='planning';KEY=trainingKey16;
 const fresh=()=>{db=trainingDb16();f={...blankFilters(),orderId:'train16_main'};opDraft15=null;readError=false;storable=true;return currentShift16()};
 let t=fresh(),{r,raw,o}=t;
 eq(r.hours,218);eq(opSummary15(r).reserve,7);eq(r.jobs.length,5);eq(opSummary15(r).people,5);eq(raw.stage,'review');ok(!raw.plan);
 const bake=r.jobs.find(j=>j.siteId==='samsa');eq(bake.setup,50);eq(bake.crew.length,2);
 ok(!launchShift16(t));ok(!opRuns15().length);
 for(const tab of ['list','gantt','board','project','settings','reserve','fact','edit','scenario']){
  f.opTab=tab;const ui=planner11();
  ok(!ui.includes('data-act="op15Save"'));ok(!ui.includes('data-act="ordLifeLaunch"'));ok(!ui.includes('data-act="flow16Start"'));ok(!ui.includes('data-act="op15Mark"'))
 }
 const crew=bake.crew.map(c=>c.personId).reverse();
 ok(applyEdits16([{siteId:'samsa',priority:'high',people:crew}]));
 t=currentShift16();eq(t.r.jobs.find(j=>j.siteId==='samsa').crew.map(l=>l.personId),crew);
 ok(confirmShift16(t),msg);ok(!raw.plan);eq(opRuns15().length,0);eq(capacityRuns16().length,1);ok(valid(db));
 db=normalize(JSON.parse(localStorage.getItem(KEY)));t=currentShift16();
 ok(valid(db));ok(t.r.approved16);ok(!applyEdits16([]));eq(flowRecheck16(t),[]);
 const second=clone(t.raw);second.id='second_order';db.orders.push(second);
 const blocked=calculate16(projectedOrder16(second,day(),second.due),day(),opConfig15(second));eq(blocked.devices,0);ok(!blocked.jobs.length);
 db.orders.pop();
 ok(logicCommit15({...logicCurrent15().values,largeCrew:3},'test'));
 t=currentShift16();eq(t.r.cfg.largeCrew,2);eq(t.r.logicVersion,1);
 findLoc('samsa').status='red';ok(!launchShift16(t));ok(!t.raw.plan);ok(!opRuns15().length);
 findLoc('samsa').status='green';ok(reviseShift16(t));eq(capacityRuns16().length,0);
 ok(applyEdits16([]));t=currentShift16();eq(t.r.jobs.find(j=>j.siteId==='samsa').setup,35);eq(t.r.cfg.largeCrew,3);
 ok(confirmShift16(t),msg);t=currentShift16();ok(launchShift16(t),msg);ok(!launchShift16(t));eq(t.raw.stage,'active');
 t=currentShift16();eq(t.r.earlier15.length,1);eq(t.r.earlier15[0].logicVersion,1);eq(t.r.logicVersion,2);ok(!isEditable16(t.o,t.r));
 eq(opRuns15().length,1);eq(proposals16().length,0);ok(valid(db));
 t=fresh();ok(confirmShift16(t));ok(launchShift16(currentShift16()));t=currentShift16();
 opSimulate15(t.o,t.r,'samsa');ok(valid(db));eq(t.r.devices,50);eq(t.r.hours,218);
 const s=t.r.jobs.find(j=>j.siteId==='samsa'),replacement=t.r.jobs.find(j=>j.fromJob===s.id);
 eq(s.devices,15);eq(s.hours,75);eq(s.state,'recording');eq(replacement.siteId,'tandyr');eq(replacement.devices,5);eq(replacement.hours,25);
 const tasks=opPayload15(t.o,t.r).tasks;
 ok(tasks.some(v=>v.notice?.includes('5 из 5')&&v.notice.includes('Тандыр')));
 ok(tasks.some(v=>v.id===replacement.id&&v.text.includes('Замена из резерва')));
 eq(t.r.baseline.find(j=>j.id===s.id).devices,20);
 const mark=(j,type,minute,hours)=>({type,scope:t.r.id,jobId:j.id,personId:j.crew[0].personId,id:id(),minute,at:Date.parse(t.r.date+'T00:00:00+05:00')+minute*60000,hours,source:'manual'});
 ok(!!opEventError15(t.r,replacement,mark(replacement,'start',replacement.start)));
 opApply15(t.o,t.r,mark(s,'done',s.end,70));eq(lifeTotals8(t.o).collected,70);eq(lifeTotals8(t.o).accepted,0);
 eq(t.r.jobs.find(j=>j.id===s.id).actual,70);ok(valid(db));persist();
 db=normalize(JSON.parse(localStorage.getItem(KEY)));ok(valid(db));eq(currentShift16().r.events.length,12);
 f.opDate=opPlus15(day(),1);const next=currentShift16();eq(next.r.target,148);ok(!opSaved15(next.o,next.r.date));eq(opRuns15().length,1);ok(!next.r.approved16);
 t=fresh();t.r.cfg.minCover16=100;t.r.target=250;ok(flowErrors16(t).some(x=>x.includes('Покрытие')));t.r.cfg.budget16=55;ok(flowErrors16(t).some(x=>x.includes('лимит')));
 t.r.jobs[0].reserves=[];ok(flowErrors16(t).some(x=>x.includes('запасных')));t.r.cfg.strictReserve16=0;ok(!flowErrors16(t).some(x=>x.includes('запасных')));
 t=fresh();ok(logicCommit15({...logicCurrent15().values,fleet16:10,taxi16:2.5,accept16:85,pay16:3},'test'));t=currentShift16();eq(t.r.cfg.devices,10);eq(t.r.cfg.kmRate,2.5);eq(t.r.cfg.yieldPct,85);eq(t.r.cfg.wage,3);ok(t.r.devices<=10);
 t=fresh();const first=t.r.jobs[0];opApply15(t.o,t.r,mark(first,'depart',first.crew[0].depart+18));eq(t.r.events[0].delay16,18);ok(t.r.alerts.some(x=>x.includes('позже плана')));
 t=fresh();ok(confirmShift16(t));t=currentShift16();const person=db.people.find(x=>x.id===t.r.jobs[0].crew[0].personId);person.paused=true;
 ok(!launchShift16(t));eq(t.raw.stage,'review');ok(!t.raw.plan);
 console.log('PASS',n,'flow16, training, reservation, repeated approval, incompatible changes, 20 → 15, remaining, rule application and storage');
})()
