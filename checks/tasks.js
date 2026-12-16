(async()=>{
 KEY=trainingKey16;db=tasksSeed25(trainingPayroll21(trainingTeam20(trainingDb16())));
 view='home';f={...blankFilters(),aiPage24:'tasks'};toast=()=>{};
 const all=tasksRows25(),person=db.people[0];
 const eq=(a,b)=>assert.deepStrictEqual(a,b);
 assert.ok(tasksValid25({}));assert.ok(tasksValid25(db));
 assert.ok(all.length>=6&&all.some(r=>r.kind==='ai')&&all.some(r=>r.kind==='human'));
 assert.ok(taskFilter25(all,{state:'mine'}).length);assert.ok(taskFilter25(all,{state:'overdue'}).length);
 eq(taskFilter25(all,{kind:'ai'}).length+taskFilter25(all,{kind:'human'}).length,all.length);
 eq(taskFilter25(all,{state:'active'}).length,all.filter(t=>!t.closed).length);
 const invalid=clone(db.tasks25);invalid.rows[0].due='2026-02-29';eq(tasksValid25({tasks25:invalid}),false);
 eq(taskFromChat25({title:'Тест',personId:'missing'}),'');
 const id1=taskFromChat25({title:'Сверить табель <b>важно</b>',thread:'test_thread',personId:person.id,due:opPlus15(day(),-1),priority:'high'});
 const row=id=>tasksRows25().find(t=>t.id===id);
 eq(row(id1).priority,'high');eq(row(id1).personId,person.id);assert.ok(taskLate25(row(id1)));
 eq(taskFilter25(tasksRows25(),{q:'сВеРиТь табель',assignee:'p:'+person.id})[0].id,id1);
 taskUpdate25(id1,{stage:'done'});assert.ok(!taskLate25(row(id1)));assert.ok(row(id1).closed);
 db.ai24={...aiEmpty24(),tasks:[{id:'native1',key:'ops',subject:'Локации',thread:'test_thread',report:'Тест',at:Date.now(),closed:false}]};
 eq(row('native1').stage,'review');
 db.tasks25.columns.push({id:'c_test',label:'Согласовано'});
 taskUpdate25('native1',{stage:'c_test',reviewer:person.id});eq(row('native1').stage,'c_test');
 taskUpdate25('native1',{stage:'done'});eq(db.ai24.tasks[0].closed,true);eq(tasksRows25().length,all.length+2);
 eq(db.tasks25.rows.length,all.length+1);
 taskUpdate25('native1',{stage:'new'});eq(db.ai24.tasks[0].closed,false);
 const job=all.find(t=>t.kind==='ai'&&t.key==='ops');
 assert.ok(await taskRun25(job.id));assert.ok(row(job.id).report);eq(row(job.id).stage,'review');
 const oldAgent=row(job.id);
 taskUpdate25(job.id,{key:'plan'});eq(row(job.id).report,'');
 eq(row(job.id).stage,'new');eq(row(job.id).module28,'plan');
 taskUpdate25(job.id,{stage:oldAgent.stage});
 eq(taskLatest31(oldAgent),null);
 const inFlight=taskRun25(job.id),revisedStart=opPlus15(row(job.id).start,-1);
 taskUpdate25(job.id,{start:revisedStart});
 eq(await inFlight,false);eq(row(job.id).start,revisedStart);eq(row(job.id).report,'');
 const nativeBefore=row('native1');assert.ok(taskLatest31(nativeBefore));
 taskUpdate25('native1',{notes:'Новое описание'});eq(taskLatest31(nativeBefore),null);
 eq(taskFromChat25({title:'Тест',personId:person.id,due:'2027-02-29'}),'');
 assert.ok(tasksValid25(db));assert.ok(aiValid24(db.ai24));
 for(const [mode,marker] of [['list','tkLine25'],['board','data-tk-drag'],['time','tkTimeTrack25']]){
  f.tasks25={view:mode,filters:true};
  const html=tasksView25();assert.ok(html.includes(marker));assert.ok(html.includes('&lt;b&gt;важно&lt;/b&gt;'));assert.ok(!html.includes('<b>важно</b>'))
 }
 // Use Tashkent midnight rather than the test host's time zone.
 const originalNow=Date.now;
 let mark=Date.parse('2026-12-14T18:00:00Z');
 Date.now=()=>mark;
 try{
  db.tasks25=taskEmpty25();
  const office=db.people.find(p=>!operator20(p)),pid=office.id;
  const stats=(d='')=>taskKpi31(db.people,'2026-12',d);
  const advance=m=>mark+=m*60000;
  const human={title:'<b>Уточнить срок</b>',personId:pid,due:'2026-12-14'};
  const first=taskInsert25(db,human);
  taskInsert25(db,{kind:'ai',key:'ops',title:'Проверка',stage:'done'});
  eq(stats().open,1);eq(stats().done,0);
  taskUpdate25(first,{stage:'work'});advance(20);
  taskUpdate25(first,{stage:'review'});advance(10);
  taskUpdate25(first,{stage:'work'});advance(15);
  taskUpdate25(first,{stage:'done'});
  eq(stats().done,1);eq(stats().onTime,1);eq(stats().median,35*60000);
  const size=row(first).marks31.length;
  taskUpdate25(first,{stage:'done',notes:'Комментарий'});
  eq(row(first).marks31.length,size);
  taskUpdate25(first,{due:''});eq(stats().due,1); // The deadline at closing is frozen.
  advance(20);
  taskUpdate25(first,{stage:'work'});
  eq(stats().work,1);eq(stats().done,0);eq(stats().samples,0);
  eq(stats('2026-12-14').done,1);eq(stats('2026-12-14').onTime,1);
  eq(stats('2026-12-15').done,0);eq(stats('2026-12-16').future,true);
  advance(12);
  taskUpdate25(first,{personId:person.id,due:'2026-12-14'});
  eq(stats().work,0);eq(stats().late,1);eq(stats().rows[0].person.id,person.id);
  taskUpdate25(first,{stage:'work'});advance(40);taskUpdate25(first,{stage:'done'});
  eq(stats().median,40*60000);eq(stats().onTime,0);
  eq(stats('2026-12-14').rows[0].person.id,pid);
  eq(stats('2026-12-14').median,35*60000);
  const second=taskInsert25(db,{...human,start:'2026-12-14',stage:'work'});
  advance(10);taskUpdate25(second,{stage:'done'});
  eq(stats().median,25*60000);
  taskUpdate25(first,{kind:'ai',personId:'',key:'ops'});
  eq(stats().done,1);eq(stats().samples,1);
  const old=taskInsert25(db,{...human,start:'2026-12-14',stage:'work'});
  const legacy=db.tasks25.rows.find(t=>t.id===old);delete legacy.marks31;
  assert.ok(tasksValid25(db));
  taskUpdate25(old,{stage:'done'});eq(stats().done,2);eq(stats().samples,1);
  delete legacy.marks31;eq(stats().unknown,1);eq(stats().done,1);
  assert.ok(tasksValid25(db));
  const bad=clone(db.tasks25);
  const track=bad.rows.find(t=>t.id===second).marks31;
  track[1].at=track[0].at-1;eq(tasksValid25({tasks25:bad}),false);
  track[1].at=mark;track[1].personId=person.id;eq(tasksValid25({tasks25:bad}),false);
  const page=taskKpiView31(db.people,'2026-12','');
  assert.ok(page.includes('data-act="task25Open"')&&page.includes('&lt;b&gt;Уточнить срок&lt;/b&gt;'));
  assert.ok(page.includes(esc(office.name))&&!page.includes('<b>Уточнить срок</b>'));
  assert.ok(taskHistory31(row(second)).includes('data-stage31="work"'));
  assert.ok(taskKpiView31(db.people,'2026-11','').includes('task25Manager31'));
  f.kpi31={tasks:true,person:pid};f.hrOpen15=[pid];
  const focus=taskKpiView31(db.people,'2026-12','');
  assert.ok(focus.includes('data-hr-person15="'+pid+'" open')&&focus.includes('data-act="task25Csv31"'));
  eq(taskKpiPeople31(db.people).length,1);
  taskUpdate25(second,{title:'=12345'});
  const report=taskKpiCsv31(stats());
  assert.ok(report.includes("'=12345")&&report.includes('2026-12-15 00:57'));
  // Personal tasks share Telegram's ACK queue but never change shift records.
  const botId=taskInsert25(db,{...human,start:day(),due:day()});
  const current=()=>db.tasks25.rows.find(r=>r.id===botId);
  eq(taskBotPanel31(current()),'');eq(taskBind31(current()),null);
  const withdrawn=[];
  KEY=workspaceKey16;delete db.training16;
  telegramReady15=()=>true;
  api8=async(path,payload)=>{withdrawn.push({path,payload});return {queued:0}};
  assert.ok(taskBotPanel31(current()).includes('Отправить в Telegram'));
  const oldCard=row(botId),binding=taskBind31(current());
  eq(taskBind31(current()).token,binding.token);
  eq(taskLatest31(oldCard),null);
  const msg={scope:'work_'+botId,jobId:botId,personId:pid,token:binding.token,source:'telegram',id:'incoming_1',type:'taskStart',at:mark+2000};
  for(const bad of [{token:'old'},{scope:'other'},{personId:person.id},{type:'taskEnd'}]){
   eq(await taskBotEvent31({...msg,...bad}),true);eq(current().stage,'new')
  }
  const save=persist;
  persist=()=>{storable=false};
  eq(await taskBotEvent31(msg),false);eq(current().stage,'new');
  persist=save;storable=true;
  eq(await taskBotEvent31(msg),true);eq(current().stage,'work');eq(current().marks31.at(-1).at,msg.at);
  db=JSON.parse(localStorage.getItem(KEY));
  eq(await taskBotEvent31(msg),true);eq(current().marks31.length,2);
  eq(await taskBotEvent31({...msg,type:'taskEnd'}),true);eq(current().stage,'work');
  advance(14);
  const finish={...msg,id:'incoming_2',type:'taskEnd',at:mark-2000};
  eq(await taskBotEvent31(finish),true);eq(current().stage,'done');eq(current().bot31,undefined);
  eq(taskState31(current(),mark,true).elapsed,finish.at-msg.at);
  eq(await taskBotEvent31(finish),true);eq(current().marks31.length,3);
  assert.ok(taskHistory31(current()).includes('Telegram'));assert.ok(tasksValid25(db));
  taskUpdate25(botId,{stage:'work'});
  const rebound=taskBind31(current());assert.notEqual(rebound.token,binding.token);
  eq(await taskBotEvent31({...finish,id:'incoming_3'}),true);eq(current().stage,'work');
  taskUpdate25(botId,{notes:'Не меняет назначение'});eq(current().bot31.token,rebound.token);
  const altered=clone(db.tasks25);altered.rows[0].bot31.title='Другая задача';eq(tasksValid25({tasks25:altered}),false);
  taskUpdate25(botId,{title:'Новая редакция'});eq(current().bot31,undefined);
  eq(withdrawn.length,1);eq(withdrawn[0].payload.token,rebound.token);eq(withdrawn[0].payload.withdraw,true);
  eq(withdrawn[0].path,'telegram/work');
  assert.ok(tasksValid25(db));
  const linked=taskBind31(current());
  const personalEnd={...finish,id:'d2',at:mark+12000,token:linked.token};
  const events=[{...personalEnd,id:'d1',token:binding.token},personalEnd];
  const received=[];
  api8=async(path,payload)=>{
   if(path==='telegram/events')return {events,telegram:true,telegramPaired:[pid]};
   eq(path,'telegram/ack');
   eq(JSON.parse(localStorage.getItem(KEY)).tasks25.rows.find(t=>t.id===botId).stage,'done');
   received.push(...payload.ids);return {pending:0}
  };
  await tgDrain15();await tgDrain15();eq(received.join(','),'d1,d2,d1,d2');
  eq(current().marks31.filter(m=>m.eventId==='d2').length,1);
  assert.ok(tasksValid25(db));
 }finally{Date.now=originalNow}
 console.log('Tasks · people, agents, chat, filters, status sync, view rendering, local report, personal milestones and KPI OK')
})()
