/* Shift edits are inputs to dispatch. A proposed crew is only committed as a
   whole, in lead-first order. Never mutate a generated job or a saved shift. */
const editPriorities16={high:'Высокий',normal:'Обычный',low:'Низкий',exclude:'Исключить'};
function editRoster18(o,r){
 const cfg=r.cfg;
 const prior=(typeof capacityRuns16==='function'?capacityRuns16():opRuns15())
  .filter(v=>opSlot15(v)!==opSlot15(r));
 const ledger=dispatchLedger15(o,r.date,prior,cfg);
 const after=r.date===day()&&Number.isInteger(cfg.startFrom16)?cfg.startFrom16:0;
 const roster=roster15(r.date,cfg,db.people,ledger.busy,after);
 const available=new Map(roster.map(t=>[t.p.id,t])),names=new Map(db.people.map(p=>[p.id,p.name]));
 return {prior,ledger,after,roster,available,names}
}
const editTime18=(start,end)=>opClock15(start)+'–'+opClock15(end);
const editWindows18=t=>(t.windows18||[t]).map(v=>editTime18(v.at,v.end)).join(', ');
// Show the windows the solver starts with, not a day-long "busy" flag for a
// person with an assignment in a different project. Travel is tested per stop.
function editAvailability18(o,r,model=editRoster18(o,r)){
 const {cfg,date}=r,{available,prior,after,ledger}=model;
 const shift=editTime18(cfg.start,cfg.end);
 const operators=operators20();
 if(!operators.length)return '<div class="e18Nobody">'+ico('users-round',17)+
  '<div><b>В HR пока нет операторов</b><p>Добавьте сотрудника, укажите рабочие дни, часы и точку выезда. Затем вернитесь к плану.</p></div>'+
  btn('hr10New','',ico('plus',14)+'Добавить оператора','btn violet')+'</div>';
 const dayIdx=(new Date(date+'T00:00Z').getUTCDay()+6)%7;
 const other=new Map(),orders=new Map(db.orders.map(v=>[v.id,v.name]));
 for(const run of prior){
  if(run.date!==date)continue;
  for(const job of run.jobs){
   for(const leg of job.crew){
    const span=span18(job,leg,run.events);
    if(!span||span.end<=span.start)continue;
    const row={start:span.start,end:span.end,project:orders.get(run.orderId)||'Другой заказ',name:job.name,shift:run.cfg?.shift18||1};
    if(!other.has(leg.personId))other.set(leg.personId,[]);
    other.get(leg.personId).push(row)
   }
  }
 }
 function why(p){
  if(cfg.team?.length&&!cfg.team.includes(p.id))return 'Вне состава смены';
  if(p.paused)return 'Работа приостановлена';
  if(!p.week?.includes(dayIdx))return 'Выходной по графику';
  if(p.capacity===0)return 'Нулевая выработка в HR';
  if(p.external>=p.capacity)return 'Полная внешняя загрузка';
  const start=Math.max(cfg.start,p.dispatch?.start??0),end=Math.min(cfg.end,p.dispatch?.end??1440);
  if(end<=start)return 'Вне рабочего времени';
  if(after>=end)return 'Рабочее время истекло';
  const busy=ledger.busy.get(p.id);
  if(busy?.stops>=Math.min(cfg.maxStops16||Infinity,busy?.limit18||Infinity))return 'Лимит выездов за день';
  if(p.capacity>0&&end-Math.ceil((end-start)*(p.external||0)/p.capacity)<=Math.max(after,start))return 'Внешняя загрузка';
  return other.has(p.id)?'Нет окна между выездами':'Нет подходящего времени'
 }
 const reasons=new Map(),none=!available.size,open=f.openRoster18??none;
 const rows=operators.map(p=>{
  const t=available.get(p.id),label=t?editWindows18(t):why(p);
  if(!t)reasons.set(label,(reasons.get(label)||0)+1);
  if(!open)return '';
  const bookings=(other.get(p.id)||[]).sort((a,b)=>a.start-b.start);
  const profile=btn('edit16HR',p.id,esc(p.name),'txt','График в HR · '+p.name);
  return '<div class="e18RosterLine"><div>'+profile+'<small>HR · '+editTime18(p.dispatch?.start??cfg.start,p.dispatch?.end??cfg.end)+'</small></div>'+
   '<span class="'+(t?'opGreen15':'')+'">'+label+'</span><div>'+bookings.map(item=>'<div><b>'+editTime18(item.start,item.end)+
   '</b> · '+esc(item.project)+' · смена '+esc(item.shift)+' · '+esc(item.name)+'</div>').join('')+(bookings.length?'':'—')+'</div></div>'
 }).join('');
 const summary=none?'Нет свободных операторов на '+shift:'Доступно операторов · '+available.size+' из '+operators.length;
 const reason=none?[...reasons.entries()].map(([s,n])=>s+' · '+n).join('   /   '):other.size?'Есть выезды в других планах · '+other.size:'Свободное время и выезды за день';
 return '<div class="e18Roster'+(none?' emptyTeam':'')+'"><div class="e18RosterTop">'+
  btn('edit16Hours','',ico('chevron-down',14)+'<span><b>'+summary+'</b> <small>'+esc(reason)+'</small></span>','e18Toggle',open?'Скрыть графики и выезды':'Показать графики и выезды','aria-expanded="'+open+'"')+
  '<div class="spacer"></div>'+btn('op15Tab','settings',ico('settings-2',14)+'Параметры смены','txt link')+
  btn('hr10Schedule',r.date,ico('calendar-range',14)+'Загрузка команды','txt link')+'</div>'+
  (open?'<div class="e18RosterBody"><p>Свободное время до назначения этих выездов. Время в пути учитывается при расчёте маршрута.</p>'+
   '<div class="e18RosterLine e18RosterHeader"><span>Сотрудник</span><span>Свободное время</span><span>Другие выезды за день</span></div>'+rows+'</div>':'')+'</div>'
}
function editModel16(o,r){
 const cfg={...r.cfg,overrides16:[]},changes=r.cfg.overrides16||[];
 const model=editRoster18(o,r),{ledger,roster,available,names}=model;
 const rows=new Map();
 function entry(id,loc){
  if(!rows.has(id)){
   const site=loc||findLoc(id);
   rows.set(id,{id,site,need:site?dispatchCrew15(site,cfg):1,candidates:[],priority:'normal',people:[]})
  }
  return rows.get(id)
 }
 o.requirements.forEach((req,i)=>{
  const line=o.plan?.lines[i];
  const left=lifeUnits8(line?.target??req.hours)-Math.max(ledger.known[i],lifeUnits8(line?.collected||0))-ledger.pending[i];
  if(left<=0)return;
  // Include excluded sites in the editor so the dispatcher can restore them.
  for(const c of dispatchCandidates15(o,i,r.date,null,cfg)){
   const limit=Math.min(o.siteLimit==null?Infinity:lifeUnits8(o.siteLimit),o.hoursPerDevice==null?Infinity:lifeUnits8(o.hoursPerDevice)*c.l.cap);
   const remaining=limit-(ledger.used.get(c.l.id)||0);
   if(remaining<=0)continue;
   entry(c.l.id,c.l).candidates.push({...c,volume:Math.min(remaining,left,c.cap*c.per)/100})
  }
 });
 for(const j of r.jobs.filter(opActive15)){
  entry(j.siteId).job=j;
  for(const b of j.reserves)Object.assign(entry(b.siteId),{backup:b,source:j})
 }
 for(const v of changes)Object.assign(entry(v.siteId),{priority:v.priority,people:v.people,changed:true});
 for(const x of rows.values()){
  const {site,job,backup,people,need,candidates}=x;
  x.name=site?.name||job?.name||backup?.name||'Удалённая локация';
  const result=job||backup;
  x.process=uniq([result?.process,...candidates.map(c=>c.p.name)].filter(Boolean));
  x.blockers=result?.blockers||candidates[0]?.blockers||[];
  x.lock=!site||!candidates.length?'Недоступна по условиям заказа':ledger.taken.has(x.id)?'Занята в другой смене':ledger.reserved.has(x.id)?'В резерве другой смены':'';
  x.state=x.priority==='exclude'?'exclude':x.lock?'busy':job?'plan':backup?'backup':'other';
  x.team=people.length?people:job?.crew.map(leg=>leg.personId)||[];
  x.teamNames=x.team.length?x.team.map(id=>names.get(id)||'Нет в HR'):Array.isArray(backup?.crew)?backup.crew.map(p=>p.name):[];
  x.errors=[];
  if(x.state!=='exclude'&&!x.lock){
   if(cfg.greenOnly16&&site.status==='yellow'&&!backup)x.errors.push('По условиям смены жёлтые локации подходят только для резерва.');
   if(roster.length&&need>roster.length)x.errors.push('Нужно '+crewCaption13(need)+', доступно '+roster.length);
   if(people.length){
    if(people.length!==need)x.errors.push('Изменился размер команды. Выберите состав заново.');
    if(people.some(id=>!available.has(id)))x.errors.push('Оператор недоступен. Проверьте состав смены и график в HR.');
    if(job&&people.join('|')!==job.crew.map(p=>p.personId).join('|'))x.errors.push('Состав выезда отличается от выбранного.');
   }
   if(!job&&(people.length||x.priority==='high')&&!x.errors.length)x.errors.push(backup?'В резерве, выезд пока не назначен.':'Выезд не вошёл в план. Проверьте ограничения смены.');
  }
  x.search=fold([x.name,site?.city,site?.address,...x.process,...x.teamNames].join(' '));
 }
 return {...model,rows,changes}
}
function editState16(x){
 const label={plan:'В плане',backup:'Резерв',other:'Вне плана',exclude:'Исключена',busy:'Недоступна'}[x.state];
 return '<span class="e16State '+x.state+'">'+label+'</span>'
}
function editCrew16(x,model){
 const {site,job,source,need,people,id,lock}=x;
 const {available,names}=model;
 const off=x.priority==='exclude'||lock;
 const info=[site&&siteSize13(site)?siteSize13(site)+' помещение':'',modeLabel11(site,job?.l2??x.backup?.l2??source?.l2??(new Set(x.candidates.map(c=>c.p.l2)).size===1?x.candidates[0].p.l2:null)),site?.hours].filter(Boolean);
 const pin=!off&&!people.length&&x.team.length===need&&x.team.every(pid=>available.has(pid));
 const tools=btn('edit16Toggle',id,ico('chevron-up',14)+'Свернуть','txt');
 let composition='';
 if(!off&&need<=available.size){
  // Start from dispatch's existing crew, or leave slots blank until the first
  // explicit selection. Unfilled slots then use the earliest free operators.
  const list=Array.from(available.values()).sort((a,b)=>a.at-b.at||a.p.name.localeCompare(b.p.name,'ru'));
  const options=list.map(t=>'<option value="'+esc(t.p.id)+'">'+esc(t.p.name)+' · '+editWindows18(t)+'</option>');
  const fields=Array.from({length:need},(_,i)=>{
   const chosen=x.team[i]||'';
   const role=i===0?'Старший':need===2?'Помощник':'Помощник '+i;
   const placeholder=!chosen?'Выбрать оператора':(names.get(chosen)||'Нет в HR')+' · недоступен';
   const choices=options.map((html,n)=>list[n].p.id===chosen?html.replace('<option ','<option selected '):html).join('');
   return '<label>'+role+'<select data-crew="'+i+'" aria-label="'+esc(role+' · '+x.name)+'">'+
    (!available.has(chosen)?'<option value="" disabled selected>'+esc(placeholder)+'</option>':'')+choices+'</select></label>'
  }).join('');
  composition='<div class="e16Slots">'+fields+'</div><div class="e16Note">'+
   (people.length?'Состав закреплён только на этот выезд. ':'Выберите оператора или оставьте автоподбор. ')+(need>1?'Первый оператор ведёт выезд. При замене закрепляется вся команда.':'')+
   (need>1&&!x.team.length?' Свободные места заполнятся автоматически.':'')+'</div>'
 }
 const warnings=[lock,...x.errors,...(off?[]:x.blockers)].filter(Boolean);
 const details=job?'Запись '+opClock15(job.start)+'–'+opClock15(job.end)+' · настройка '+job.setup+' мин':source?'Резерв для «'+source.name+'»':'';
 return '<div class="e16Detail"><div class="e16Line"><b>'+esc(crewCaption13(need))+'</b><span>'+esc(info.join(' · '))+'</span><span class="spacer"></span>'+
  (people.length?btn('edit16Auto',id,ico('rotate-ccw',13)+'Автоподбор','txt'):
   pin?btn('edit16Pin',id,ico('pin',13)+'Закрепить состав','txt'):'')+
  (x.changed?btn('edit16Reset',id,'Сбросить выбор','txt'):'')+tools+'</div>'+
  (details?'<div class="e16Note">'+esc(details)+'</div>':'')+
  (x.process.length>1?'<div class="e16Note">Процессы · '+esc(x.process.join(' · '))+'</div>':'')+
  (warnings.length?'<div class="e16Warn">'+ico('info',14)+esc(warnings.join(' · '))+'</div>':'')+
  (x.state==='exclude'?'<div class="e16Note">Локация исключена из плана и резерва. Для возврата выберите приоритет.</div>':'')+
  composition+'</div>'
}
function editRow16(x,model){
 const {job,site,backup,name,id,priority}=x,open=f.editSite16===id;
 const result=job||backup,err=x.errors.length||x.lock,flag=err||x.blockers.length&&priority!=='exclude';
 const status=site?.status||result?.status;
 const process=x.process[0]||'Нет доступных процессов';
 const location='<span class="e16Place">'+(status?'<span title="'+esc(statusNames[status])+'">'+dotStatus(status)+'</span>':'')+
  '<span class="e16Stack"><b>'+esc(name)+'</b><small>'+esc(process)+(x.process.length>1?' +'+(x.process.length-1):'')+'</small></span></span>';
 const estimate=!result&&x.state==='other'&&x.candidates.length?x.candidates.reduce((a,c)=>a.volume>=c.volume?a:c):null;
 const volume=result?hr7(result.hours):estimate?'до '+hr7(estimate.volume):'—';
 const sub=result?result.devices+' устр.':estimate?'до '+estimate.cap+' устр.':'';
 const team=x.state==='exclude'?'—':x.teamNames.length?x.teamNames.join(', '):model.available.size?'Автоподбор':'Не назначены';
 const summary=x.state==='exclude'?'':x.people.length?'Вручную · '+x.people.length+' / '+x.need:job?'Авто · '+opClock15(job.start-job.setup):backup&&x.teamNames.length?'Если нужна замена':crewCaption13(x.need);
 const prioritySelect=sel('editPriority16',Object.entries(editPriorities16),priority,undefined,'data-priority="'+priority+'" aria-label="Приоритет · '+esc(name)+'" '+(x.lock?'disabled':''));
 const problem=[x.lock,...x.errors,...x.blockers].filter(Boolean).join(' · ');
 const toggle=(content,cls,label)=>btn('edit16Toggle',id,content,cls,label+' · '+name,'aria-expanded="'+open+'"');
 return '<article class="e16Item'+(open?' open':'')+'" data-site="'+esc(id)+'" data-keywords="'+esc(x.search)+'" data-group="'+x.state+'" data-edited="'+(x.changed?'1':'0')+'">'+
  '<div class="e16Grid">'+toggle(location,'e16Site','Показать состав')+
  '<div class="e16Status">'+editState16(x)+(flag?'<span class="e16Flag" title="'+esc(problem)+'">'+ico('info',13)+'</span>':'')+'</div>'+
  '<div class="e16Stack e16Volume"><b>'+volume+'</b><small>'+sub+'</small></div>'+
  prioritySelect+toggle('<span class="e16Stack"><b>'+esc(team)+'</b><small>'+esc(summary)+'</small></span>'+ico(open?'chevron-up':'chevron-down',14),'e16Team','Состав выезда')+
  '</div>'+(open?editCrew16(x,model):err&&!x.lock?'<div class="e16Brief">'+esc(x.errors[0])+'</div>':'')+'</article>'
}
function editPane16(o,r){
 if(!isEditable16(o,r))return '<div class="e16Empty">Назначения этой смены уже зафиксированы.</div>';
 const model=editModel16(o,r),summary=opSummary15(r);
 const all=Array.from(model.rows.values());
 const issues=uniq(r.alerts||[]).filter(v=>model.available.size||!v.startsWith('Нет доступных операторов'));
 const controls=[['','Все локации'],['plan','В плане'],['backup','Резерв'],['other','Вне плана'],['changed','Изменённые'],['exclude','Исключены'],['busy','Недоступные']];
 const filter=f.editGroup16||'',q=f.editQuery16||'';
 const metric=(title,n,cls='')=>'<span>'+title+' <b class="'+cls+'">'+n+'</b></span>';
 const metrics=metric('План',hr7(r.hours))+metric('Дефицит',hr7(r.unfilled),r.unfilled?'opAmber15':'opGreen15')+
  metric('Устройства',r.devices+' / '+r.cfg.devices)+metric('Операторы',summary.people+' / '+model.available.size)+
  metric('Резерв',summary.reserve+' / '+summary.needed,summary.reserve<summary.needed?'opAmber15':'')+
  metric('Стоимость',opMoney15(summary.cost.total));
 const matches=x=>editMatch16(x.state,!!x.changed,x.search,filter,fold(q));
 const rows=all.map(x=>editRow16(x,model).replace('<article ',matches(x)?'<article ':'<article hidden ')).join('');
 return '<section id="edit16Pane" class="e16"><div class="e16Title"><div><b>Локации и команда</b><p>Проверьте автоподбор. Чтобы изменить выезд, выберите приоритет или откройте строку и назначьте операторов. Маршруты пересчитаются сразу.</p></div>'+
  btn('edit16All','',ico('rotate-ccw',14)+'Сбросить все'+(model.changes.length?' · '+model.changes.length:''),'btn','Вернуть автоподбор для всех локаций',model.changes.length?'':'disabled')+'</div>'+
  '<div class="e16Metrics" aria-live="polite">'+metrics+'</div>'+
  editAvailability18(o,r,model)+
  (issues.length===1?'<div class="opAlert15">'+esc(issues[0])+'</div>':issues.length?'<details class="opAlert15"><summary>'+ico('info',14)+'<span class="clip">'+esc(issues[0])+'</span><small>Ещё '+(issues.length-1)+'</small>'+ico('chevron-down',14)+'</summary><div>'+issues.slice(1).map(t=>'<p>'+esc(t)+'</p>').join('')+'</div></details>':'')+
  '<div class="e16Tools"><label>'+ico('search',15)+'<input type="search" id="editSearch16" aria-label="Поиск по локациям, процессам и операторам" value="'+esc(q)+'" placeholder="Локация, процесс или оператор"></label>'+
  sel('editGroup16',controls,filter,undefined,'id="editGroup16" aria-label="Показать локации"')+'<small id="editCount16">'+all.filter(matches).length+' / '+all.length+'</small></div>'+
  '<div id="editError16" role="alert" hidden></div><div class="e16Cols e16Grid"><span>Локация и процесс</span><span>Статус</span><span>Объём</span><span>Приоритет</span><span>Операторы</span></div>'+
  rows+'<div class="e16Empty" id="editEmpty16" '+(all.some(matches)?'hidden':'')+'>'+(all.length?'Ничего не найдено. '+btn('edit16Clear','','Сбросить фильтры','txt link'):'На эту дату нет подходящих локаций с остатком по заказу.')+'</div></section>'
}
function editMatch16(state,edited,words,group,q){
 return (!group||(group==='changed'?edited:state===group))&&q.split(' ').every(term=>words.includes(term))
}
function editFilter16(){
 const q=fold(f.editQuery16),rows=$$('#edit16Pane .e16Item');
 let count=0;
 for(const row of rows){
  row.hidden=!editMatch16(row.dataset.group,row.dataset.edited==='1',row.dataset.keywords,f.editGroup16,q);
  if(!row.hidden)count++
 }
 $('#editCount16').textContent=count+' / '+rows.length;
 $('#editEmpty16').hidden=!!count
}
function editReveal16(id){
 const row=$$('#edit16Pane .e16Item').find(el=>el.dataset.site===id&&!el.hidden);
 if(row)row.scrollIntoView({block:'nearest'})
}
function editAction16(a,k,el){
 if(view!=='planning')return;
 const {o,r}=currentShift16();
 if(!o||!r||!isEditable16(o,r))return;
 if(a==='edit16Hours'){f.openRoster18=!(f.openRoster18??!r.available);render(false);return}
 if(a==='edit16HR'&&db.people.some(p=>p.id===k))return go('people',{personId:k});
 const clear=()=>{f.editGroup16='';f.editQuery16=''};
 if(a==='edit16Open'){
  clear();f.editSite16=k;f.opJob='';f.opPerson='';f.opTab='edit';render(true);editReveal16(k);return
 }
 if(a==='edit16Clear'){clear();render(false);return}
 if(a==='edit16Toggle'){
  f.editSite16=f.editSite16===k?'':k;render(false);editReveal16(k);return
 }
 const model=editModel16(o,r),x=model.rows.get(k);
 if(!x&&a!=='edit16All')return;
 function fail(msg){
  render(false);
  const err=$('#editError16');
  if(err){err.hidden=false;err.textContent=msg;err.scrollIntoView({block:'nearest'})}
 }
 const updated=model.changes.filter(v=>v.siteId!==k);
 if(a==='edit16All'){updated.length=0;clear()}
 else{
  let {priority,people}=x;
  if(a==='edit16Priority'&&Object.hasOwn(editPriorities16,el.value)&&!x.lock){
   priority=el.value;
   if(priority==='exclude')people=[]
  }else if(a==='edit16Crew'&&!x.lock&&priority!=='exclude'){
   const slot=Number(el.dataset.crew),pid=el.value;
   if(!Number.isInteger(slot)||slot<0||slot>=x.need||!model.available.has(pid)||model.available.size<x.need)
    return fail('Оператор недоступен. Проверьте состав смены.');
   const picked=x.team.slice(0,x.need);
   const other=picked.indexOf(pid);
   if(other>=0)picked[other]=picked[slot];
   picked[slot]=pid;
   const free=Array.from(model.available.values()).sort((a,b)=>a.at-b.at||a.p.name.localeCompare(b.p.name,'ru')).map(t=>t.p.id).filter(id=>!picked.includes(id));
   people=Array.from({length:x.need},(_,i)=>model.available.has(picked[i])?picked[i]:free.shift());
   if(people.some(id=>!id)||new Set(people).size!==x.need)return fail('Для выезда нужны разные операторы.');
  }else if(a==='edit16Pin'&&!x.lock&&priority!=='exclude'&&x.team.length===x.need&&x.team.every(pid=>model.available.has(pid)))people=x.team.slice();
  else if(a==='edit16Auto')people=[];
  else if(a==='edit16Reset'){priority='normal';people=[]}
  else return;
  if(priority!=='normal'||people.length)updated.push({siteId:k,priority,people})
 }
 if(!applyEdits16(updated))return fail('Не удалось сохранить выбор. Проверьте состав и состояние смены.');
 editReveal16(k)
}
document.addEventListener('change',e=>{
 const t=e.target;
 if(view!=='planning'||!t.closest?.('#edit16Pane'))return;
 if(t.id==='editGroup16'){f.editGroup16=t.value;editFilter16();return}
 const row=t.closest('.e16Item');
 if(row&&t.matches('select[data-priority],select[data-crew]'))act(t.hasAttribute('data-crew')?'edit16Crew':'edit16Priority',row.dataset.site,t)
});
document.addEventListener('input',e=>{
 if(view==='planning'&&e.target.id==='editSearch16'){f.editQuery16=e.target.value;editFilter16()}
});

