(async()=>{
 const real=db;toast=()=>{};
 view='orders';f=blankFilters();
 withDemo15((o,r)=>{
  assert.ok(valid(db));assert.equal(r.hours,218);opSimulate15(o,r);
  assert.equal(r.jobs.find(j=>j.siteId==='example0').state,'recording');
  assert.ok(valid(db));const y=r.jobs.find(j=>j.fromJob);assert.equal(y.devices,5);assert.equal(y.hours,25);assert.ok(dailySaved15().length===0)
 });assert.equal(db,real);opDemoDb15=null;
 db=withDemo15(()=>clone(db));const o=db.orders[0],r=db.runs15[0];assert.ok(valid(db));
 // An existing v24 shift receives legacy cards even after the app upgrade.
 delete r.setup25;assert.ok(valid(db));
 const c=logicCurrent15();assert.equal(c.version,1);
 const newer={...c.values,largeCrew:3,greenReserve:2,yellowReserve:4,setup:6,speed:20};
 assert.ok(logicCommit15(newer,'Проверка','Вручную'));assert.equal(logicCurrent15().version,2);assert.equal(opConfig15(o).speed,20);
 assert.ok(!logicCommit15({...newer,speed:0},''));assert.equal(r.cfg.greenReserve,1);assert.equal(r.logicVersion,1);
 assert.ok(logicPage15().includes('Проверка'));assert.ok(dailyPage15().includes('Пример'));
 const tmp=opPreview15(o,r.date);
 assert.equal(planCrew13(o,orderPlan7(o)).launch,7);assert.equal(tmp.logicVersion,2);assert.equal(tmp.jobs.find(j=>j.siteId==='example0').crew.length,3);assert.equal(opSummary15(r).needed,7);
 assert.ok(valid(clone(db)));assert.ok(opPage15(o,r).includes('Гант'));
 const early=clone(o);early.plan.lines[0].collected=1;assert.ok(opPayload15(early,r).blocked.some(x=>x.includes('остаток заказа')));
 const sent=[],llmCalls=[];telegramReady15=()=>true;
 telegramSend15=async body=>{sent.push(body);return {queued:body.tasks.length,unchanged:0,unpaired:[]}};
 api8=async(path,body)=>{assert.equal(path,'assist');llmCalls.push(body);return {result:{choice:'1',reason:'Учебное решение'}}};integr8.llm=true;
 await opPublish15(o,r);assert.equal(sent.length,1);assert.equal(sent[0].tasks.length,6);
 assert.ok(r.live);assert.ok(sent[0].tasks.every(x=>x.date===r.date&&x.text.includes('такси')));
 const now=minute=>Date.parse(r.date+'T00:00:00+05:00')+minute*60000;
 const event=(j,type,minute,ext={})=>({scope:r.id,id:id(),jobId:j.id,personId:j.crew[0].personId,at:now(minute),type,...ext});
 const send=async (ev)=>{const result=await telegramEvent15(ev);assert.ok(result,ev.type+' '+opSyncErrors15.get(r.id));assert.ok(!r.rejected15?.length,JSON.stringify(r.rejected15));assert.ok(valid(clone(db)),ev.type+' roundtrip');return result};
 const main=r.jobs.find(j=>j.siteId==='example0');
 for(const p of main.crew){await send(event(main,'depart',p.depart,{personId:p.personId}));await send(event(main,'arrive',p.arrive,{personId:p.personId}))}
 const issue=event(main,'issue',main.crew[0].arrive,{free:5,note:'15 вместо 20'});
 const unregistered=event(main,'issue',main.crew[0].arrive,{free:5});unregistered.minute=main.crew[0].arrive;
 const originalAssist=api8;api8=async()=>{throw Error('offline')};
 const fallback=await opResolve15(o,r,r.jobs.find(v=>v.id===main.id),unregistered);assert.equal(fallback.by,'Правила · модель недоступна');assert.equal(fallback.route.devices,5);api8=originalAssist;
 await send(issue);const calls=sent.length;
 await send(issue);assert.equal(sent.length,calls);
 assert.equal(llmCalls.length,1);assert.equal(llmCalls[0].kind,'dispatch');assert.ok(!JSON.stringify(llmCalls).includes('Пекарня'));
 assert.equal(r.events.at(-1).by,'LLM');assert.equal(r.events.at(-1).reason,'Учебное решение');
 const alt=r.jobs.find(v=>v.fromJob);assert.equal(alt.hours,25);assert.equal(alt.devices,5);assert.equal(r.hours,218);assert.equal(r.jobs.length,6);
 assert.equal(r.baseline.find(x=>x.id===main.id).devices,20);
 assert.ok(sent.at(-1).tasks.find(t=>t.id===alt.id).waitFor.includes(main.id));
 assert.ok(opEventError15(r,alt,{...event(alt,'depart',alt.crew[0].depart),minute:alt.crew[0].depart}));
 await send(event(main,'photo',main.start,{photo:'pr-0'}));await send(event(main,'start',main.start));
 await send(event(alt,'depart',alt.crew[0].depart));await send(event(alt,'arrive',alt.crew[0].arrive));
 assert.ok(opEventError15(r,r.jobs.find(x=>x.id===alt.id),{...event(alt,'start',alt.start),minute:alt.start}));
 await send(event(alt,'photo',alt.start,{photo:'pr-1'}));await send(event(alt,'start',alt.start));
 const done=event(alt,'done',alt.end,{hours:25});await send(done);await send(done);
 assert.equal(o.plan.lines[0].collected,25);assert.equal(o.plan.lines[0].accepted,0);
 assert.equal(opSummary15(r).facts,25);
 const vals=o.plan.lines.map(x=>({collected:0,accepted:0}));assert.ok(lifeUpdate8(o,vals).error);
 const loaded=JSON.parse(localStorage.getItem(KEY));assert.ok(valid(loaded));assert.equal(loaded.orders[0].plan.lines[0].collected,25);
 const changed=clone(loaded);changed.runs15[0].jobs[0].start=99999;assert.ok(!valid(changed));assert.equal(opSummary15(r).planned,218);
 assert.ok(dailyPage15().includes('25'));assert.ok(await telegramEvent15({...done,id:id()}));assert.equal(r.rejected15.length,1);assert.equal(o.plan.lines[0].collected,25);
 assert.ok(valid(db));console.log('PASS. Demo ⇢ dispatch ⇢ remote photo / LLM / reserve ⇢ day history ⇢ restored storage. Telegram syncs:',sent.length)
})()
