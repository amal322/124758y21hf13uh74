(()=>{
 let n=0,calls=0;
 const ok=(v,m)=>{assert.ok(v,m);n++},eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++};
 render=()=>{};toast=()=>{};api8=()=>{calls++;throw Error('No service requests expected')};
 view='planning';KEY=trainingKey16;storable=true;readError=false;
 db=trainingPayroll21(trainingTeam20(trainingDb16()));f=blankFilters();opDraft15=null;
 const modeKey=rvScope17(),src=JSON.stringify(db),table=JSON.stringify(db.payroll21);
 ok(valid(db));ok(db.payroll21.length);eq(db.runs15.length,0);
 // A temporary preview must not add a shift to the training or live workspace.
 rvInit22();ok(f.opReviews);ok(f.demoReview17);
 const demo=rvPageFeed17(),sample=rvModel22(demo);
 ok(demo.prefs.fixture);ok(sample.signals.length);ok(sample.jobs.length);
 ok(sample.metrics.plan>0);ok(sample.metrics.fact>0);ok(sample.metrics.active>0);
 ok(sample.events.some(e=>e.e.type==='setupEnd'&&e.text.includes('Личная настройка')));
 // An overdue event remains reviewable, but is not a live recording.
 const past22={...sample.jobs.find(x=>x.j.state==='recording'),rehearsal:false};
 const old22=rvSummary22([past22],[],'2099-01-01');
 eq(old22.active,0);eq(old22.devices,0);eq(old22.gap,old22.plan);
 const closed22=(id,actual)=>({...past22,r:{...past22.r,id,baseline:[{hours:10}]},j:{...past22.j,state:'done',actual}});
 const scoped22=rvSummary22([closed22('a',5),closed22('b',15)],[]);
 eq(scoped22.plan,20);eq(scoped22.fact,20);eq(scoped22.gap,5);
 const sampleCount=sample.events.length;
 rvSample22();eq(rvPageFeed17().events.length,sampleCount);
 eq(rvStore22(demo,[sample.signals[0]],'ack'),'' );
 eq(rvHistory22(rvPageFeed17()).length,1);
 eq(localStorage.getItem(modeKey)==null,true);eq(JSON.stringify(db),src);
 ok(rvCsv22(sample).includes('Пример смены'));
 // Start a real training shift through the same confirmation gates as dispatch.
 f={...blankFilters(),orderId:'train16_main'};
 ok(confirmShift16(currentShift16()));eq(rvFeed17().visits.length,0);
 ok(launchShift16(currentShift16()));const {r,o}=currentShift16();
 opSimulate15(o,r,'samsa');ok(valid(db));eq(db.runs15.length,1);
 f=blankFilters();rvInit22();ok(!f.demoReview17);
 const before=JSON.stringify(db),wages=JSON.stringify(payRows21(r.date.slice(0,7)));
 const model=()=>rvModel22(rvPageFeed17());
 const all=model(),signal=all.signals.find(x=>x.event?.type==='issue');
 ok(!all.feed.prefs.fixture);eq(all.decisions.length,0);ok(signal);
 eq(signal.status,'new');eq(all.metrics.plan,218);eq(all.metrics.fact,0);
 eq(all.metrics.gap,0);ok(all.metrics.active>0);ok(all.metrics.team>=1);
 eq(signal.visit.j.siteId,'samsa');ok(signal.visit.j.crew.length>1);
 const owner=db.people.find(p=>!operator20(p)),other=db.people.find(p=>p.id!==owner.id);
 const item=()=>model().signals.find(x=>x.id===signal.id);
 const put=(action,args)=>{const m=model();return rvStore22(m.feed,[m.signals.find(x=>x.id===signal.id)],action,args)};
 const rejected=(action,args)=>{
  const prior=localStorage.getItem(modeKey);ok(put(action,args),action+' should be rejected');
  eq(localStorage.getItem(modeKey),prior);eq(JSON.stringify(db),before)
 };
 rejected('assign',{owner:'unknown-id'});rejected('note',{note:'  '});
 rejected('note',{note:'x'.repeat(901)});rejected('reopen');rejected('unknown');
 readError=true;rejected('ack');readError=false;
 eq(put('seen'), '');eq(item().status,'seen');eq(model().metrics.fresh,all.metrics.fresh-1);
 rejected('seen');
 eq(put('assign',{owner:owner.id,note:'Проверить резерв'}),'');
 eq(item().status,'ack');eq(item().owner,owner.id);eq(item().ownerName,owner.name);
 eq(item().history.length,2);eq(item().history[0].ownerName,owner.name);
 eq(item().history[0].action,'assign');eq(item().history[0].site,'samsa');
 ok(rvStore22(model().feed,[signal],'resolved'),'Stale status must fail');
 eq(item().status,'ack');eq(item().history.length,2);
 f.rvOwner22=owner.id;ok(model().list.some(x=>x.id===signal.id));
 f.rvOwner22=other.id;ok(!model().list.some(x=>x.id===signal.id));
 f.rvOwner22='-';ok(!model().list.some(x=>x.id===signal.id));
 f.rvOwner22='';f.rvQuery22=owner.name.toUpperCase();ok(model().list.some(x=>x.id===signal.id));
 f.rvQuery22='';f.rvCase17='open';ok(model().list.some(x=>x.id===signal.id));
 const note='=1+1; "перенос"\r\nстрока';
 eq(put('note',{note}),'');eq(item().history[0].note,note);eq(item().status,'ack');
 const signalCsv=rvCsv22(model());
 ok(signalCsv.startsWith('\ufeff'));ok(signalCsv.includes('Учебная база'));
 ok(signalCsv.includes("\"'=1+1; \"\"перенос\"\" строка\""));ok(!signalCsv.includes('\r\nстрока'));
 eq(put('resolved',{note:'Резерв начал запись'}),'');
 eq(item().status,'resolved');eq(item().owner,owner.id);eq(model().metrics.open,all.metrics.open-1);
 ok(!model().list.some(x=>x.id===signal.id));rejected('resolved');rejected('ack');
 f.rvCase17='resolved';ok(model().list.some(x=>x.id===signal.id));f.rvCase17='';
 rvLocal17=null;eq(item().status,'resolved');eq(item().history.length,4);eq(item().ownerName,owner.name);
 eq(put('reopen',{note:'Нужна сверка'}),'');eq(item().status,'ack');
 eq(put('assign',{owner:other.id}),'');eq(item().ownerName,other.name);
 eq(put('resolved',{note:'Сверено'}),'');eq(item().history.length,7);
 eq(item().history.find(h=>h.note==='Проверить резерв').ownerName,owner.name);
 // The signal can disappear after a subsequent mark. The decision log remains
 // searchable by its recorded day, shift, order, site, and crew.
 f.rvTab17='decisions';
 const vanished={...rvPageFeed17(),items:[],visits:[],events:[]};
 const decisions=()=>rvModel22(vanished).decisions;
 eq(decisions().length,7);eq(rvModel22(vanished).list.length,0);
 eq(decisions()[0].shift,shiftNo18(r));eq(decisions()[0].name,signal.visit.j.name);
 Object.assign(f,{rvOrder17:r.orderId,reviewDate17:r.date,rvSite17:'samsa',rvShift18:String(shiftNo18(r)),rvPerson17:signal.visit.j.crew[1].personId});
 eq(decisions().length,7);
 for(const [field,value] of Object.entries({rvOrder17:'other',reviewDate17:opPlus15(r.date,1),rvSite17:'other',rvShift18:'2',rvPerson17:'outside'})){
  const saved=f[field];f[field]=value;eq(decisions().length,0,field+' mismatch');f[field]=saved
 }
 const csv=rvCsv22(rvModel22(vanished));
 eq(csv.split('\r\n').length,9);ok(csv.includes("\"'=1+1; \"\"перенос\"\" строка\""));
 ok(csv.includes('Проверить резерв'));ok(csv.includes(owner.name));ok(csv.includes(other.name));
 f=blankFilters();
 for(const tab of ['events','team','metrics']){
  f.rvTab17=tab;const m=model(),data=rvCsv22(m);
  ok(data.includes('Учебная база'));ok(!data.includes('Пример смены'));
  eq(data.split('\r\n').length-2,tab==='events'?m.events.length:m.jobs.reduce((s,v)=>s+v.j.crew.length,0));
 }
 const pid=signal.visit.j.crew[0].personId;
 f.rvPerson17=pid;eq(rvCsv22(model()).split('\r\n').length-2,model().jobs.length);
 f=blankFilters();eq(JSON.stringify(db),before);
 eq(JSON.stringify(db.payroll21),table);eq(JSON.stringify(payRows21(r.date.slice(0,7))),wages);
 // The same event ID in the other workspace cannot inherit this decision.
 const persisted=localStorage.getItem(modeKey);
 KEY=workspaceKey16;rvLocal17=null;
 eq(rvHistory22(rvFeed17()).length,0);eq(rvPrefs17().entries[signal.id],undefined);
 ok(rvScope17()!==modeKey);eq(localStorage.getItem(rvScope17())==null,true);
 KEY=trainingKey16;rvLocal17=null;
 eq(localStorage.getItem(modeKey),persisted);eq(item().status,'resolved');
 eq(item().owner,other.id);eq(item().history.length,7);eq(JSON.stringify(db),before);eq(calls,0);
 // Two operators on one visit. Review the same local marks the dispatcher
 // would have accepted, without making the journal or the Payroll mutable.
 KEY=workspaceKey16;rvLocal17=null;f=blankFilters();
 const date='2032-02-11',at=m=>Date.parse(date+'T00:00:00+05:00')+m*60000;
 const team=['lead','assist'].map(personId=>({personId,name:personId,from:'База',depart:450,arrive:470,km:4}));
 const job={id:'j',siteId:'a',name:'Пекарня',state:'arrived',crew:team,devices:8,hours:32,mode:'self',setup:20,start:500,end:740,blockers:[]};
 const run={id:'shift',orderId:'order',date,cfg:{late16:10,start:450,end:840,shift18:2},launchedAt16:at(440),baseline:[clone(job)],jobs:[job],events:[],setup25:true};
 db={orders:[{id:'order',name:'Пример'}],people:[],runs15:[run]};
 const mark=(personId,type,minute,scope=run.id)=>run.events.push({scope,id:id(),jobId:job.id,personId,type,minute,at:at(minute),source:'telegram'});
 const project=m=>rvModel22(rvFeed17(at(m)));
 const personal=m=>project(m).signals.filter(x=>x.personal25);
 for(const p of team){mark(p.personId,'depart',450);mark(p.personId,'arrive',470)}
 eq(personal(489).length,0);eq(personal(490).length,2);
 mark('lead','setupStart',480);mark('assist','setupStart',481);mark('assist','setupEnd',494);
 eq(personal(509).length,0);
 const pending=personal(510);
 eq(pending.length,1);eq(pending[0].pid,'lead');ok(pending[0].text.includes('прошло 30 мин'));
 ok(rvInsight22(pending[0]).includes('Начало настройки'));
 run.cfg.late16=0;eq(personal(511).length,0);run.cfg.late16=10;
 mark('lead','setupEnd',511);mark('lead','photo',512);mark('lead','start',515);job.state='recording';
 eq(personal(516).length,1);eq(personal(516)[0].id,pending[0].id);
 const teamModel=project(516),teamRows=rvTeamRows22(teamModel.jobs,teamModel.signals);
 const person=pid=>teamRows.find(x=>x.id===pid);
 eq(person('assist').setup.actual,13);eq(person('assist').setup.delta,-7);eq(person('lead').setup.actual,31);
 eq(person('lead').setup.delta,11);eq(person('lead').visits[0].wait,10);
 eq(teamModel.jobs[0].timings.setup,45);ok(rvVisit17(teamModel.jobs[0]).includes('Личная настройка'));
 ok(rvTeamDetail22(person('assist')).includes('08:01–08:14'));
 ok(rvCsv22({...teamModel,status:'team'}).includes('"08:01";"08:14";13;'));
 ok(rvLog22(personal(516)[0]).includes('31 мин'));
 f.rvPerson17='assist';eq(personal(516).length,0);eq(project(516).metrics.team,1);
 eq(project(516).events.filter(e=>e.e.type==='setupEnd').length,1);
 // Missing marks remain a data-quality signal even when timing is off.
 // A different shift, a different operator and the group cannot fill the gap.
 run.cfg.late16=0;
 run.events.find(e=>e.personId==='assist'&&e.type==='setupEnd').scope='other';
 const missing=project(520),gap=missing.signals.find(x=>x.personal25);
 ok(gap);eq(gap.category22,'marks');eq(gap.pid,'assist');ok(gap.title.includes('окончания настройки'));
 const assistant=rvTeamRows22(missing.jobs,missing.signals)[0];
 eq(assistant.setup.count,0);eq(assistant.setup.actual,null);eq(assistant.warn,1);
 ok(rvCsv22({...missing,status:'team'}).includes('Нет отметки окончания настройки'));
 const original=JSON.stringify(db);
 eq(rvStore22(missing.feed,[gap],'ack'),'');eq(rvHistory22(missing.feed).length,1);
 f.rvPerson17='lead';eq(rvHistory22(missing.feed).length,0);eq(personal(520).length,0);
 f.rvPerson17='assist';eq(JSON.stringify(db),original);
 const prior=clone(run);prior.id='previous';prior.date='2032-02-10';delete prior.setup25;
 prior.events=prior.events.filter(e=>!['setupStart','setupEnd'].includes(e.type)).map(e=>({...e,scope:prior.id}));
 db.runs15=[prior];
 eq(personal(520).length,0);
 const legacy=rvTeamRows22(project(520).jobs)[0];
 eq(legacy.setup.actual,45);ok(rvTeamDetail22(legacy).includes('Подготовка бригады'));
 db.runs15.push(run);
 eq(rvTeamRows22(project(520).jobs)[0].setup.actual,null);
 const pairs=(a,b)=>rvPersonalSetup25([...a.map(minute=>({type:'setupStart',personId:'p',minute})),...b.map(minute=>({type:'setupEnd',personId:'p',minute}))],'p',470,515);
 for(const s of [pairs([480],[479]),pairs([480],[501,502]),pairs([469],[505]),pairs([480],[518])]){
  eq(s.minutes,null);ok(s.warning)
 }
 eq(pairs([480],[480]).minutes,0);
 console.log('PASS · '+n+' Reviews checks · preview isolation, launch, personal setup timing, gaps, ownership, decisions, histories, CSV, payroll and live data integrity')
})()
