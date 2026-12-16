/* The coordinator owns cross-module routing. Specialists are independent, read-only
   analysts. Only a numeric projection is eligible for a model request. */
const team24={
 lead:['Координатор','sparkles','Все модули','Что требует внимания сегодня?','Проверить все модули','#b2aff8'],
 sales:['Продажи','package','Заказы, клиенты и контракты','Сколько заказов нужно сдать за три дня?','Проверить сроки и ответственных по заказам','#92b8ff'],
 ops:['Операции','map-pin','Локации','Сколько площадок готово к съёмке?','Проверить готовность локаций и полноту данных','#71cfad'],
 plan:['Планирование','calendar-range','Смены и маршруты','Есть ли задержки по сменам?','Сверить план с фактом и проверить резерв','#daa0ef'],
 review:['Reviews','git-pull-request','Инциденты и отклонения','Сколько отклонений ещё не закрыто?','Проверить открытые и критические инциденты','#eea179'],
 hr:['Команда','users-round','HR и график работы','Сколько операторов сегодня по графику?','Проверить состав команды и график операторов','#80c6da'],
 cash:['Финансы','wallet','Cashflow, оплаты и расходы','Какой денежный поток в этом месяце?','Сверить поступления, расходы и просрочки','#84ce98'],
 finance:['Payroll','coins','Начисления и выплаты','Сколько осталось выплатить?','Проверить ведомость, выплаты и расхождения','#e2bd7e'],
 connect:['Подключения','plug','Статусы сервисов','Какие сервисы подключены?','Проверить доступность подключений','#adadbb']
};
const keys24=Object.keys(team24).slice(1),known24=k=>typeof k==='string'&&Object.hasOwn(team24,k);
const aiState24={owner:null,dock:'',drafts:{},selected:{},remote:{},busy:new Set(),signals:[],observed:null,scanned:0,threadList:false,now:'',sample:null,checking:false};
function aiValid24(x){
 const str=s=>typeof s==='string', ident=i=>str(i)&&/^[a-z0-9_-]{1,64}$/i.test(i);
 return !!x&&Array.isArray(x.seen)&&x.seen.every(str)&&Array.isArray(x.tasks)&&x.tasks.every(t=>t&&ident(t.id)&&known24(t.key)&&t.key!=='lead'&&ident(t.thread)&&str(t.subject)&&str(t.report)&&Number.isFinite(t.at))&&
 Array.isArray(x.threads)&&x.threads.every(t=>t&&ident(t.id)&&known24(t.key)&&Number.isFinite(t.at)&&Array.isArray(t.messages)&&t.messages.every(m=>m&&['user','assistant'].includes(m.role)&&str(m.text)&&(!m.refs||Array.isArray(m.refs)&&m.refs.every(ident))))
}
const aiEmpty24=()=>({threads:[],tasks:[],seen:[]});
function aiData24(write=false,sample=aiSample24()){
 if(sample)return aiState24.sample??=aiEmpty24();
 if(db.ai24)return db.ai24;
 return write?(db.ai24=aiEmpty24()):aiEmpty24()
}
function aiSave24(sample=aiSample24()){
 if(sample)return;
 if(!tgStale15)persist(true);
 if(tgStale15||!storable)toast('Диалог остался в этой вкладке. Проверьте сохранение базы.')
}
function aiModule24(){
 const area=currentArea13();
 if(area==='planning')return f.opReviews?'review':'plan';
 if(area==='people')return f.hrPay20?'finance':'hr';
 return {map:'ops',orders:'sales',connections:'connect',finance:'cash'}[area]||''
}
const aiSample24=()=>view==='planning'?!!(f.opDemo||f.demoReview17):view==='home'&&!!f.aiSample24;
const aiPage24=()=>view==='home'?f.aiPage24||(f.aiKey24?'chat':'start'):'chat';
const aiKey24=()=>view==='home'?(known24(f.aiKey24)?f.aiKey24:'lead'):aiModule24();
const aiSlot24=(key=aiKey24(),sample=aiSample24())=>(sample?'demo.':'main.')+key;
function aiPatch24(key){return {aiKey24:known24(key)?key:'lead',aiSample24:['plan','review'].includes(key)&&aiSample24(),aiPage24:'chat'}}
function aiRoute24(){
 const s=aiState24;
 if(s.owner!==db){
  Object.assign(s,{owner:db,dock:'',drafts:{},selected:{},remote:{},busy:new Set(),signals:[],observed:null,scanned:0,threadList:false,now:'',sample:null});
 }
 const slot=aiSlot24();
 if(s.now!==slot||!aiModule24()){s.dock='';s.threadList=false}
 s.now=slot;
 if(!s.scanned||Date.now()-s.scanned>30000||view==='home'&&['signals','start'].includes(aiPage24()))aiScan24(false)
}
function aiThread24(key=aiKey24(),sample=aiSample24()){
 const store=aiData24(false,sample),slot=aiSlot24(key,sample);
 return store.threads.find(t=>t.key===key&&t.id===aiState24.selected[slot])
}
function aiRead24(key,sample=false){
 if(!keys24.includes(key)||sample&&!['review','plan'].includes(key))throw Error('Неизвестный раздел');
 const get=()=>agentFacts24(key);
 return sample?withDemo15(get):get()
}
// Signals are recomputed, never invented by the model. Identical warnings are
// not sent twice. A changed severity or quantity is a new observation.
function aiStamp24(k,s){return JSON.stringify([k,s.id,s.severity,s.title,s.detail])}
function aiScan24(notify=false){
 const state=aiState24,seen=aiData24(false,false).seen,all=[];
 for(const k of keys24){
  const report=aiRead24(k);
  for(const item of report.signals){
   const stamp=aiStamp24(k,item);all.push({...item,key:k,stamp,seen:seen.includes(stamp)})
  }
 }
 all.sort((a,b)=>Number(a.seen)-Number(b.seen)||Number(b.severity==='bad')-Number(a.severity==='bad'));
 const fresh=all.filter(x=>!x.seen&&!state.observed?.has(x.stamp));
 if(notify&&state.observed&&fresh.length&&!fly&&$('#toast')){
  const x=fresh[0];toast(team24[x.key][0]+' · '+x.title+(fresh.length>1?'  +'+(fresh.length-1):''))
 }
 state.observed=new Set(all.map(x=>x.stamp));
 // Expire acknowledgments in memory. A resolved alert can recur with the same values.
 if(db.ai24&&seen.some(v=>!state.observed.has(v)))db.ai24.seen=seen.filter(v=>state.observed.has(v));
 state.signals=all;state.scanned=Date.now();
 return all
}
function aiIntent24(q){
 const text=fold(q);
 const patterns={
  sales:/продаж|заказ|контракт|договор|клиент|владел|срок сдач|выруч|сделк|sales|order|дедлайн/,
  ops:/gps|координат|операци|локац|площад|мест[аоу]|геогр|филиал|карт[аеуы]|съем|locations?/,
  plan:/план|запис|резерв|смен|маршрут|выезд|устройств|сбор|собра|отстав|график съем|задерж|гант/,
  review:/review|ревью|отклон|проблем|инцидент|сбо[йяеи]|опоздан|наруш|тревог/,
  hr:/команд|штат|персонал|сотрудник|оператор|человек|график|брига|кадр|\bhr\b/,
  finance:/выпла|зарплат|ведомост|ставк|начисл|payroll|аванс сотруд/,
  cash:/финанс|оплат|платеж|расход|деньг|денеж|бюджет|поступлен|приток|отток|дебитор|кредитор|cash\s*flow|кэшфло|баланс|касс|затрат|expenses/,
  connect:/подключ|сервис|интеграц|коннектор|gmail|telegram|телеграм|slack|openai/
 };
 if(/всем агент|все (раздел|модул|направлен)|всем (раздел|модул|направлен)/.test(text))return keys24.slice();
 return keys24.filter(key=>patterns[key].test(text))
}
function aiTargets24(key,q,picks=[]){
 if(key!=='lead')return [key];
 const manual=keys24.filter(k=>picks.includes(k)),inferred=aiIntent24(q);
 return manual.length?manual:inferred.length?inferred:keys24.slice()
}
// Only these fixed, module-specific directions can be dispatched by the lead.
// In auto mode the model may choose numeric fields, never a free-text instruction.
const focus24={
 sales:[[/срок|сдач|просроч|дедлайн/,'overdue dueSoon','Проверить просроченные и ближайшие сроки сдачи'],[/владел|ответствен/,'withoutOwner','Проверить, у всех ли заказов есть владелец'],[/клиент|контракт|договор/,'customers contracts','Сверить объём реестров клиентов и договоров']],
 ops:[[/координат|gps/,'missingGps','Проверить точность координат для выездов'],[/сопровожд|дежур|контрол/,'supervised','Оценить потребность площадок в сопровождении'],[/сбо|проблем|инцидент/,'red openIncidents','Проверить недоступные локации и открытые сбои']],
 plan:[[/опозд|задерж|отмет/,'lateMarks lateStarts','Проверить задержки запуска и отметок'],[/резерв|замен/,'reserveGap','Оценить нехватку резервных вариантов'],[/факт|собра|сколько часов/,'plannedHours collectedHours','Сопоставить собранные часы с планом']],
 review:[[/сроч|критич/,'critical','Выделить критические отклонения'],[/ответ|непрочит|новые/,'unread','Проверить новые сигналы Reviews']],
 hr:[[/отдел|структур/,'departments unassignedDepartment','Проверить распределение по отделам'],[/оператор|график|бригад/,'scheduledToday operators pausedOperators','Оценить число операторов по графику на сегодня']],
 cash:[[/расход|трат|затрат/,'expensesUsd payrollUsd','Сверить расходы и долю Payroll'],[/долг|просроч|дебитор/,'overdueCount overdueInUsd overdueOutUsd','Проверить просроченные платежи'],[/выруч|оплат|поступлен/,'receivableUsd receivedUsd','Проверить полученные и ожидаемые оплаты клиентов']],
 finance:[[/остат|долг|выплат|оплат/,'approvedNetUsd paidUsd dueUsd','Сверить остаток по утверждённым выплатам'],[/расхожд|измен|проверк/,'needsCheck changed','Проверить расхождения в ведомости']],
 connect:[[/сбо|проблем|ошиб/,'errors','Проверить ошибки подключений']]
};
function aiFocus24(k,q,fields){
 return focus24[k].find(([pattern,names])=>fields?names.split(' ').some(n=>fields.includes(n)):pattern.test(fold(q)))?.[2]||team24[k][4]
}
function aiSummary24(k,r,q){
 const text=fold(q),flags=r.signals.slice().sort((a,b)=>Number(b.severity==='bad')-Number(a.severity==='bad'));
 const risk=flags.map(v=>'• '+v.title+' — '+v.detail).join('\n');
 const next=/дальше|сделать|предлож|следующ|действ|решить|поруч|провер|совет|риск|сначала|вниман/.test(text);
 const m=r.metrics;
 const focus=k==='sales'&&/срок|сда[чт]|сдать|дедлайн|три дня|трех дней/.test(text)?'Срок в ближайшие три дня — '+m.dueSoon+'. Просрочено — '+m.overdue+'.':
  k==='plan'&&/задерж|просроч|отстав/.test(text)&&(m.shiftsToday||m.confirmedToday)?'Задержки старта — '+m.lateStarts+'. Пропущенные отметки — '+m.lateMarks+'.':
  k==='ops'&&/gps|координат/.test(text)?'Без точных координат — '+m.missingGps+'.':'';
 return [focus,r.summary,risk,next&&r.tip?r.tip:''].filter(Boolean).join('\n\n')
}
function aiLocal24(key,q,facts){
 const targets=Object.keys(facts);
 if(key!=='lead'){
  const intents=aiIntent24(q);
  if(intents.length&&!intents.includes(key))return 'Мой раздел — «'+team24[key][2]+'». Для запроса по другим модулям выберите координатора на Главной.\n\n'+facts[key].summary;
  return aiSummary24(key,facts[key],q)
 }
 if(targets.length===1)return team24[targets[0]][0]+'\n'+aiSummary24(targets[0],facts[targets[0]],q);
 const active=targets.flatMap(k=>facts[k].signals.map(s=>({...s,k}))).sort((a,b)=>Number(b.severity==='bad')-Number(a.severity==='bad'));
 const top=active.length?'Сначала проверьте раздел «'+team24[active[0].k][0]+'». '+active[0].title+' — '+active[0].detail:'В выбранных разделах нет активных сигналов.';
 return top+'\n\n'+targets.map(k=>team24[k][0]+' · '+facts[k].summary).join('\n\n')
}
const aiRemote24=()=>onServer23&&!trainingLocked8()&&!aiSample24()&&!!integr8.available&&!!integr8.llm&&!apiErr8;
function aiPayload24(key,q,thread,facts){
 const history=thread?.key===key?thread.messages.slice(-8).map(m=>({role:m.role,text:m.text.slice(0,4000)})):[];
 const allow=key==='lead'?keys24:[key],metrics={};
 for(const k of allow)if(facts[k])metrics[k]=Object.fromEntries(Object.entries(facts[k].metrics).filter(([,n])=>Number.isFinite(n)));
 return {agent:key,question:q.slice(0,4000),history,metrics}
}
async function aiAnswer24(payload,local,useModel){
 if(!useModel)return {text:local,method:'local'};
 try{
  const reply=await api8('agent',payload);
  if(!reply.result?.answer?.trim())throw Error('Пустой ответ');
  return {text:reply.result.answer.trim().slice(0,12000),method:'model'}
 }catch{return {text:local,method:'fallback'}}
}
async function aiDispatch24(payload){
 const response=await api8('agent/route',payload),rows=response?.result?.assignments;
 if(!Array.isArray(rows)||!rows.length||rows.length>keys24.length||new Set(rows.map(r=>r.agent)).size!==rows.length||
    rows.some(r=>!keys24.includes(r.agent)||!Array.isArray(r.fields)||!r.fields.length||
     !r.fields.every(n=>typeof n==='string'&&Object.hasOwn(payload.metrics[r.agent],n))))throw Error('Неверные исполнители');
 return rows
}
function aiTask24(key,thread,question,fields){
 return {id:id(),thread:thread.id,key,subject:thread.key==='lead'?aiFocus24(key,question,fields):question,...(fields?{fields}:{} ),at:Date.now(),closed:false,report:'',method:'pending'}
}
async function aiWork24(t,facts,model){
 // No text or history from the coordinator enters a specialist's thread.
 const focus=Array.isArray(t.fields)?t.fields.filter(n=>typeof n==='string'&&Object.hasOwn(facts[t.key].metrics,n)):[];
 const ask=t.subject+(focus.length?'\nКлючевые показатели — '+focus.join(', '):'')+'\nОцени риск и предложи следующий шаг. Дай краткую сводку.';
 const result=await aiAnswer24(aiPayload24(t.key,ask,null,facts),aiSummary24(t.key,facts[t.key],ask),model);
 t.report=result.text;t.method=result.method;t.at=Date.now();t.closed=false
}
async function aiSend24(q=aiState24.drafts[aiSlot24()]||'',localOnly=false){
 const key=aiKey24(),sample=aiSample24(),slot=aiSlot24(),s=aiState24;
 q=String(q).trim().slice(0,4000);
 if(!known24(key)||!q||s.busy.has(slot))return;
 const source=db,stale=()=>db!==source||tgStale15||store23.conflict||readError;
 if(stale())return toast('Данные изменились. Обновите страницу перед проверкой.');
 const store=aiData24(true,sample),thread=aiThread24()||{id:id(),key,at:Date.now(),messages:[]};
 const history=thread.messages.slice(-8);
 let model=!localOnly&&!!s.remote[slot]&&aiRemote24(),note='';
 const targets=aiTargets24(key,q);
 const scopes=key==='lead'?keys24:targets;
 const facts=Object.fromEntries(scopes.map(k=>[k,aiRead24(k,sample)]));
 const payload=aiPayload24(key,q,thread,facts);
 const priority=/срочн|urgent/.test(fold(q))?'urgent':/высокий приоритет|важно/.test(fold(q))?'high':'normal';
 store.threads=[thread,...store.threads.filter(t=>t.id!==thread.id)];
 thread.at=Date.now();thread.messages.push({role:'user',text:q,at:thread.at});
 s.selected[slot]=thread.id;
 if(!localOnly)s.drafts[slot]='';
 s.busy.add(slot);
 aiSave24(sample);aiPaint24(true);
 try{
  let response,intent;
  if(model){
   try{
    const request=key==='lead'?{...payload,taskCounts:taskSnapshot25(q).metrics}:payload;
    const r=(await api8('agent/intent',request))?.result;
    if(!r||!['question','clarify','human_task','ai_task'].includes(r.kind)||
      (r.kind.endsWith('_task')?!r.title?.trim():!r.answer?.trim()))throw Error();
    intent=r
   }catch{model=false;note='OpenAI недоступен. Использованы локальные правила. '}
   if(stale())return
  }
  if(!intent)intent=localOnly?{kind:'question'}:localIntent25(q,history);
  if(intent.kind.endsWith('_task')&&intent.due&&!taskDate25(intent.due))
   intent={kind:'clarify',answer:'Проверьте срок и повторите задачу с датой в формате ДД.ММ.ГГГГ.'};
  if(intent.kind==='human_task'){
   response=handleHuman25(intent,thread,sample,priority)
  }else if(intent.kind==='ai_task'){
   let routes;
   if(model&&key==='lead'){
    try{routes=await aiDispatch24(payload);note='Исполнителей выбрал координатор. '}
    catch{note='Модель не выбрала исполнителей. Подбор по теме запроса. '}
    if(stale())return
   }
   const topic=[q,intent.title].join(' '),domains=aiIntent24(topic);
   // Explicitly addressing one specialist keeps keywords in the body from spawning unrelated tasks.
   const named=key==='lead'&&!model&&fold(q).match(/(?:^| )(?:агенту|агента|агент|ai) (?:по )?([а-яa-z]+)/)?.[1];
   const namedKey=named&&aiIntent24(named);
   if(namedKey?.length===1)routes=[{agent:namedKey[0]}];
   if(!routes&&key==='lead'&&!domains.length&&!/все[мх]? агент|все модул|по всем/.test(fold(q))){
    response={method:'clarify',text:'Уточните задачу и раздел, например «Проверь расходы» или «Попроси Малику уточнить дату оплаты».'}
   }else if(!model&&key!=='lead'&&domains.length&&!domains.includes(key)){
    response={method:'clarify',text:'Эта задача выходит за рамки раздела «'+team24[key][2]+'». Откройте «AI-агенты» на Главной и передайте её координатору.'}
   }else{
    const jobs=(routes||aiTargets24(key,topic).map(agent=>({agent}))).map(r=>{
     const t=aiTask24(r.agent,thread,topic,r.fields);
     if(key!=='lead')t.subject=intent.title;
     t.priority=priority;if(taskDate25(intent.due))t.due=intent.due;
     return t
    });
    store.tasks.unshift(...jobs);aiSave24(sample);
    for(const job of jobs){
     if(stale())return;
     await aiWork24(job,facts,model);
     if(stale())return;
     aiSave24(sample)
    }
    response={text:count(jobs.length,'отчёт','отчёта','отчётов')+(sample?' в примере смены.':' на проверке в Tasks.'),method:'tasks',refs:jobs.map(t=>t.id)}
   }
  }else if(intent.answer)response={text:intent.answer,method:intent.kind==='clarify'?'clarify':'model'};
  else{
   const selected=Object.fromEntries(targets.map(k=>[k,facts[k]]));
   response=await aiAnswer24(payload,key==='lead'&&taskQuestion25(q)?taskSnapshot25(q).text:aiLocal24(key,q,selected),false)
  }
  if(stale())return;
  thread.messages.push({role:'assistant',...response,text:note+response.text,at:Date.now()});
  thread.at=Date.now();aiSave24(sample)
 }catch{
  if(!stale()){
   thread.messages.push({role:'assistant',method:'clarify',text:'Проверка прервалась. Проверьте Tasks перед повторной попыткой.',at:Date.now()});
   aiSave24(sample)
  }
 }finally{
  if(s.owner===source){
   s.busy.delete(slot);
   if(slot===aiSlot24()&&aiPage24()==='chat')aiPaint24(!fly&&!$('dialog[open]'));
   else if(isStart25()){updateHub28();aiRefreshNav24()}
   else if(view==='home'&&['tasks','analytics'].includes(aiPage24())&&!fly&&!$('dialog[open]')&&!$('#aiHome24')?.contains(document.activeElement))render();
   else aiRefreshNav24()
  }
 }
}
