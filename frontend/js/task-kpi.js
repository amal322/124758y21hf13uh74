/* The editable "start" date is a plan. Only changes to the task's actual
   state, owner or deadline enter this journal. Never backfill old timestamps. */
const taskMark31=(r,at)=>({at,stage:r.stage,personId:r.kind==='human'?r.personId:'',due:r.due});
const sameMark31=(a,b)=>a.stage===b.stage&&a.personId===b.personId&&a.due===b.due;
function taskRecord31(next,old,at=Date.now()){
 const marks=old?.marks31||[];
 if(old?.kind!=='human'&&next.kind!=='human'&&!marks.length)return;
 const last=marks.at(-1);
 const value=taskMark31(next,Math.max(at,last?.at??0));
 const prior=old&&taskMark31(old,value.at);
 if(prior&&sameMark31(prior,value))return;
 // An old record first observed at edit can supply context, never a start or end time.
 next.marks31=marks.length?[...marks,value]:prior?[{...prior,observed:true},value]:[value]
}
function taskMarksValid31(row){
 if(row.bot31!==undefined&&(!taskBotMatches31(row,row.bot31)||!taskBotId31(row.bot31?.token)))return false;
 const list=row.marks31;
 if(list===undefined)return true;
 if(!Array.isArray(list)||!list.length)return false;
 let last=null;
 const received=new Set();
 for(const v of list){
  if(!v||!Number.isSafeInteger(v.at)||v.at<0||v.at>=253402282800000||
     typeof v.personId!=='string'||v.personId.length>256||typeof v.stage!=='string'||
     !/^[a-z0-9_-]{1,100}$/i.test(v.stage)||(v.due!==''&&!taskDate25(v.due))||
     v.observed!==undefined&&(last||v.observed!==true)||
     last&&(last.at>v.at||sameMark31(last,v)))return false;
  if(v.source!==undefined||v.eventId!==undefined){
   if(v.source!=='telegram'||!taskBotId31(v.eventId)||received.has(v.eventId)||v.observed||!last||
      !v.personId||last.personId!==v.personId||last.due!==v.due||
      !(last.stage==='new'&&v.stage==='work'||last.stage==='work'&&v.stage==='done'))return false;
   received.add(v.eventId)
  }
  last=v
 }
 return sameMark31(last,taskMark31(row,last.at))
}
function taskHistory31(row){
 if(!row||row.native)return '';
 const entries=row.marks31||[];
 const actions=row.kind==='human'?(row.stage==='done'?[['work','Возобновить']]:
  row.stage==='work'?[['review','На проверку'],['done','Завершить']]:
  row.stage==='review'?[['work','Вернуть в работу'],['done','Завершить']]:
  [['work','Начать работу']]):[];
 const meta=actions.length?'<div class="tkActions31"><small>Отметка по Ташкенту</small>'+actions.map(([id,label])=>
  '<button type="button" data-stage31="'+id+'">'+label+'</button>').join('')+'</div>':'';
 if(!entries.length)return meta;
 const cols=new Map(taskCols25().map(([id,label])=>[id,label]));
 const log=entries.map((v,i)=>{
  const prev=entries[i-1],name=v.personId?tkHuman25(v.personId)?.name||'Бывший сотрудник':'AI';
  const label=cols.get(v.stage)||'Удалённая колонка';
  const reason=prev&&prev.due!==v.due?'Срок '+(dt(prev.due)||'—')+' → '+(dt(v.due)||'—'):
   v.due?'До '+dt(v.due):'Без срока';
  return '<li><span>'+(v.observed?'Прежний статус':esc(pretty(v.at))+'<small>'+(v.source==='telegram'?'Telegram':'В приложении')+'</small>')+'</span><span>'+esc(label)+' · '+esc(name)+'<small>'+esc(reason)+'</small></span></li>'
 }).reverse().join('');
 return meta+'<details class="tkHistory31"><summary>История задачи · '+entries.length+'</summary><ul>'+log+'</ul></details>'
}
// Reconstruct the last state at the cutoff. Count the final close only once.
// A new owner or a reopened task starts a fresh cycle. Review time is excluded.
function taskState31(t,cutoff,current){
 const list=t.marks31||[];
 if(!list.length)return current&&t.kind==='human'?{...taskMark31(t,null),closedAt:null,startedAt:null,elapsed:null}:null;
 let last=null,first=null,active=null,elapsed=0,partial=false,closedAt=null,due='';
 for(const v of list){
  if(v.at>cutoff)break;
  const changed=last&&last.personId!==v.personId;
  if(changed||last?.stage==='done'&&v.stage!=='done'){
   first=null;active=null;elapsed=0;partial=false;closedAt=null
  }
  if(!last||changed||v.stage!==last.stage){
   if(active!==null){elapsed+=v.at-active;active=null}
   if(v.stage==='work'){
    if(v.observed)partial=true;
    else {active=v.at;first??=v.at}
   }
   if(v.stage==='done'&&!v.observed){closedAt=v.at;due=v.due}
  }
  last=v
 }
 if(!last?.personId)return null;
 return {...last,startedAt:first,closedAt,due:closedAt===null?last.due:due,
  elapsed:partial||first===null||closedAt===null?null:elapsed}
}
function taskStats31(list){
 const done=list.filter(x=>x.closedAt!==null);
 const timed=done.filter(x=>x.due),samples=done.filter(x=>x.elapsed!==null).map(x=>x.elapsed).sort((a,b)=>a-b);
 const n=samples.length;
 return {open:list.filter(x=>x.stage!=='done').length,work:list.filter(x=>x.stage==='work').length,
  late:list.filter(x=>x.late).length,done:done.length,unknown:list.filter(x=>x.stage==='done'&&x.closedAt===null).length,
  onTime:timed.filter(x=>x.timely).length,due:timed.length,samples:n,
  median:n?(samples[(n-1)>>1]+samples[n>>1])/2:null}
}
function taskKpi31(people,month,date='',data=db,now=Date.now()){
 const from=date||month+'-01',next=date?opPlus15(date,1):opPlus15(from,32).slice(0,7)+'-01';
 const cutoff=Math.min(now,Date.parse(next+'T00:00:00+05:00')-1),asOf=taskStamp25(cutoff);
 const byPerson=new Map(people.map(p=>[p.id,{person:p,list:[]}]));
 const entries=[];
 if(from<=asOf)for(const task of data.tasks25?.rows||[]){
  const x=taskState31(task,cutoff,cutoff===now);
  if(!x||!byPerson.has(x.personId))continue;
  if(x.stage==='done'&&(x.closedAt!==null?taskStamp25(x.closedAt)<from:cutoff!==now))continue;
  const entry={...x,task,timely:!!x.due&&x.closedAt!==null&&taskStamp25(x.closedAt)<=x.due,
   late:x.stage!=='done'&&!!x.due&&x.due<asOf};
  byPerson.get(x.personId).list.push(entry);entries.push(entry)
 }
 const rows=[...byPerson.values()].map(r=>({...r,...taskStats31(r.list)}))
  .sort((a,b)=>b.late-a.late||b.list.length-a.list.length||a.person.name.localeCompare(b.person.name,'ru'));
 return {asOf,rows,empty:!entries.length,future:from>asOf,...taskStats31(entries)}
}
function taskElapsed31(ms){
 if(ms===null)return '—';
 if(ms<60000)return '<1 мин';
 const m=Math.round(ms/60000);
 return [m>=60?number(Math.floor(m/60))+' ч':'',m%60?m%60+' мин':''].filter(Boolean).join(' ')
}
function taskKpiPeople31(people){
 const pid=f.kpi31?.person;
 return pid?people.filter(p=>p.id===pid):people
}
function taskKpiCsv31(data){
 const header=['Срез','Сотрудник','ID задачи','Задача','Статус','Начало работы (Ташкент)','Завершение (Ташкент)','Срок','В работе, мин','В срок','Открыта с просрочкой'];
 const stage=new Map(taskCols25().map(([id,name])=>[id,name]));
 const stamp=at=>at===null?'':taskStamp25(at)+' '+opClock15(opMinute15(at));
 return payExportTable21([header,...data.rows.flatMap(r=>r.list.map(x=>[data.asOf,r.person.name,'EG-'+x.task.seq,x.task.title,
  stage.get(x.stage)||'Удалённая колонка',stamp(x.startedAt),stamp(x.closedAt),x.due,x.elapsed===null?null:x.elapsed/60000,
  x.closedAt!==null&&x.due?(x.timely?'Да':'Нет'):'',x.stage!=='done'?(x.late?'Да':'Нет'):'']))])
}
function taskKpiDownload31(){
 const month=hrMonthValue10(),date=lifeDate8(f.hrDate)&&f.hrDate.startsWith(month+'-')?f.hrDate:'';
 const data=taskKpi31(taskKpiPeople31(db.people),month,date);
 if(!data.empty)return download('EGOX-KPI-Tasks-'+(date||month)+'.csv','text/csv;charset=utf-8',taskKpiCsv31(data))
}
function taskKpiView31(people,month,date=''){
 const data=taskKpi31(taskKpiPeople31(people),month,date);
 const manager=btn('task25Manager31','',ico('list-checks',14)+'Таск-менеджер'+ico('arrow-up-right',13),'tmManager31');
 const who=sel('kpi_task_person',people.map(p=>[p.id,p.name]).sort((a,b)=>a[1].localeCompare(b[1],'ru')),
  f.kpi31?.person,'Все сотрудники','data-k-filter31="person" aria-label="Сотрудник"');
 const hint='Открытые на '+dt(data.asOf)+' и закрытые за '+(date?'день':'месяц')+'. Только задачи сотрудников.';
 const bar='<div class="kPick31">'+who+'<span class="spacer"></span>'+
  (data.empty?'':btn('task25Csv31','',ico('download',14)+'CSV','txt','Скачать журнал выбранных задач')+manager)+'</div>';
 if(data.empty){
  const heading=data.future?'Период ещё не наступил':'Нет задач сотрудников за этот период';
  const note=data.future?'Выберите прошедший или текущий период.':'В таск-менеджере выберите сотрудника и нажмите «Начать работу» в карточке задачи. Закрытые задачи без даты не входят в статистику.';
  return '<div id="taskKpi31">'+(f.kpi31?.person?bar:'')+'<div class="tmEmpty31">'+ico('list-checks',25)+'<b>'+heading+'</b><span>'+note+'</span>'+manager+'</div></div>'
 }
 const cols=new Map(taskCols25().map(c=>[c[0],c])),orders=new Map(db.orders.map(o=>[o.id,o.name]));
 const total='<div class="kSummary31">'+kMetric31('Открыто',data.open,'В работе · '+data.work)+kMetric31('Просрочено',data.late,'Среди открытых',data.late?'kWarn31':'')+
  kMetric31('Завершено',data.done,'Со сроком · '+data.due)+kMetric31('В срок',hrPct10(data.onTime,data.due),data.due?data.onTime+' из '+data.due:'Нет замеров')+
  kMetric31('В работе · медиана',esc(taskElapsed31(data.median)),count(data.samples,'замер','замера','замеров'))+'</div>';
 const labels=['Открыто','В работе','Просрочено','Завершено','В срок','Медиана'];
 const head='<div class="tmGrid31 tmHeader31"><span>Сотрудник</span>'+labels.map(n=>'<span>'+n+'</span>').join('')+'</div>';
 const taskRow=x=>{
  const {task:t}=x,col=cols.get(x.stage)||[x.stage,'Удалённая колонка','#999ba5'];
  const end=x.closedAt!==null?esc(pretty(x.closedAt)):x.stage==='done'?'Без отметки':'—';
  const note=x.late?'Просрочено':x.closedAt!==null&&x.due?(x.timely?'В срок':'Позже срока'):col[1];
  const status='<span class="'+(x.late||note==='Позже срока'?'tmLate31':x.timely?'tmGood31':'')+'">'+esc(note)+'</span>';
  const sub=(lbl,s)=>'<span><small>'+lbl+'</small>'+s+'</span>';
  return btn('task25Open',t.id,'<span class="tmLabel31">'+taskStatus25(col)+'<span><b>'+esc(t.title)+'</b><small>EG-'+t.seq+' · '+esc(orders.get(t.orderId)||t.type)+' · '+esc(col[1])+'</small></span></span>'+
   sub('Начало',x.startedAt===null?'—':esc(pretty(x.startedAt)))+sub('Завершение',end)+
   sub('В работе',esc(taskElapsed31(x.elapsed)))+sub('Срок '+(dt(x.due)||'—'),status)+ico('chevron-right',13),'tmTask31')
 };
 const line=r=>{
  const values=[r.open,r.work,r.late,r.done,hrPct10(r.onTime,r.due),esc(taskElapsed31(r.median))];
  const cells=values.map((n,i)=>'<span data-label="'+labels[i]+'"'+(i===2&&r.late?' class="tmLate31"':'')+'>'+n+
   (i===4&&r.due?'<small>'+r.onTime+' из '+r.due+'</small>':i===5&&r.samples?'<small>'+count(r.samples,'замер','замера','замеров')+'</small>':'')+'</span>').join('');
  const person='<span class="tmLabel31">'+ico('chevron-right',13)+avatar20(r.person,25)+'<span><b>'+esc(r.person.name)+'</b><small>'+esc(position20(r.person))+'</small></span></span>';
  if(!r.list.length)return '<div class="tmGrid31 tmNone31">'+person+'<span>Нет задач</span></div>';
  return '<details class="tmGroup31" data-hr-person15="'+esc(r.person.id)+'"'+(f.hrOpen15?.includes(r.person.id)?' open':'')+'><summary class="tmGrid31">'+person+cells+'</summary>'+
   r.list.sort((a,b)=>+b.late-+a.late||(a.due||'9999').localeCompare(b.due||'9999')).map(taskRow).join('')+'</details>'
 };
 return '<div id="taskKpi31">'+bar+total+'<div class="tmTop31">'+hint+'</div>'+
  '<details class="tmNote31"><summary>Как считаются показатели'+(data.unknown?' · без даты закрытия '+data.unknown:'')+'</summary>'+
   '<p>Берём последний статус на конец периода или на сейчас по Ташкенту. Срок фиксируется при закрытии. В процент выполнения в срок входят только закрытые задачи с дедлайном и известной датой завершения.</p>'+
   '<p>Медиана показывает, сколько времени закрытые задачи проводили в статусе «В работе», включая нерабочее время. Статус «На проверке» исключён. После повторного открытия или смены исполнителя измерение начинается заново. Эти минуты не входят в расчёт зарплаты.</p>'+
   '<p>История начинается с первого изменения статуса, срока или исполнителя. Для прежних задач без отметок доступен только текущий статус. Удалённые задачи не входят в отчёт. Нажмите на задачу, чтобы открыть её текущую карточку.</p></details>'+
  head+data.rows.map(line).join('')+'</div>'
}

