(()=>{
 const realKey=KEY,today=day(),stamp=Date.parse(today+'T00:00:00+05:00');
 const at=minute=>stamp+minute*60000;
 const fact=(key,minute=600)=>agentFacts24(key,at(minute));
 const m=(key,minute)=>fact(key,minute).metrics;
 const roles=['ops','sales','plan','review','hr','finance','connect'];
 const equal=assert.deepStrictEqual,ok=assert.ok;
 const secret='SECRET-MUST-NOT-APPEAR';
 api8=()=>{throw Error('No network calls in monitoring')};
 assert.throws(()=>fact('lead'));assert.throws(()=>fact('__proto__'));

 // Empty operational DB and training DB share code, never feed each other.
 for(const k of roles)ok(fact(k).summary);
 KEY=trainingKey16;
 db=trainingPayroll21(trainingTeam20(trainingDb16()));
 db.people[0].name=db.locs[0].name=db.orders[0].name=secret;
 Object.assign(integr8,{available:true,connected:true,llm:true,errors:[secret],workspace:secret});
 const snapshot=JSON.stringify(db);
 for(const key of roles){
  const result=fact(key);
  equal(result,fact(key));
  ok(result.tip&&result.summary);
  ok(!JSON.stringify(result).includes(secret));
  ok(Object.values(result.metrics).every(x=>Number.isFinite(x)&&x>=0));
  for(const s of result.signals)ok(s.id&&s.title&&s.detail&&['warn','bad'].includes(s.severity))
 }
 equal(JSON.stringify(db),snapshot);
 equal(m('connect').service,0);equal(m('connect').slack,0);
 equal(m('sales').contracts,1);equal(m('sales').orders,2);equal(m('sales').dueSoon,1);
 equal(m('review').open,0);equal(m('plan').shiftsToday,0);
 const ops0=fact('ops'),hr0=fact('hr');
 equal(hr0.metrics.employees,db.people.length);equal(hr0.metrics.operators,operators20().length);
 equal(ops0.metrics.sites,ops0.metrics.green+ops0.metrics.yellow+ops0.metrics.red);

 const month=today.slice(0,7),rows=payRows21(month).filter(r=>r.approvedAt);
 const finance=m('finance');
 equal(finance.approvedNetUsd,pySum21(rows,r=>r.net));equal(finance.paidUsd,pySum21(rows,r=>r.paid));
 equal(finance.dueUsd,pySum21(rows,r=>r.remaining));ok(finance.paid+finance.partial>0);
 view='people';f={hrPay20:true,hrMonth:pyAddMonth21(month,1)};
 equal(m('finance').approvedNetUsd,0);equal(fact('hr'),hr0);equal(fact('ops'),ops0);
 view='home';f=blankFilters();
 for(const p of operators20())p.paused=true;
 equal(m('hr').scheduledToday,0);ok(fact('hr').signals.some(s=>s.id.startsWith('hr-roster')));
 equal(fact('ops'),ops0);
 db.orders[0].due=opPlus15(today,-1);db.orders[0].owner='';
 equal(m('sales').overdue,1);equal(m('sales').withoutOwner,1);
 const o=db.orders[0];
 o.stage='active';o.plan={lines:[{target:1,collected:2,accepted:0},{target:4,collected:3,accepted:0}]};
 equal(m('sales').finished,0);equal(m('sales').overdue,1);
 o.plan.lines[1].collected=4;
 equal(m('sales').finished,1);equal(m('sales').overdue,0);equal(m('sales').withoutOwner,0);
 const loc=db.locs[0];
 db.locs=[{...loc,cats:[0,1],collection:{type:'self',hours:5,band:''},collectionByL2:{1:{type:'assisted',hours:4,band:''}},incident17:{full:true}}];
 equal(m('ops').supervised,1);equal(m('ops').openIncidents,1);
 db.locs[0].incident17.closedAt=at(580);equal(m('ops').openIncidents,0);

 // Missing confirmations are counted once per person after the saved
 // tolerance, for real launches only. A proposal creates no volume.
 const j={id:'j',state:'planned',siteId:'a',status:'green',reserves:[],hours:10,start:550,end:590,crew:[{personId:'p',depart:500,arrive:520}]};
 const r={date:today,id:'a',launchedAt16:at(400),cfg:{shift18:1,late16:15,greenReserve:1},events:[],jobs:[j],baseline:[clone(j)]};
 db.runs15=[r];
 db.proposals16=[{date:today,approved:{...clone(r),cfg:{...r.cfg,shift18:2},approved16:true}}];
 equal(m('plan').lateMarks,0);equal(m('plan').lateStarts,0);
 KEY=realKey;db={runs15:db.runs15,proposals16:db.proposals16};
 equal(m('plan',514).lateMarks,0);equal(m('plan',515).lateMarks,1);
 equal(m('plan',515).lateStarts,1);equal(m('plan').confirmedToday,1);equal(m('plan').plannedHours,10);
 equal(m('plan').reserveGap,1);
 j.reserves.push({siteId:'b',blockers:[],devices:1,hours:3});
 equal(m('plan').reserveGap,0);
 r.events.push({jobId:'j',personId:'p',minute:516,type:'depart'});
 equal(m('plan',516).lateMarks,0);equal(m('plan',535).lateMarks,1);
 j.state='done';j.actual=9.25;
 db.proposals16=[];
 const r2={...clone(r),id:'b',cfg:{...r.cfg,shift18:2}};
 db.runs15.push(r2,{...clone(r),date:opPlus15(today,-1)});
 equal(m('plan').shiftsToday,2);equal(m('plan').plannedHours,20);
 equal(m('plan').collectedHours,18.5);equal(m('plan').lateMarks,0);
 equal(m('plan',1440).shiftsToday,0);
 equal(m('connect').slack,1);equal(m('connect').errors,1);ok(!JSON.stringify(fact('connect')).includes(secret));
 apiErr8=secret;equal(m('connect').service,0);ok(!JSON.stringify(fact('connect')).includes(secret));

 // Use the app's real Reviews feed and its independent decision history.
 db=trainingPayroll21(trainingTeam20(trainingDb16()));KEY=trainingKey16;
 rvSample22();
 withDemo15(()=>{
  const before=JSON.stringify(db),module=rvFeed17(),a=agentFacts24('review');
  ok(a.metrics.open>0);equal(a.metrics.unread,reviewsCount17(module));
  equal(a.metrics.critical,module.items.filter(x=>x.priority==='bad'&&x.status!=='resolved').length);
  equal(JSON.stringify(db),before)
 });
 equal(m('review').open,0);
 console.log('Agent projections · seven scopes, permissions, daily timing, payroll, read-only checks passed')
})()
