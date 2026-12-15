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
 console.log('PASS · '+n+' Reviews checks · preview isolation, launch, ownership, decisions, histories, CSV, payroll and live data integrity')
})()