// Persist the exact published revision before calling Telegram. A lost response
// is retryable with the same token. Only an explicit confirmation can publish.
const taskBotId31=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
const taskBotEligible31=t=>t?.kind==='human'&&['new','work'].includes(t.stage);
function taskBotMatches31(t,b){
 return !!b&&taskBotEligible31(t)&&Object.keys(b).length===6&&['id','title','personId','due','stage'].every(k=>t[k]===b[k])
}
function taskLatest31(old){
 const t=old.native?tasksRows25().find(t=>t.native&&t.id===old.id):db.tasks25?.rows.find(t=>t.id===old.id);
 if(!t||['kind','key','personId','title','stage','start','notes','priority','reviewer','type','orderId',
      'module28','tags28','link28','report','method','at'].some(k=>t[k]!==old[k])||
    t.due!==old.due||t.marks31?.length!==old.marks31?.length||t.bot31?.token!==old.bot31?.token)return null;
 return t
}
async function taskWithdraw31(binding){
 if(!binding||tgTraining17()||!telegramReady15())return;
 try{await api8('telegram/work',{id:binding.id,token:binding.token,withdraw:true})}
 catch{toast('Бот не подтвердил отзыв. Старые отметки задачи в EGOX не принимаются.')}
}
function taskBotPanel31(t){
 if(!taskBotEligible31(t)||tgTraining17())return '';
 const linked=telegramReady15(t.personId);
 const help=!linked?'Для отправки нужна личная привязка через «Подключения → Telegram».':
  t.bot31?'Версия связана с ботом. Повторная отправка той же версии не дублирует активное задание.':
  'Сотрудник отметит '+(t.stage==='new'?'начало и завершение':'завершение')+' работы в чате с ботом.';
 return '<div class="tkBotActions31"><small>'+help+'</small><div>'+
  '<button type="button" data-send31>Отправить в Telegram</button>'+
  (t.bot31?'<button type="button" data-withdraw31>Отозвать</button>':'')+'</div></div>'
}
function taskBind31(t){
 if(!taskBotEligible31(t)||tkBlocked25()||!storable||tgTraining17()||!telegramReady15(t.personId)||!tkHuman25(t.personId))return null;
 if(t.bot31)return t.bot31;
 const {id:key,personId,title,due,stage}=t;
 t.bot31={id:key,personId,title,due,stage,token:id()};
 persist(true);
 if(!storable){delete t.bot31;return null}
 return t.bot31
}
function taskBotControls31(old,popup){
 const {form,fail}=popup,send=$('[data-send31]',form),withdraw=$('[data-withdraw31]',form);
 if(!send)return;
 const changed='Карточка изменилась. Закройте её и откройте заново.';
 const verify=()=>{
  if(!popup.popup.isConnected)return;
  if(popup.dirty())return fail('Сначала сохраните изменения.');
  if(tkBlocked25()||!storable||tgTraining17())return fail('Проверьте подключение и сохранение данных.');
  const current=taskLatest31(old);
  if(!current)return fail(changed);
  return current
 };
 if(withdraw)withdraw.onclick=()=>{
  if(!verify())return;
  warningDialog12('Отключить кнопки этой задачи у сотрудника? Сообщение останется в чате.','Отозвать',()=>{
   const t=verify();if(!t)return;
   const binding=t.bot31;delete t.bot31;persist(true);
   if(!storable){t.bot31=binding;return fail('Отзыв не сохранён. Проверьте базу.')}
   taskWithdraw31(binding);popup.done();toast('Отметки этой версии отключены')
  },'telegram')
 };
 send.onclick=async()=>{
  if(!verify())return;
  if(!telegramReady15(old.personId)&&localMode8()){
   send.disabled=true;
   try{await refreshIntegrations8()}finally{send.disabled=false}
  }
  const t=verify();if(!t)return;
  const owner=tkHuman25(t.personId);
  if(!owner||!telegramReady15(t.personId))return fail('Запустите локальный сервис и привяжите сотрудника через «Подключения → Telegram».');
  const message='Получатель — '+owner.name+'. Задача «'+t.title+'». '+(t.due?'Срок — '+dt(t.due)+'.':'Без срока.')+
   ' Статус — '+(t.stage==='work'?'в работе':'новое')+'. Бот получит название, срок, статус и идентификаторы задания и сотрудника.';
  warningDialog12(message,'Отправить в Telegram',async()=>{
   const current=verify();if(!current)return;
   if(tkHuman25(t.personId)?.name!==owner.name)return fail(changed);
   const binding=taskBind31(current);
   if(!binding)return fail('Проверьте привязку и сохранение данных.');
   old.bot31=binding;
   send.disabled=true;
   try{
    const response=await api8('telegram/work',binding);
    if(current.bot31?.token!==binding.token&&current.stage!=='done')return;
    if(popup.popup.isConnected&&!popup.dirty())popup.done();
    telegramSchedule15();
    toast(response.queued?'Задача в очереди Telegram':'Эта версия уже передавалась боту. Чтобы отправить заново, отзовите её.')
   }catch(e){
    const text='Отправка не подтверждена. '+e.message+' Можно повторить отправку.';
    if(popup.popup.isConnected)fail(text);else toast(text)
   }finally{send.disabled=false}
  },'telegram')
 }
}
async function taskBotEvent31(e){
 if(!e||!['taskStart','taskEnd'].includes(e.type)||e.source!=='telegram'||!taskBotId31(e.id)||
    !Number.isSafeInteger(e.at)||e.at<0||e.at>=253402282800000)return false;
 if(tkBlocked25()||!storable||db.training16||typeof opDemoDb15!=='undefined'&&db===opDemoDb15)return false;
 const rows=db.tasks25?.rows||[],t=rows.find(x=>x.id===e.jobId);
 if(!t||e.scope!=='work_'+t.id||!taskBotMatches31(t,t.bot31)||e.token!==t.bot31.token||
    e.personId!==t.personId||!tkHuman25(t.personId)||rows.some(r=>r.marks31?.some(m=>m.eventId===e.id)))return true;
 if(t.stage!==(e.type==='taskStart'?'new':'work')||e.at<(t.marks31?.at(-1)?.at??0))return true;
 const next={...t,stage:e.type==='taskStart'?'work':'done'};
 taskRecord31(next,t,e.at);
 Object.assign(next.marks31.at(-1),{source:'telegram',eventId:e.id});
 if(next.stage==='done')delete next.bot31;
 else next.bot31={...t.bot31,stage:next.stage};
 const index=rows.indexOf(t);
 rows[index]=next;
 try{persist(true)}catch{rows[index]=t;return false}
 if(!storable){rows[index]=t;return false}
 // Dialogs live outside #root. Do not touch a user's unsaved edits or silently
 // overwrite a new Telegram status when a stale dialog is submitted later.
 const dialog=$('#tkDialog25');
 if(dialog?.dataset.taskId31===t.id){
  const warning=$('[role="alert"]',dialog);
  warning.hidden=false;warning.textContent='Статус изменён в Telegram. Скопируйте нужные изменения и откройте задачу заново.'
 }
 if($('#tasks25')){tasksPaint25();aiRefreshNav24()}
 else if($('#taskKpi31'))render();
 else if(isStart25())updateHub28();
 return true
}
