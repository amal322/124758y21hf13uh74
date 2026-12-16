(async()=>{
 KEY=trainingKey16;storable=true;readError=false;db=sample25();view='home';f=blankFilters();aiRoute24();
 // Home must share the exact workspace shell with every other tab.
 for(const page of ['start','tasks','analytics','signals','chat','start']){
  f.aiPage24=page;render(true);
  const output=root.innerHTML;
  assert(output.includes('<header class="top">')&&output.includes('class="tabs"'));
  assert(output.includes('<nav class="rail"')&&output.includes('<aside class="side"'));
  assert.equal((output.match(/<main /g)||[]).length,1);
  assert.equal((output.match(/id="toast"/g)||[]).length,1);
  assert(!/class="mode16|training16Toggle|training16Reset|hubAI25|railAI25|AI-ассистент/.test(output));
  assert(!rail().includes('data-home24')&&!rail().includes('sparkles'));
  if(page==='chat')assert(output.includes('Координатор')&&output.includes('AI-агенты'));
  if(page==='signals')assert(output.includes('id="signals28"')&&output.includes('tkStrip25')&&!output.includes('class="a24task"'));
  assert.equal(output.includes('class="hubPage25"'),page==='start');
  if(page==='start'){
   assert(output.indexOf('class="hubPage25"')>output.indexOf('<main class="window"><div class="pane">'));
   assert(output.indexOf('<aside class="side"')<output.indexOf('<main class="window">'));
   assert(!output.includes('hubMenus25'));
   assert(output.includes('class="navline sel" data-act="go" data-key="home"'));
  }
 }
 render=aiPaint24=()=>{};toast=()=>{};
 const hub=homeView();
 assert(hub.includes(LOGO.mark)&&!hub.includes(LOGO.word)&&!hub.includes('Рабочие пространства')&&!hub.includes('id="aiText24"'));
 for(const name of ['Locations','Customers and Orders','Планирование','Reviews','Деньги','HR & Payroll','AI-агенты','Подключения'])assert(hub.includes('<b>'+esc(name)+'</b>'),name);
 assert(aiNav24().includes('Tasks')&&aiNav24().includes('Analytics')&&!aiNav24().includes('ai24Pick'));
 f.aiPage24='chat';assert(!homeView().includes('ai24Mode')&&!homeView().includes('Поручение')&&homeView().includes('aiMark25'));
 assert.equal(localIntent25('Не создавай задачу. Проверь?').kind,'question');
 assert.equal(localIntent25('Сколько задач у Малики?').kind,'question');
 assert.equal(localIntent25('Поставь задачу для Малики проверить оплату').kind,'human_task');
 const all=()=>tasksRows25(),n=all().length;
 assert.equal(localDate25('до 12.03.27'),'2027-03-12');
 assert.equal(localDate25('до 29.02.2028'),'2028-02-29');
 assert.equal(localDate25('Сверь расходы 12.50 USD'),'');
 assert.equal(localDate25('Сверь расходы $12.50 за 12.5 часов до 01.01.2027'),'2027-01-01');
 assert.equal(localIntent25('Поставь задачу уточнить оплату. Исполнитель — Малика Алиева до 16.04.2027').kind,'human_task');
 await aiSend24('Поставь задачу Тимуру Саидову на 31.02.2027 проверить расходы');
 assert.equal(all().length,n);assert.equal(aiThread24().messages.at(-1).method,'clarify');
 await aiSend24('Что с расходами?');assert.equal(all().length,n);
 assert(aiThread24().messages.at(-1).text.includes(financeFacts25().summary));
 await aiSend24('Поставь задачу уточнить дату оплаты. Исполнитель — Малика Алиева');
 assert.equal(all().length,n+1);const human=all().find(t=>t.id===aiThread24().messages.at(-1).task25);
 assert.equal(human.personId,'staff20_1');assert.equal(human.title,'Уточнить дату оплаты');
 await aiSend24('Поставь задачу Тимуру Саидову на завтра: проверить расходы');
 const other=all().find(t=>t.id===aiThread24().messages.at(-1).task25);
 assert.equal(other.due,opPlus15(day(),1));assert.equal(other.title,'Проверить расходы');assert.equal(db.people.find(p=>p.id===other.personId).name,'Тимур Саидов');
 await aiSend24('Сверь поступления и расходы');assert.equal(all().length,n+3);
 assert.equal(db.ai24.tasks[0].key,'cash');assert.equal(db.ai24.tasks[0].method,'local');
 assert.equal(all().find(t=>t.key==='cash'&&t.native).stage,'review');
 await aiSend24('Поставь задачу сотруднику уточнить дату платежа');assert.equal(all().length,n+3);
 assert.equal(aiThread24().messages.at(-1).method,'clarify');
 const cp=db.people[0];db.people.push({...cp,id:'demo02',name:'Малика Салимова'});
 await aiSend24('Поручи Малике проверить расходы');assert.equal(all().length,n+3);
 await aiSend24('Малика Алиева');assert.equal(all().length,n+4);
 db.people.pop();
 const snapshot=taskSnapshot25('Сколько задач у Малики Алиевой?');
 assert.equal(snapshot.metrics.oneEmployee,1);assert(snapshot.metrics.open>=2);
 assert(Object.values(snapshot.metrics).every(Number.isInteger));
 await aiSend24('Сколько просроченных задач?');
 assert.equal(all().length,n+4);assert(aiThread24().messages.at(-1).text.includes('просрочено '+all().filter(taskLate25).length));
 await aiSend24('Поручи агенту продаж уточнить оплаты клиентов');
 assert.equal(all().length,n+5);assert.equal(db.ai24.tasks[0].key,'sales');
 assert(valid(db));assert(valid(JSON.parse(localStorage.getItem(KEY))));
 view='finance';assert.equal(aiKey24(),'cash');assert.equal(Object.keys(aiPayload24('cash','Q',null,{cash:financeFacts25(),hr:agentFacts24('hr')}).metrics).join(''),'cash');
 view='planning';f.opDemo=true;assert.equal(aiPatch24('lead').aiSample24,false);
 console.log('Home, unified intent and HR resolution passed')
})()
