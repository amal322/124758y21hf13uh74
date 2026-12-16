(async()=>{
 let n=0;
 const ok=(v,msg)=>{assert.ok(v,msg);n++},eq=(a,b,msg)=>{assert.deepStrictEqual(a,b,msg);n++};
 render=()=>{};toast=()=>{};view='planning';KEY=trainingKey16;
 db=trainingDb16();f={...blankFilters(),orderId:'train16_main'};opDraft15=null;storable=true;readError=false;
 ok(confirmShift16(currentShift16()));
 ok(!currentShift16().r.setup25);
 ok(launchShift16(currentShift16()));
 const {o,r}=currentShift16();
 eq(r.setup25,true);ok(valid(db));
 const job=()=>r.jobs.find(j=>j.siteId==='samsa'),site=job();
 const [lead,helper]=site.crew,at=site.start-site.setup;
 const entry=(p,type,minute,extra={})=>({scope:r.id,jobId:site.id,id:id(),type,personId:p.personId,minute,
  at:Date.parse(r.date+'T00:00:00+05:00')+minute*60000,...extra});
 const rejects=(...args)=>ok(opEventError15(r,job(),entry(...args)),args[1]+' should fail');
 const payload=p=>opPayload15(o,r).tasks.find(t=>t.id===site.id&&t.personId===p.personId);
 const editor=p=>{f.opPerson=p.personId;return opInspector15(o,r,job(),true,false)};
 const manual=async(p,type,minute)=>{
  f.opPerson=p.personId;
  const query=document.querySelector;
  document.querySelector=s=>s==='#opClock15'?{value:opClock15(minute)}:query(s);
  try{await opManual15(o,r,job(),type,false)}finally{document.querySelector=query}
  eq(r.events.at(-1).type,type);eq(r.events.at(-1).source,'manual');ok(valid(db));
 };
 eq(payload(lead).setup25,0);eq(payload(helper).setup25,0);
 rejects(lead,'setupStart',at);rejects(helper,'setupEnd',at);
 await manual(helper,'depart',helper.depart);await manual(helper,'arrive',helper.arrive);
 eq(job().state,'planned');ok(editor(helper).includes('Начать настройку'));
 await manual(helper,'setupStart',at);
 ok(editor(helper).includes('Завершить настройку'));
 eq(payload(helper).setup25,1);eq(payload(helper).status,'arrived');eq(payload(lead).setup25,0);
 rejects(helper,'setupStart',at+1);rejects(helper,'setupEnd',at-1);
 const before=JSON.stringify([r.jobs,r.baseline,r.alerts,o.plan]);
 await manual(helper,'setupEnd',at+29);
 eq(payload(helper).setup25,2);eq(job().state,'planned');
 eq(JSON.stringify([r.jobs,r.baseline,r.alerts,o.plan]),before);
 ok(editor(helper).includes('29 мин'));ok(editor(helper).includes('Следующие этапы отмечает старший'));
 rejects(helper,'photo',site.start,{photo:'sample'});
 const send=async(p,type,minute,extra={})=>{
  const event=entry(p,type,minute,extra);
  delete event.minute;
  const rev=r.rev;
  ok(await telegramEvent15(event));eq(r.rev,rev+1);eq(r.events.at(-1).source,'telegram');
  ok(await telegramEvent15(event));eq(r.rev,rev+1);
  ok(!r.rejected15?.length);ok(valid(JSON.parse(localStorage.getItem(KEY))));
 };
 r.live=true;
 await send(lead,'depart',lead.depart);await send(lead,'arrive',lead.arrive);
 eq(job().state,'arrived');eq(payload(lead).status,'arrived');
 rejects(lead,'photo',site.start,{photo:'sample'});rejects(lead,'setupEnd',at+15);
 const open=clone(db);
 await send(lead,'setupStart',at+1);eq(payload(lead).setup25,1);
 rejects(lead,'photo',site.start,{photo:'sample'});
 await send(lead,'setupEnd',at+46);eq(payload(lead).setup25,2);
 eq(job().state,'arrived');ok(editor(lead).includes('45 мин'));
 rejects(lead,'setupEnd',site.start);rejects(lead,'start',site.start);
 await send(lead,'photo',site.start,{photo:'sample'});
 await send(lead,'start',site.start);
 eq(payload(helper).status,'recording');
 rejects(helper,'depart',site.start+10);rejects(helper,'setupEnd',site.start+10);
 await send(lead,'done',site.end,{hours:site.hours});
 eq(job().state,'done');eq(opSummary15(r).facts,site.hours);
 ok(timeline15('list',r,o).includes('Конец настройки'));
 ok(timeline15('gantt',r,o).includes('45 мин'));
 ok(valid(normalize(JSON.parse(JSON.stringify(db)))));
 // No fabricated times when a helper has not finished, or never checked in.
 for(const missing of [1,2,4]){
  const sample=clone(db),saved=sample.runs15[0];
  saved.events.splice(4-missing,missing);
  ok(valid(sample));eq(opSetup25(saved,job(),helper.personId),missing===1?1:0)
 }
 for(const change of [
   s=>delete s.setup25,
   s=>s.setup25='true',
   s=>delete s.events.find(e=>e.type==='photo').photo,
   s=>s.events.push({...s.events[2],id:id()}),
   s=>s.events.splice(2,1),
   s=>s.events[3].minute=at-1,
   s=>s.events.splice(s.events.findIndex(e=>e.personId===lead.personId&&e.type==='setupEnd'),1)
 ]){
   const sample=clone(db);change(sample.runs15[0]);ok(!valid(sample))
 }
 // The old protocol remains usable, without accepting a half-migrated journal.
 const legacy=open.runs15[0];legacy.events=legacy.events.filter(e=>!opIsSetup25(e.type));delete legacy.setup25;
 ok(valid(open));const old=legacy.jobs.find(j=>j.id===site.id);
 eq(opNext25(legacy,old,lead.personId),'photo');
 ok(opEventError15(legacy,old,entry(lead,'setupStart',at)));
 ok(opPayload15(o,legacy).tasks.every(t=>!Object.hasOwn(t,'setup25')));
 console.log('PASS',n,'individual setup · dispatch, manual and Telegram, helpers, replay, missing marks and legacy restore');
})()
