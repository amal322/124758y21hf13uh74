(async()=>{
 let n=0;
 const eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++},ok=(x,m)=>{assert.ok(x,m);n++};
 let messages=[];
 toast=x=>messages.push(x);render=()=>{};view='planning';KEY=trainingKey16;
 db=trainingDb16();f=blankFilters();opDraft15=null;storable=true;readError=false;
 let calls=0;api8=async()=>{calls++;throw Error('Unexpected external call')};
 const raw=db.orders[0];eq(nightDay17(raw),opPlus15(day(),1));
 nightAction17('night17Order',raw.id);
 eq(f.opTab,'night');eq(f.opDate,opPlus15(day(),1));
 const t=currentShift16();eq(t.r.hours,218);eq(t.r.devices,50);
 const routes=nightRoutes17(t.r);eq(routes.length,5);eq(routes.flatMap(g=>g.stops).length,6);
 ok(nightPage17(t.o,t.r).includes('Сохранить и разослать'));ok(!raw.plan);
 nightWait17=async()=>{};await nightAction17('night17Send');
 const p=currentShift16();ok(p.r.approved16);eq(p.raw.stage,'review');eq(db.runs15.length,0);
 eq(calls,0);eq(p.r.night17.operators.length,5);ok(p.r.night17.operators.every(g=>g.status==='sample'));
 ok(valid(db));eq(flowRecheck16(p),[]);eq(rvFeed17().visits.length,0);
 eq(rvFeed17().events.filter(x=>x.title.includes('бриф')).length,5);
 ok(launchShift16(p));eq(raw.stage,'active');eq(db.runs15.length,1);
 const run=opRuns15()[0];eq(run.date,nightTomorrow17());eq(run.night17.operators.length,5);
 const bakery=run.jobs.find(j=>j.siteId==='samsa');eq(bakery.devices,20);eq(bakery.reserves[0].next17.length,3);
 opSimulate15(raw,run,'samsa');const first=run.jobs.find(j=>j.fromJob===bakery.id);
 eq(first.devices,5);eq(first.hours,25);eq(first.reserves.length,3);
 const site=findLoc(bakery.siteId);ok(incidentOpen17(site));eq(site.status,'green');eq(site.cap,20);eq(site.incident17.remaining,15);
 ok(mapLine(site).includes('Сбой'));ok(rowView(site,[]).includes('affected17'));
 incidentRehearse17(raw,run,first.id);
 const second=run.jobs.find(j=>j.fromJob===first.id),blocked=findLoc(first.siteId);
 eq(second.devices,5);eq(second.hours,25);eq(run.hours,218);eq(run.devices,50);
 ok(first.reserves.some(b=>b.siteId===second.siteId));eq(blocked.status,'red');
 ok(incidentOpen17(blocked));ok(incidentPanel17(blocked).includes(second.name));ok(incidentTag17(blocked).includes('недоступна'));
 eq(run.jobs.find(j=>j.id===first.id).state,'issue');eq(run.baseline.find(j=>j.id===bakery.id).devices,20);
 const ui=timeline15('gantt',run,raw);ok(ui.includes('Замена II'));ok(ui.includes('Сбой'));
 const events=rvFeed17().events.filter(e=>e.e?.type==='issue');
 eq(events.length,2);for(const x of events)ok(x.text.includes(' · 5 устр.'));
 ok(valid(db));persist();const stored=JSON.parse(localStorage.getItem(KEY));ok(valid(stored));eq(stored.locs.find(l=>l.id===first.siteId).status,'red');
 eq(calls,0);incidentAction17('incident17Restore',first.siteId);eq(blocked.status,'yellow');ok(!incidentOpen17(blocked));
 eq(run.jobs.find(j=>j.id===first.id).state,'issue');ok(valid(db));
 opDemoDb15=null;
 withDemo15((o,r)=>{
  opSimulate15(o,r);const b=r.jobs.find(j=>j.fromJob);incidentRehearse17(o,r,b.id);
  ok(r.jobs.find(j=>j.fromJob===b.id));eq(r.hours,218);eq(r.devices,50);ok(valid(db))
 });
 // Test the dispatcher's route/status/withdraw UI against fake Bot API replies.
 KEY=workspaceKey16;db=trainingDb16();delete db.training16;opDraft15=null;
 f={...blankFilters(),orderId:db.orders[0].id,opTab:'night',opDate:nightTomorrow17()};
 const fresh=currentShift16(),ops=nightRoutes17(fresh.r).map(g=>({personId:g.personId,status:'sent'}));
 let sent=0,checks=0,withdrawn=0;telegramReady15=()=>true;
 telegramBrief17=async payload=>{
  sent++;ok(payload.confirmed);eq(payload.started,false);eq(payload.tasks.length,6);eq(payload.training,false);
  return {operators:ops.map(x=>({...x,status:'pending'})),pending:5}
 };
 telegramBriefStatus17=async()=>{checks++;return {operators:ops,pending:0}};
 telegramWithdraw17=async()=>{withdrawn++;return {operators:ops.map(x=>({...x,status:'withdrawn'})),pending:0}};
 await nightExecute17(fresh,'send');const x=currentShift16();
 eq(sent,1);eq(checks,1);eq(x.r.night17.operators.length,5);eq(x.raw.stage,'review');ok(!launchShift16(x));ok(valid(db));
 await nightExecute17(x,'withdraw');eq(withdrawn,1);ok(!currentShift16().r.approved16);
 ok(valid(db));eq(opRuns15().length,0);eq(proposals16()[0].history[0].night17.operators[0].status,'withdrawn');
 console.log('PASS · '+n+' evening hand-off, two-level recovery, location flags, Reviews history and mocked Telegram checks')
})()
