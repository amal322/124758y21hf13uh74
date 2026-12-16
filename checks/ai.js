/* The plan.cjs harness supplies a fresh VM with no network, browser or persistent workspace. */
(async()=>{
 let n=0;
 const ok=(v,m)=>{assert.ok(v,m);n++},eq=(a,b,m)=>{assert.deepStrictEqual(a,b,m);n++};
 const alerts=[],calls=[],requests=[];
 const open=(area,patch={})=>{view=area;f={...blankFilters(),...patch};aiRoute24()};
 const restored=()=>JSON.parse(localStorage.getItem(KEY));
 const originalAnswer=aiAnswer24;
 render=aiPaint24=()=>{};
 toast=t=>alerts.push(t);
 api8=async(path,payload)=>{
  calls.push({path,payload});
  return {result:{answer:'Ответ для '+payload.agent}}
 };
 aiAnswer24=(payload,local,useModel)=>{
  requests.push(clone(payload));
  return originalAnswer(payload,local,useModel)
 };
 KEY=trainingKey16;storable=true;readError=false;
 db=trainingPayroll21(trainingTeam20(trainingDb16()));
 const untouched=JSON.stringify(db),state=aiState24;
 ok(valid(db));
 for(const [page,agent,props] of [
  ['home','lead'],['orders','sales'],['contracts','sales'],['map','ops'],['list','ops'],
  ['cats','ops'],['agents','ops'],['planning','plan'],['planning','review',{opReviews:true}],
  ['people','hr'],['people','finance',{hrPay20:true}],['connections','connect']
 ]){
  open(page,props);eq(aiKey24(),agent,page)
 }
 eq(JSON.stringify(db),untouched,'Opening modules must be read-only');
 eq(aiTargets24('lead','Сверь заказы и выплаты'),['sales','finance']);
 eq(aiTargets24('lead','Сверь заказы и выплаты',['ops','ops','unknown']),['ops']);
 eq(aiTargets24('lead','Проверь все модули'),keys24);
 eq(aiTargets24('plan','Проверь все модули',['sales']),['plan']);
 ok(!known24('__proto__'));ok(!known24('constructor'));

 // Even when manually opted in, the offline/training chat never contacts a provider.
 open('home');
 state.remote[aiSlot24()]=true;
 const mixed='Поручи проверить заказы и выплаты. Личная заметка TEST-PRIVATE';
 await aiSend24(mixed);
 const lead=aiThread24(),tasks=db.ai24.tasks;
 eq(calls.length,0);eq(tasks.map(t=>t.key),['sales','finance']);
 eq(lead.messages.at(-1).refs,tasks.map(t=>t.id));eq(lead.messages.at(-1).method,'tasks');
 eq(requests.length,2);
 for(const t of tasks){
  const sent=requests.find(p=>p.agent===t.key);
  eq(Object.keys(sent.metrics),[t.key]);eq(sent.history,[]);
  eq(sent.metrics[t.key],agentFacts24(t.key).metrics);
  ok(!JSON.stringify([sent,t]).includes('TEST-PRIVATE'),'Private coordinator text reached a specialist');
  ok(t.report.includes(agentFacts24(t.key).summary));eq(t.method,'local');eq(t.thread,lead.id)
 }
 ok(valid(restored()));eq(restored().ai24,db.ai24);
 const snapshot=clone(db);delete snapshot.ai24;
 eq(JSON.stringify(snapshot),untouched,'Delegation must not change operational records');
 const invalid=restored();invalid.ai24.tasks[0].key='unknown';ok(!valid(invalid));
 const draft={marker:'unsaved shift'};opDraft15=draft;
 open('people',{hrPay20:true});eq(aiThread24(),undefined);
 await aiSend24('Какие суммы осталось выплатить?');
 const pay=aiThread24();
 eq(opDraft15,draft);opDraft15=null;
 eq(pay.key,'finance');eq(requests.at(-1).history,[]);
 ok(pay.messages[1].text.includes(agentFacts24('finance').summary));
 await aiSend24('Что проверить дальше?');
 eq(requests.at(-1).history,pay.messages.slice(0,2).map(({role,text})=>({role,text})));
 eq(requests.at(-1).agent,'finance');eq(Object.keys(requests.at(-1).metrics),['finance']);
 ok(!JSON.stringify(requests.at(-1)).includes('TEST-PRIVATE'));
 open('people');eq(aiThread24(),undefined);
 await aiSend24('Какие заказы и выплаты в работе?');
 const hr=aiThread24();
 eq(requests.at(-1).history,[]);eq(Object.keys(requests.at(-1).metrics),['hr']);
 ok(hr.messages.at(-1).text.includes(agentFacts24('hr').summary));
 ok(!hr.messages.at(-1).text.includes(agentFacts24('finance').summary));
 open('home',{aiKey24:'finance'});eq(aiThread24(),pay);
 eq(restored().ai24,db.ai24);eq(calls.length,0);

 // Reject cross-scope material even if a caller accidentally supplies extra reports and a foreign thread.
 const facts={hr:agentFacts24('hr'),finance:agentFacts24('finance')};
 facts.hr.metrics.raw='private';facts.hr.metrics.notNumber=NaN;
 const scoped=aiPayload24('hr','Запрос',pay,facts);
 eq(scoped.history,[]);eq(scoped.metrics,{hr:agentFacts24('hr').metrics});
 const messages=Array.from({length:12},(_,i)=>({role:i%2?'assistant':'user',text:String(i),refs:['internal']}));
 const bounded=aiPayload24('hr','a'.repeat(5000),{key:'hr',messages},facts);
 eq(bounded.question.length,4000);eq(bounded.history,messages.slice(-8).map(({role,text})=>({role,text})));
 const multi=aiPayload24('lead','Всё',lead,facts);
 eq(Object.keys(multi.metrics).sort(),['finance','hr']);eq(multi.history[0].text,mixed);
 const job=aiTask24('hr',lead,mixed);
 await aiWork24(job,facts,true);
 eq(calls.length,1);eq(calls[0].path,'agent');eq(calls[0].payload.history,[]);
 eq(calls[0].payload.metrics,scoped.metrics);eq(job.method,'model');eq(job.report,'Ответ для hr');
 ok(!JSON.stringify(calls).includes('TEST-PRIVATE'));
 api8=async()=>{throw Error('упал тестовый провайдер')};
 eq(await originalAnswer(scoped,'Локально',true),{text:'Локально',method:'fallback'});
 api8=async()=>({result:{answer:'   '}});
 eq(await originalAnswer(scoped,'Локально',true),{text:'Локально',method:'fallback'});

 // A late answer is attached to its starting thread, not to the currently visible module.
 let release;
 aiAnswer24=()=>new Promise(resolve=>{release=resolve});
 open('planning');state.dock='plan';
 const delayed=aiSend24('Где резерв?'),plan=aiThread24(),countHr=hr.messages.length;
 ok(state.busy.has('main.plan'));
 await aiSend24('Дубликат');eq(plan.messages.length,1);
 open('people');eq(state.dock,'');eq(aiThread24(),hr);
 release({method:'model',text:'Ответ по планированию'});await delayed;
 eq(aiThread24(),hr);eq(hr.messages.length,countHr);
 eq(plan.messages.at(-1).text,'Ответ по планированию');ok(!state.busy.size);
 eq(restored().ai24,db.ai24);

 // A temporary built-in example has its own threads and cannot be saved into this workspace.
 aiAnswer24=originalAnswer;
 const prior=JSON.stringify(db),saved=localStorage.getItem(KEY);
 open('planning',{opDemo:true});ok(aiSample24());eq(aiThread24(),undefined);
 await aiSend24('Резерв в примере');
 ok(aiThread24().messages.length===2);eq(aiThread24().messages.at(-1).method,'local');
 ok(aiThread24().id!==plan.id);eq(JSON.stringify(db),prior);eq(localStorage.getItem(KEY),saved);

 // Synthetic GPS change in the training workspace exercises real signal detection and deduplication.
 open('home');alerts.length=0;
 const query=document.querySelector;
 document.querySelector=sel=>sel==='#toast'?{}:query(sel);
 const site=db.locs.find(l=>l.exact);ok(site);
 const scanGps=()=>aiScan24(true).find(s=>s.key==='ops'&&s.id==='ops-gps');
 const initial=scanGps();alerts.length=0;
 site.exact=false;
 const next=scanGps();ok(next);ok(!next.seen);eq(alerts.length,1);
 eq(scanGps().stamp,next.stamp);eq(alerts.length,1);
 aiData24(true).seen.push(next.stamp);aiSave24();ok(scanGps().seen);
 eq(alerts.length,1);ok(restored().ai24.seen.includes(next.stamp));
 site.exact=true;eq(scanGps()?.stamp,initial?.stamp);
 document.querySelector=query;

 // Replacing the database while the answer is pending cannot repopulate a new user's workspace.
 aiAnswer24=()=>new Promise(resolve=>{release=resolve});
 open('home');const pending=aiSend24('Отчёт');
 db=JSON.parse(untouched);open('home');
 const before=localStorage.getItem(KEY);
 release({method:'model',text:'Ответ для предыдущей базы'});await pending;
 eq(aiThread24(),undefined);ok(!db.ai24);ok(!state.busy.size);
 eq(localStorage.getItem(KEY),before);eq(JSON.stringify(db),untouched);
 console.log('AI agents · '+n+' checks passed')
})()
