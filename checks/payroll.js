(()=>{
 let n=0,msg='';
 const ok=(v,label)=>{assert.ok(v,label||msg);n++};
 const eq=(a,b,label)=>{assert.deepStrictEqual(a,b,label||msg);n++};
 render=()=>{};toast=t=>{msg=t};view='planning';KEY=trainingKey16;readError=false;storable=true;
 const today=day(),month=today.slice(0,7),next=pyAddMonth21(month,1);
 const row=(key,m=month,data=db)=>payRows21(m,data).find(r=>r.id===key);
 const record=(key,m=month)=>pyRecord21(key,m,db);
 const submit=(expected,action,args={},m=month)=>pyApply21(db,m,expected,action,args);
 const apply=(key,action,args={},m=month)=>{
  eq(submit([row(key,m)],action,args,m),'',action);ok(validPayroll21(db),action+' generated invalid payroll')
 };
 const reject=(expected,action,args={},m=month)=>{
  const before=JSON.stringify(db.payroll21);
  ok(submit(expected,action,args,m),'Expected rejection · '+action);
  eq(JSON.stringify(db.payroll21),before,action+' changed state after rejection')
 };
 const payment=(amount,kind='salary')=>({amount,kind,date:today,method:'bank',note:'Проверено'});
 const profile=(pid,changes={})=>({...pyDefault21(db.people.find(p=>p.id===pid),month,payFacts21(month).get(pid)),...changes});
 // Existing manual amounts stay manual without duplicating a newly imported shift.
 db=trainingDb16();delete db.payroll21;
 const legacy=db.people[0];legacy.pay[month]={collected:120,accepted:80,rate:1.5,bonus:.5};
 ok(validPayroll21(db));eq(row(legacy.id).source,'manual');eq(row(legacy.id).gross,220);
 eq(row(legacy.id).work,0);eq(row(legacy.id).issues,[]);eq(row(legacy.id).status,'draft');
 eq(row(legacy.id,next).collected,0);eq(row(legacy.id,next).status,'check');eq(db.payroll21,undefined);
 eq(pyAddMonth21('2026-12',1),'2027-01');eq(pyAddMonth21('2027-01',-1),'2026-12');
 // Exercise launch and the actual journal. The plan and its reservation add no wages.
 db=trainingTeam20(trainingDb16());f={...blankFilters(),orderId:'train16_main'};opDraft15=null;
 const staff=db.people.filter(p=>!operator20(p));
 const [admin,second,third]=staff.map(p=>p.id);
 const expectedHead=row(admin);ok(expectedHead.net>0);eq(expectedHead.net,expectedHead.salary);
 eq(row(admin,next).salary,expectedHead.salary);
 ok(confirmShift16(currentShift16()));eq(payFacts21(month).size,0);
 ok(launchShift16(currentShift16()));const {r,o}=currentShift16();
 const job=()=>r.jobs.find(j=>j.siteId==='samsa');
 const [lead,helper]=job().crew.map(l=>l.personId);
 eq(row(lead).minutes,0);eq(row(lead).work,0);eq(row(lead).collected,0);eq(row(lead).status,'check');
 reject([row(admin),row(lead)],'approve');ok(!record(admin));
 opSimulate15(o,r,'samsa');ok(row(lead).minutes>0);eq(row(lead).collected,0);
 const active=row(lead);ok(active.issues.length>0);reject([active],'approve');
 opApply15(o,r,{scope:r.id,id:id(),source:'manual',personId:lead,jobId:job().id,type:'done',
  minute:job().end,at:Date.parse(r.date+'T00:00:00+05:00')+job().end*60000,hours:job().hours});
 reject([active],'approve');
 const facts=payFacts21(month),a=facts.get(lead),b=facts.get(helper);
 eq(a.collected+b.collected,75);eq(a.collected,37.5);
 eq(a.minutes,job().start-job().crew[0].depart);eq(a.issues,[]);
 eq(a.work,Math.round(a.minutes*Math.round(job().crew[0].rate*100)/60)/100);
 eq(row(lead).minutes,a.minutes);eq(row(lead).work,a.work);eq(row(lead).source,'auto');
 eq(row(lead).visits.length,1);eq(row(lead).visits[0].shift,1);
 eq(row(lead).visits[0].site,job().name);eq(row(lead).status,'draft');
 // Two otherwise identical visits on different projects must retain only the rounded monthly amount.
 const mixed={people:clone(db.people),orders:[],runs15:[1,2].map(k=>({
  id:'visit'+k,orderId:'project'+k,date:today,cfg:{shift18:k},
  jobs:[{id:'j',name:'Замена',mode:'high',state:'done',actual:1,crew:[{personId:lead,rate:1}]}],
  events:['depart','arrive','start','done'].map((type,i)=>({type,minute:500*k+[0,0,1,61][i],personId:lead,jobId:'j'}))
 }))};
 mixed.people.find(p=>p.id===lead).pay={};
 const combined=row(lead,month,mixed);
 eq(combined.minutes,2);eq(combined.collected,2);eq(combined.work,.03);
 eq(combined.visits.map(v=>v.work),[.02,.01]);
 eq(pyApply21(mixed,month,[combined],'approve'),'');ok(validPayroll21(mixed));
 const person=db.people.find(p=>p.id===lead),originalRate=person.dispatch.rate;
 person.dispatch.rate=99;eq(row(lead).work,a.work);person.dispatch.rate=originalRate;
 person.pay[month]={collected:20,accepted:15,rate:2,bonus:.5};
 eq(row(lead).source,'manual');eq(row(lead).collected,20);eq(row(lead).work,0);
 eq(row(lead).net,47.5);eq(row(lead).status,'check');reject([row(lead)],'approve');
 const manual=profile(lead,{source:'manual',minutes:90,wage:4,includeWork:true});
 reject([row(lead)],'edit',{input:manual});manual.comment='Контроль по табелю';
 apply(lead,'edit',{input:manual});eq(row(lead).net,53.5);eq(row(lead).work,6);
 eq(row(lead).status,'draft');eq(row(lead,next).minutes,0);eq(row(lead,next).collected,0);
 const departure=r.events.find(e=>e.jobId===job().id&&e.type==='depart'&&e.personId===lead);
 departure.minute++;eq(row(lead).status,'check');ok(row(lead).warnings.length);
 reject([row(lead)],'approve');departure.minute--;eq(row(lead).status,'draft');
 const auto=profile(lead,{source:'auto',minutes:600,includeWork:true,collected:500,accepted:30,
  rate:2,bonusRate:.5,extra:25,deduction:5,comment:'Премия и корректировка'});
 for(const patch of [{source:'invalid'},{minutes:-1},{salary:-3},{rate:1.111},{comment:''},
  {accepted:38},{extra:-2},{deduction:99999},{wage:NaN},{bonusRate:'1'}]){
  reject([row(lead)],'edit',{input:{...auto,...patch}})
 }
 apply(lead,'edit',{input:auto});
 eq(row(lead).collected,37.5);eq(row(lead).minutes,a.minutes);eq(row(lead).work,a.work);
 eq(row(lead).base,75);eq(row(lead).bonus,15);
 eq(row(lead).gross,pySum21([a.work,115],v=>v));eq(row(lead).net,pySum21([a.work,110],v=>v));
 eq(row(lead).status,'draft');eq(person.pay[month].collected,20);
 departure.minute++;
 eq(row(lead).status,'check');ok(row(lead).warnings.length);reject([row(lead)],'approve');
 departure.minute--;eq(row(lead).status,'draft');
 apply(lead,'reset');eq(row(lead).edited,false);eq(row(lead).source,'manual');eq(row(lead).status,'check');
 apply(lead,'edit',{input:auto});
 // All-or-nothing approvals, stale UI state and payment constraints.
 const stale=row(lead);reject([stale,stale],'approve');reject([],'approve');reject([stale],'approve',{},next);
 reject([stale],'record',payment(1));reject([stale],'record',payment(0,'advance'));
 reject([stale],'record',payment(.001,'advance'));reject([stale],'record',payment(99999,'advance'));
 reject([stale],'record',{...payment(10,'advance'),date:opPlus15(today,1)});
 reject([stale],'record',{...payment(1,'advance'),method:'invalid'});
 reject([stale],'record',{...payment(1,'advance'),method:['cash']});
 reject([stale],'record',payment(1,['advance']));
 apply(lead,'record',payment(10.01,'advance'));
 eq(row(lead).status,'draft');eq(row(lead).paid,10.01);
 reject([stale],'record',payment(10.01,'advance'));reject([row(second),stale],'approve');
 ok(!record(second));eq(record(lead).payments.length,1);
 reject([row(lead)],'edit',{input:{...manual,collected:0,accepted:0,minutes:0}});
 apply(lead,'reset');eq(row(lead).paid,10.01);apply(lead,'edit',{input:auto});
 const prelock=row(lead);
 eq(submit([prelock,row(admin)],'approve'),'');ok(validPayroll21(db));
 eq(row(lead).status,'partial');eq(row(admin).status,'approved');
 eq(row(lead).remaining,(pyC21(row(lead).net)-1001)/100);ok(record(lead).snapshot);
 eq(row(lead).warnings,[]);ok(valid(db));
 reject([prelock],'approve');reject([row(lead)],'approve');
 reject([row(lead)],'edit',{input:manual});reject([row(lead)],'reset');
 reject([row(lead)],'record',payment(1,'advance'));reject([row(lead)],'record',payment(row(lead).net));
 const frozen=clone(row(lead)),adminProfile=db.people.find(p=>p.id===admin);
 const adminSalary=row(admin).salary;
 const revised=clone(db);
 const compensation=revised.people.find(p=>p.id===admin).pay[month];
 Object.assign(compensation,{salary:adminSalary-1,rate:1,collected:1,accepted:0});
 eq(row(admin,month,revised).net,adminSalary);ok(row(admin,month,revised).warnings.length);
 adminProfile.pay[month].salary=adminSalary+100;
 eq(row(admin).salary,adminSalary);ok(row(admin).warnings.length);eq(row(admin,next).salary,adminSalary+100);
 departure.minute++;eq(row(lead).minutes,frozen.minutes);eq(row(lead).net,frozen.net);
 ok(row(lead).warnings.length);ok(validPayroll21(db));departure.minute--;eq(row(lead).warnings.length,0);
 const prepayment=row(lead);
 apply(lead,'record',payment(1.02));eq(row(lead).paid,11.03);
 reject([prepayment],'record',payment(1.02));
 apply(lead,'record',payment(row(lead).remaining));eq(row(lead).status,'paid');
 eq(row(lead).paid,row(lead).net);eq(row(lead).remaining,0);reject([row(lead)],'record',payment(1));
 const last=record(lead).payments.at(-1);
 reject([row(lead)],'void',{id:last.id,reason:' '});reject([row(lead)],'void',{id:'unknown',reason:'Ошибка'});
 apply(lead,'void',{id:last.id,reason:'Повторная запись'});eq(row(lead).paid,11.03);
 eq(row(lead).status,'partial');eq(record(lead).payments.length,3);ok(record(lead).payments.at(-1).voided);
 reject([row(lead)],'void',{id:last.id,reason:'Повтор'});reject([row(lead)],'reopen',{reason:' '});
 apply(lead,'reopen',{reason:'Уточнение объёма'});eq(row(lead).status,'draft');eq(row(lead).paid,11.03);
 eq(record(lead).snapshot,null);ok(record(lead).history.length>=9);apply(lead,'approve');
 apply(lead,'record',payment(row(lead).remaining));eq(row(lead).status,'paid');
 apply(admin,'reopen',{reason:'Изменился оклад'});eq(row(admin).salary,adminSalary+100);
 apply(admin,'approve');apply(admin,'approve',{},next);
 eq(row(admin,next).status,'approved');eq(row(admin).status,'approved');eq(row(lead,next).paid,0);
 eq(row(third).status,'draft');
 // A justified full deduction settles the month without a fictitious payment.
 const withheld=profile(third,{deduction:row(third).salary,comment:'Удержание по согласованию'});
 ok(withheld.salary>0);reject([row(third)],'edit',{input:{...withheld,comment:' '}});
 reject([row(third)],'edit',{input:{...withheld,deduction:withheld.salary+.01}});
 apply(third,'edit',{input:withheld});
 eq(row(third).net,0);eq(row(third).gross,withheld.salary);eq(row(third).status,'draft');
 apply(third,'approve');eq(row(third).status,'paid');eq(row(third).remaining,0);
 eq(row(third).paid,0);eq(record(third).payments.length,0);reject([row(third)],'record',payment(.01));
 eq(row(third,next).net,withheld.salary);
 // Restored snapshots, monthly keys, payment identities and history must agree.
 const backup=normalize(JSON.parse(JSON.stringify(db)));ok(valid(backup));ok(validPayroll21(backup));
 eq(row(lead,month,backup).paid,row(lead).net);eq(row(lead,month,backup).status,'paid');
 for(const change of [
  (v,d)=>d.payroll21.push(clone(v)),v=>v.id='nobody',v=>v.month='2026-13',
  v=>v.input.source='bad',v=>v.input.wage=-1,v=>v.history[0].at='oops',
  v=>v.snapshot.approvedAt=0,v=>v.payments[0].method=['bank'],v=>v.payments[0].kind=['advance'],
  v=>v.snapshot.id='someone_else',v=>v.snapshot.gross++,v=>v.snapshot.net++,v=>v.snapshot.work++,
  v=>v.snapshot.visits[0].date='0001-01-01',v=>v.snapshot.visits[0].shift=3,
  v=>v.snapshot.visits[0].rate++,v=>v.snapshot.visits[0].from++,
  v=>v.snapshot.visits[0].collected++,v=>v.snapshot.visits[0].minutes++,
  v=>v.payments[0].amount++,v=>v.payments[0].amount=0,v=>v.payments[0].amount=.001,
  v=>v.payments[0].date='2026-02-30',v=>v.payments[0].kind='other',v=>v.payments[0].method='unknown',
  v=>v.payments[1].id=v.payments[0].id,v=>v.payments[2].voidReason=''
 ]){
  const copy=clone(backup);change(pyRecord21(lead,month,copy),copy);ok(!validPayroll21(copy),'Invalid backup · '+change)
 }
 ok(valid(backup));ok(validPayroll21(backup));
 // The offline runner supplies a private storage stub for each check.
 const {getItem,setItem}=localStorage,post=()=>pyPost21(month,[row(second)],'approve',{});
 const before=JSON.stringify(db);
 try{
  tgStale15=true;ok(post());eq(JSON.stringify(db),before);tgStale15=false;
  localStorage.getItem=()=>JSON.stringify({payroll21:[]});
  ok(post());eq(JSON.stringify(db),before);
  localStorage.getItem=()=>before;
  localStorage.setItem=()=>{throw Error('Quota exceeded')};
  ok(post());eq(JSON.stringify(db),before);eq(storable,false);
  localStorage.setItem=setItem;
  eq(post(),'');eq(storable,true);eq(row(second).status,'approved');
  ok(validPayroll21(JSON.parse(getItem(KEY))));eq(row(second,month,JSON.parse(getItem(KEY))).status,'approved')
 }finally{localStorage.getItem=getItem;localStorage.setItem=setItem}
 console.log('PASS · '+n+' Payroll checks · live work, manual sources, approval, advances, payments, reversals, legacy data and restore')
})();
