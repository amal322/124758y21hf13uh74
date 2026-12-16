/* One board, two origins. An agent's report stays on its chat job. Only the
   additional planning fields travel with that job. Manual tasks are separate. */
const taskBase25=[
 ['new','Новое','#999ba5'],['work','В работе','#86b8fb'],['review','На проверке','#e5b964'],['done','Готово','#6fcaae']
];
const taskP25={urgent:['Срочный','octagon-alert'],high:['Высокий','chevrons-up'],normal:['Обычный','minus'],low:['Низкий','arrow-down']};
const taskKinds25=['Операционная','Организационная','Проверка','Согласование','Аналитика'];
const taskToday25=()=>day();
const taskDate25=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&opPlus15(v,0)===v;
const taskEmpty25=()=>({rows:[],columns:[],next:1,me:''});
const taskStore25=(x=db)=>x.tasks25??=taskEmpty25();
const taskCols25=(x=db)=>[...taskBase25.slice(0,3),...(x.tasks25?.columns||[]).map(c=>[c.id,c.label,'#b6a2ea']),taskBase25[3]];
const taskPriority25=v=>typeof v==='string'&&Object.hasOwn(taskP25,v)?v:'normal';
const taskLate25=r=>!r.closed&&!!r.due&&r.due<taskToday25();
const taskStamp25=ms=>new Date(ms+18e6).toISOString().slice(0,10);
const taskFormat25=d=>d?new Date(d+'T12:00:00Z').toLocaleDateString('ru-RU',{timeZone:'Asia/Tashkent',day:'numeric',month:'short',...(d.slice(0,4)!==day().slice(0,4)?{year:'numeric'}:{})}):'Без срока';
function tasksRows25(x=db){
 const manual=(x.tasks25?.rows||[]).map(t=>({...t,closed:t.stage==='done',code:'EG-'+t.seq,native:false}));
 const native=(x.ai24?.tasks||[]).map(t=>{
  const b=t.board25||{},closed=!!t.closed,due=taskDate25(t.due)?t.due:'';
  const created=t.at>=0&&t.at<253402214400000?taskStamp25(t.at):'';
  const stage=closed?'done':b.stage&&b.stage!=='done'?b.stage:t.method==='pending'?'work':'review';
  return {id:t.id,kind:'ai',key:t.key,personId:'',code:'AI-'+t.id.slice(-6).toUpperCase(),native:true,
   title:t.title25||t.subject||'Проверка',report:t.report,method:t.method,at:t.at,thread:t.thread,stage,closed,
   start:b.start??(due&&due<created?due:created),due,priority:taskPriority25(t.priority),
   notes:b.notes||'',orderId:b.orderId||'',reviewer:b.reviewer||'',type:b.type||'Проверка'}
 });
 return [...manual,...native].sort((a,b)=>b.at-a.at)
}
function tasksValid25(x){
 if(!x||x.ai24!==undefined&&!Array.isArray(x.ai24?.tasks))return false;
 const store=x.tasks25===undefined?taskEmpty25():x.tasks25;
 const str=(s,len=256)=>typeof s==='string'&&s.length<=len;
 const ident=s=>typeof s==='string'&&/^[a-z0-9_-]{1,100}$/i.test(s);
 if(!store||!Array.isArray(store.rows)||!Array.isArray(store.columns)||!str(store.me)||!Number.isSafeInteger(store.next)||store.next<1)return false;
 const stages=new Set(taskBase25.map(c=>c[0])),names=new Set(taskBase25.map(c=>fold(c[1])));
 for(const c of store.columns){
  if(!c||!ident(c.id)||stages.has(c.id)||!str(c.label,36)||!fold(c.label)||names.has(fold(c.label)))return false;
  stages.add(c.id);names.add(fold(c.label))
 }
 const base=v=>v&&stages.has(v.stage)&&str(v.notes,3000)&&str(v.reviewer)&&str(v.orderId)&&taskKinds25.includes(v.type)&&(!v.start||taskDate25(v.start));
 const ids=new Set(),nums=new Set();
 for(const t of x.ai24?.tasks||[]){
  if(!t||!ident(t.id)||!keys24.includes(t.key)||ids.has(t.id)||t.board25!==undefined&&!base(t.board25)||
    t.title25!==undefined&&!str(t.title25,4000)||t.due!==undefined&&t.due!==''&&!taskDate25(t.due))return false;
  ids.add(t.id)
 }
 for(const r of store.rows){
  if(!r||!base(r)||!ident(r.id)||ids.has(r.id)||!Number.isSafeInteger(r.seq)||r.seq<1||r.seq>=store.next||nums.has(r.seq)||
    !str(r.title,500)||!r.title.trim()||!(r.due===''||taskDate25(r.due))||!(r.start===''||taskDate25(r.start))||r.due&&r.start>r.due||
    taskPriority25(r.priority)!==r.priority||!Number.isFinite(r.at)||!str(r.report,16000)||!str(r.method,30)||!str(r.thread)||
    !(r.kind==='ai'&&keys24.includes(r.key)&&r.personId===''||r.kind==='human'&&str(r.personId)&&!!r.personId&&r.key===''))return false;
  if(r.tags28!==undefined&&!str(r.tags28,180)||r.module28&&!keys24.includes(r.module28)||r.link28&&!taskLink28(r.link28))return false;
  if(!taskMarksValid31(r))return false;
  ids.add(r.id);nums.add(r.seq)
 }
 return true
}
function taskInsert25(x,values){
 const store=taskStore25(x),row={stage:'new',start:day(),due:'',notes:'',orderId:'',reviewer:'',type:taskKinds25[0],key:'',kind:'human',personId:'',
  thread:'',report:'',method:'',at:Date.now(),priority:'normal',...values,id:id(),seq:store.next++};
 taskRecord31(row,null);
 store.rows.unshift(row);
 return row.id
}
function taskFromChat25({title,personId,due,thread,priority}){
 if(typeof title!=='string'||!title.trim()||!db.people.some(p=>p.id===personId))return '';
 if(due&&!taskDate25(due))return '';
 const d=due||'';
 return taskInsert25(db,{title:title.trim().slice(0,500),personId,due:d,start:d&&d<day()?d:day(),thread:typeof thread==='string'?thread.slice(0,256):'',priority:taskPriority25(priority)})
}
function tasksSeed25(x){
 if(!x.training16||x.tasks25||!x.people.length)return x;
 const people=x.people,lead=org20(x).head||people[0].id;
 const now=Date.now(),today=day();
 const demo=[
  ['Согласовать резервные площадки на утро','staff20_1','work',1,'high',3],
  ['Проверить доступность локаций','ops','new',0,'normal',2],
  ['Уточнить время встречи с бригадой',people[0].id,'work',0,'normal',0],
  ['Сверить график операторов','hr','review',1,'high',2],
  ['Проверить сроки сдачи заказов','sales','new',2,'high',2],
  ['Согласовать доплаты за вечерние выезды','staff20_13','review',-1,'urgent',3],
  ['Проверить план и резерв на смену','plan','work',2,'normal',4],
  ['Уточнить требования к приёмке',lead,'new',3,'low',1],
  ['Сверить ведомость перед выплатой','finance','new',4,'normal',2],
  ['Добавить координаты в карточки площадок','staff20_12','done',-2,'normal',0]
 ];
 taskStore25(x).me=lead;
 demo.forEach(([title,who,stage,offset,priority,type],i)=>{
  const ai=keys24.includes(who),person=people.find(p=>p.id===who);
  taskInsert25(x,{title,stage,priority,type:taskKinds25[type],start:opPlus15(today,Math.min(offset,-(i%3+1))),due:opPlus15(today,offset),
   ...(ai?{kind:'ai',key:who}:{personId:person?.id||lead}),reviewer:who===lead?'':lead,orderId:[0,2,4,6,7].includes(i)?x.orders[0]?.id||'':'',at:now-(i+1)*60000})
 });
 return x
}
function taskUpdate25(k,patch,x=db){
 const manual=x.tasks25?.rows.find(t=>t.id===k);
 if(manual){
  const next={...manual,...patch,id:k,seq:manual.seq};
  const reassigned=manual.personId!==next.personId||manual.kind!==next.kind||manual.key!==next.key;
  if(reassigned&&!Object.hasOwn(patch,'stage'))next.stage='new';
  if(reassigned&&next.kind==='ai')next.module28=next.key;
  taskRecord31(next,manual);
  if(manual.bot31&&!taskBotMatches31(next,manual.bot31)){
   const binding=manual.bot31;
   delete manual.bot31;delete next.bot31;
   if(x===db)taskWithdraw31(binding)
  }
  if(next.kind!==manual.kind||next.key!==manual.key||next.title!==manual.title){next.report='';next.method=''}
  Object.assign(manual,next);return true
 }
 const job=x.ai24?.tasks.find(t=>t.id===k);
 if(!job)return false;
 const row={...tasksRows25(x).find(t=>t.id===k),...patch};
 const {notes,reviewer,orderId,type,stage,start}=row;
 job.board25={notes,reviewer,orderId,type,stage,start};
 job.closed=stage==='done';job.priority=row.priority;job.due=row.due;
 return true
}
const tkHuman25=(k,x=db)=>x.people.find(p=>p.id===k);
function taskOwner25(r){
 const human=tkHuman25(r.personId);
 return r.kind==='ai'?{value:'a:'+r.key,name:team24[r.key][0],team:team24[r.key][2],group:'ai',face:'<span class="tkBot25">'+aiBadge24(r.key,13)+'</span>'}:
  {value:'p:'+r.personId,name:human?.name||'Сотрудник недоступен',team:org20().departments.find(d=>d.id===deptId20(human||{}))?.name||'Без отдела',group:human?deptId20(human):'',
   face:human?avatar20(human,22):ico('user-round',18)}
}
function taskPersonOptions25(){
 return '<option value="">Выберите исполнителя</option><optgroup label="Люди">'+opts(db.people.map(p=>['p:'+p.id,p.name]))+'</optgroup><optgroup label="AI-агенты">'+
  opts(keys24.map(k=>['a:'+k,team24[k][0]+' · AI']))+'</optgroup>'
}
function taskFilter25(rows,config={},x=db){
 const {kind='',state='all',q='',assignee='',stage='',dept='',order='',type='',priority=''}=config,query=fold(q);
 const today=day(),me=x.tasks25?.me||'';
 return rows.filter(t=>{
  if(state==='active'&&t.closed||state==='overdue'&&(t.closed||!t.due||t.due>=today)||state==='mine'&&(t.closed||!me||t.personId!==me))return false;
  if(kind&&kind!==t.kind||assignee&&assignee!==(t.kind==='ai'?'a:'+t.key:'p:'+t.personId)||stage&&stage!==t.stage||order&&order!==t.orderId||type&&t.type!==type||priority&&t.priority!==priority)return false;
  const p=tkHuman25(t.personId,x);
  if(dept&&dept!==(t.kind==='ai'?'ai':p?deptId20(p,x)||'none':'none'))return false;
  if(!query)return true;
  return fold([t.code,t.title,t.notes,t.type,t.tags28,team24[t.module28]?.[0],p?.name,team24[t.key]?.[0],tkHuman25(t.reviewer,x)?.name,x.orders.find(o=>o.id===t.orderId)?.name].join(' ')).includes(query)
 })
}
const taskOpts25=()=>({view:'list',state:'all',kind:'',q:'',folds:[],offset:0,...f.tasks25});
function taskSet25(patch){
 f.tasks25={...taskOpts25(),...patch};tabSave()
}
function taskStatus25(col){
 return '<span class="tkStatus25 tkS25-'+col[0]+'" style="--tone:'+col[2]+'" title="'+esc(col[1])+'">'+(col[0]==='done'?ico('check-circle-2',15):'<i></i>')+'</span>'
}
const taskPri25=key=>'<span class="tkPri25 tkP25-'+key+'" title="'+taskP25[key][0]+' приоритет">'+(key==='high'?'<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 7l4-4 4 4M3 11l4-4 4 4"/></svg>':ico(taskP25[key][1],14))+'</span>';
function taskDue25(r){
 return '<time title="'+esc(dt(r.due)||'Без срока')+'" class="'+(taskLate25(r)?'tkRed25':'')+'">'+esc(r.due?taskFormat25(r.due):'—')+'</time>'
}
function taskPerson25(r){
 const o=taskOwner25(r);
 return '<span class="tkAssignee25" title="'+esc(o.name+(r.kind==='ai'?' · AI':''))+'">'+o.face+'<span translate="no">'+esc(o.name)+'</span>'+(r.kind==='ai'?'<small>AI</small>':'')+'</span>'
}
function taskItem25(t,col,board){
 const owner=taskOwner25(t),o=db.orders.find(o=>o.id===t.orderId),reviewer=tkHuman25(t.reviewer);
 const order=o?o.name:t.orderId?'Заказ недоступен':'';
 const text=esc(t.title)+(t.link28?' <span class="tkHasLink28">'+ico('paperclip',12)+'</span>':''),title=t.code+' · '+t.title;
 if(!board)return btn('task25Open',t.id,taskPri25(t.priority)+'<span class="tkId25">'+esc(t.code)+'</span>'+taskStatus25(col)+
  '<span class="tkTitle25">'+text+'</span>'+(order?'<span class="tkOrder25">'+esc(order)+'</span>':'')+taskPerson25(t)+taskDue25(t),'tkLine25'+(t.closed?' complete':''),title);
 return btn('task25Open',t.id,'<span class="tkCardTop25"><span class="clip">'+esc(owner.team)+'</span>'+taskPri25(t.priority)+'<span class="spacer"></span><small>'+esc(t.code)+'</small></span>'+
  '<span class="tkTitle25">'+text+'</span>'+(order?'<span class="tkOrder25">'+esc(order)+'</span>':'')+
  '<span class="tkCardBottom25">'+taskPerson25(t)+'<span class="spacer"></span>'+taskDue25(t)+'</span>'+
  (reviewer?'<span class="tkReview25">'+avatar20(reviewer,17)+'<span class="clip">На проверке у '+esc(reviewer.name)+'</span></span>':''),
  'tkCard25'+(t.closed?' complete':''),title,'draggable="true" data-tk-drag="'+esc(t.id)+'"')
}
function taskGroup25(col,rows,s){
 const card=s.view==='board',collapsed=!card&&s.folds.includes(col[0]),head=(!card?ico(collapsed?'chevron-right':'chevron-down',13):'')+taskStatus25(col)+'<b class="clip">'+esc(col[1])+'</b><small>'+rows.length+'</small>';
 return '<section class="tkGroup25" data-tk-stage="'+col[0]+'"><div class="tkGroupHead25">'+
  (card?'<span>'+head+'</span>':btn('task25Fold',col[0],head,'',col[1],'aria-expanded="'+!collapsed+'"'))+'<span class="spacer"></span>'+
  (!taskBase25.some(c=>c[0]===col[0])?ib('task25Column',col[0],'ellipsis','Изменить колонку'):'')+
  ib('task25New',col[0],'plus','Создать задачу · '+col[1],'',15)+'</div>'+
  (collapsed?'':'<div class="tkGroupBody25">'+rows.map(t=>taskItem25(t,col,card)).join('')+
   (card?btn('task25New',col[0],ico('plus',14)+'Добавить задачу','tkAdd25'):'')+'</div>')+'</section>'
}
function taskTimeline25(rows,s){
 const start=opPlus15(day(),s.offset-3),days=Array.from({length:14},(_,i)=>opPlus15(start,i)),end=days.at(-1);
 const diff=d=>Math.round((Date.parse(d)-Date.parse(start))/86400000);
 const relevant=rows.filter(r=>r.due&&r.due>=start&&(r.start||r.due)<=end).sort((a,b)=>a.due.localeCompare(b.due));
 const cols=taskCols25(),noDue=rows.filter(r=>!r.due);
 return '<div class="tkTimeNav25">'+ib('task25Range','-7','chevron-left','На неделю назад','',14)+
  btn('task25Range','0','Сегодня','tkSoft25')+ib('task25Range','7','chevron-right','На неделю вперёд','',14)+'<span>'+taskFormat25(start)+' — '+taskFormat25(end)+'</span></div>'+
  '<div class="tkTime25"><div class="tkTimeHead25"><span>Задачи · '+relevant.length+'</span>'+days.map(d=>'<div class="'+(d===day()?'today':'')+'">'+new Date(d+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'short',timeZone:'Asia/Tashkent'})+' '+d.slice(-2)+'</div>').join('')+'</div>'+
  relevant.map(t=>{
   const col=cols.find(c=>c[0]===t.stage),a=diff(t.start||t.due),b=diff(t.due);
   return btn('task25Open',t.id,'<span>'+taskOwner25(t).face+'<span class="clip">'+esc(t.title)+'</span></span>'+
    '<span class="tkTimeTrack25"><span style="--tone:'+col[2]+';grid-column:'+Math.max(1,a+1)+'/'+Math.min(15,b+2)+'">'+
     (a<0?'‹ ':'')+(b>13?'›':esc(t.due.slice(-2)))+'</span></span>',
    'tkTimeRow25'+(taskLate25(t)?' late':''),t.title+' · '+dt(t.start||t.due)+' — '+dt(t.due))
  }).join('')+'</div>'+
  (!relevant.length?'<div class="tkQuiet25">В эти даты нет задач со сроком.</div>':'')+
  (noDue.length?'<div class="tkQuiet25">Без срока · '+noDue.length+'</div>'+noDue.map(t=>taskItem25(t,cols.find(c=>c[0]===t.stage),false)).join(''):'')
}
function taskSegment25(action,options,selected){
 return options.map(([k,label,extra])=>btn(action,k,label+(extra===undefined?'':'<small>'+extra+'</small>'),selected===k?'on':'','', 'aria-pressed="'+(selected===k)+'"')).join('')
}
function taskPanel25(rows,s){
 const cols=taskCols25(),me=tkHuman25(db.tasks25?.me),result=taskFilter25(rows,s),more=['stage','type','dept','priority','order'].filter(k=>s[k]).length;
 const scope=[['all','Все'],['active','Активные'],['mine','Мои открытые'],['overdue','Просрочено']].map(([k,label])=>[k,label,taskFilter25(rows,{...s,state:k}).length]);
 const types=[['','Все'],['human',ico('users-round',14)+'Люди'],['ai',ico('sparkles',14)+'AI-агенты']].map(([k,label])=>[k,label,taskFilter25(rows,{...s,kind:k}).length]);
 const select=(key,options,label)=>sel('tk_'+key,options,s[key]||'',label,'data-tk-filter="'+key+'" aria-label="'+label+'"');
 const who=[...db.people.map(p=>['p:'+p.id,p.name]),...keys24.map(k=>['a:'+k,team24[k][0]+' · AI'])];
 const bar='<div class="tkTop25"><h1>Задачи</h1><span class="spacer"></span><div class="tkViews25">'+
  taskSegment25('task25View',[['list',ico('list',14)+'Список'],['board',ico('columns-3',14)+'Канбан'],['time',ico('calendar-range',14)+'Таймлайн']],s.view)+
  '</div>'+btn('task25New','',ico('plus',15)+'Новая задача','tkNew25')+'</div>'+
  '<div class="tkTools25"><div class="tkRow25"><div class="tkStrip25">'+taskSegment25('task25State',scope,s.state)+'</div><span class="spacer"></span>'+
  '<label class="tkSearch25">'+ico('search',14)+'<input type="search" autocomplete="off" maxlength="160" aria-label="Поиск задач" placeholder="Поиск задач" value="'+esc(s.q)+'" id="tkQuery25"></label>'+
  btn('task25Filters','',ico('list-filter',15)+(more?'<span>'+more+'</span>':''),'tkCircle25'+(s.filters||more?' on':''),'Фильтры','aria-expanded="'+!!s.filters+'"')+
  ib('task25Me','','circle-user-round',me?'Я · '+me.name:'Указать, кто я','tkCircle25',16)+'</div>'+
  '<div class="tkRow25"><div class="tkStrip25 plain">'+taskSegment25('task25Kind',types,s.kind)+'</div>'+
   select('assignee',who,'Все участники')+(s.state==='mine'&&me?btn('task25Me','',avatar20(me,18)+esc(me.name),'tkSoft25'):'')+
   '<span class="spacer"></span>'+(s.view==='board'?btn('task25Column','',ico('plus',14)+'Колонка','tkSoft25'):'')+
   (more||s.assignee||s.q||s.state!=='all'||s.kind?btn('task25Clear','',ico('x',13)+'Сбросить','tkSoft25'):'')+'</div>'+
  (s.filters?'<div class="tkRow25 tkFilters25">'+select('stage',cols.map(([k,n])=>[k,n]),'Все колонки')+select('type',taskKinds25,'Все типы')+
   select('priority',Object.entries(taskP25).map(([k,[n]])=>[k,n]),'Все приоритеты')+
   select('dept',[...org20().departments.map(d=>[d.id,d.name]),['none','Без отдела'],['ai','AI-агенты']],'Все отделы')+
   select('order',db.orders.map(o=>[o.id,o.name]),'Все заказы')+'</div>':'')+'</div>';
 let body;
 if(s.view==='time'&&result.length)body=taskTimeline25(result,s);
 else if(s.view!=='board'&&!result.length)body='<div class="tkEmpty25">'+ico(rows.length?'search-x':'list-checks',32)+'<strong>'+(rows.length?'Подходящих задач нет':'Первая задача')+'</strong>'+
  (rows.length?btn('task25Clear','','Сбросить фильтры','tkSoft25'):btn('task25New','',ico('plus',15)+'Создать задачу','tkSoft25'))+'</div>';
 else body=cols.map(c=>{
  const group=result.filter(t=>t.stage===c[0]);
  return s.view==='board'||group.length?taskGroup25(c,group,s):''
 }).join('');
 return bar+'<div class="tkBody25 '+(s.view==='board'?'tkBoard25':s.view==='time'?'tkCalendar25':'tkList25')+'">'+body+'</div>'
}
function tasksView25(){return '<div id="tasks25">'+taskPanel25(tasksRows25(),taskOpts25())+'</div>'}
function tasksPaint25(search=false){
 const root=$('#tasks25');if(!root)return;
 const old=$('.tkBody25',root),x=old?.scrollLeft||0,y=old?.scrollTop||0;
 const q=$('#tkQuery25'),pos=q?.selectionStart,end=q?.selectionEnd;
 const left=$$('.tkGroupBody25',root).map(c=>c.scrollTop);
 root.innerHTML=taskPanel25(tasksRows25(),taskOpts25());
 const box=$('.tkBody25',root);
 box.scrollTop=y;box.scrollLeft=x;
 if(box.classList.contains('tkBoard25'))$$('.tkGroupBody25',box).forEach((c,i)=>{c.scrollTop=left[i]||0});
 if(search&&q){
  const el=$('#tkQuery25');el.focus({preventScroll:true});
  if(Number.isInteger(pos))el.setSelectionRange(pos,end)
 }
}
const tkBlocked25=()=>!!(tgStale15||store23.conflict||readError);
function taskSave25(message){
 persist(true);
 if($('#tasks25')){tasksPaint25();aiRefreshNav24()}
 else if($('#taskKpi31'))render();
 else if(isStart25()){updateHub28();aiRefreshNav24()}
 else if($('#aiHome24')||$('#aiText24'))aiPaint24(false,false);
 toast(storable?message:'Изменения остались в этой вкладке. Проверьте сохранение.')
}
function taskPopup25(title,content,saveText,save,compose=false){
 if($('#tkDialog25')||$('#confirm12'))return;
 const popup=document.createElement('dialog');
 popup.id='tkDialog25';popup.setAttribute('aria-labelledby','tkCaption25');
 if(compose)popup.className='tkCompose28';
 popup.innerHTML=compose?'<form>'+content+'</form>':'<form><div class="tkDialogHead25"><b id="tkCaption25">'+esc(title)+'</b><span class="spacer"></span><button type="button" data-close aria-label="Закрыть">'+ico('x',16)+'</button></div><div class="tkFormBody25">'+content+'</div>'+
  '<div role="alert" hidden></div><div class="tkFooter25"><div class="spacer"></div><button type="button" data-close>Отмена</button><button type="submit">'+esc(saveText)+'</button></div></form>';
 document.body.append(popup);
 const form=$('form',popup),err=$('[role="alert"]',popup);
 let dirty=false;
 function done(){popup.close();popup.remove()}
 function cancel(){
  if(dirty)warningDialog12('Закрыть без сохранения изменений?','Не сохранять',done,'discard');
  else done()
 }
 const fail=(message,name)=>{
  if(name){
   const control=form.elements.namedItem(name),tray=control?.closest('.tkTray28');
   if(tray?.hidden)$('[data-tray28="'+tray.id+'"]',form)?.click();
   control?.focus()
  }
  err.textContent=message;err.hidden=false;err.scrollIntoView({block:'nearest'})
 };
 for(const type of ['input','change'])popup.addEventListener(type,e=>{e.stopPropagation();err.hidden=true;dirty=true});
 popup.addEventListener('cancel',e=>{e.preventDefault();cancel()});
 popup.addEventListener('keydown',e=>e.stopPropagation());
 popup.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('[data-close]')||e.target===popup)cancel()});
 popup.addEventListener('submit',e=>{
  e.preventDefault();e.stopPropagation();
  if(tkBlocked25())return fail('Данные изменились в другом окне. Обновите страницу перед сохранением.');
  const d=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
  save(d,done,fail,form,e.submitter?.dataset.next28)
 });
 popup.showModal();
 const first=$('[autofocus]',popup)||$('input,select:not([disabled]),textarea:not([readonly])',popup);if(first){first.focus();if(first.type==='text')first.select()}
 return {popup,form,done,fail,dirty:()=>dirty}
}
function taskEditColumn25(k){
 const old=db.tasks25?.columns.find(c=>c.id===k);
 const dlg=taskPopup25(old?'Колонка':'Новая колонка',field('Название',inp('label',old?.label||'','Например, согласование','required maxlength="36"')),
  old?'Сохранить':'Добавить',(v,done,fail)=>{
   const name=fold(v.label);if(!name||taskCols25().some(c=>c[0]!==k&&fold(c[1])===name))return fail('Укажите уникальное название.');
   if(old)old.label=v.label;
   else taskStore25().columns.push({id:'c'+id(),label:v.label});
   done();taskSave25(old?'Название изменено':'Колонка добавлена')
  });
 if(old&&dlg){
  const footer=$('.tkFooter25',dlg.popup),button=document.createElement('button');button.type='button';button.className='tkRemove25';button.textContent='Удалить';
  button.onclick=()=>{
   if(tkBlocked25())return dlg.fail('Обновите страницу перед изменением.');
   if(tasksRows25().some(r=>r.stage===k))return dlg.fail('Сначала перенесите задачи в другие колонки.');
   warningDialog12('Удалить пустую колонку?','Удалить',()=>{
    db.tasks25.columns=db.tasks25.columns.filter(c=>c.id!==k);
    if(taskOpts25().stage===k)taskSet25({stage:''});
    for(const j of db.ai24?.tasks||[])if(j.board25?.stage===k)j.board25.stage=j.closed?'done':'review';
    dlg.done();taskSave25('Колонка удалена')
   },'delete')
  };footer.prepend(button)
 }
}
function taskMe25(mine=false){
 const stored=db.tasks25?.me;
 if(!db.people.length)return toast('Добавьте сотрудника в HR, чтобы выбрать свой профиль.');
 taskPopup25('Мой профиль',field('Кто вы в команде?',sel('me',db.people.map(p=>[p.id,p.name]),stored,'Выберите сотрудника','required'))+
  '<small>Для фильтра «Мои открытые». Привязка действует в этой базе.</small>','Выбрать',(v,done)=>{
   taskStore25().me=v.me;
   if(mine)taskSet25({state:'mine',kind:'',assignee:''});
   done();taskSave25('Профиль выбран')
  })
}
// Interrupted reports may be retried after reload. Never run an in-flight chat job twice.
const taskBusy25=t=>aiState24.busy.has(t.id)||t.method==='pending'&&aiState24.busy.size>0;
async function taskRun25(k,model=false){
 const source=db,task=tasksRows25().find(r=>r.id===k);
 if(!task||task.kind!=='ai'||tkBlocked25()||taskBusy25(task))return false;
 const prior=task.native?source.ai24.tasks.find(t=>t.id===k):null;
 const work={key:task.key,subject:prior?.subject||task.title,fields:prior?.fields};
 aiState24.busy.add(k);
 try{
  await aiWork24(work,{[task.key]:aiRead24(task.key,false)},!!model&&aiRemote24());
  if(source!==db||tkBlocked25())return false;
  if(!taskLatest31(task))return false;
  const target=(task.native?db.ai24.tasks:db.tasks25.rows).find(t=>t.id===k);
  Object.assign(target,{report:work.report.slice(0,16000),method:work.method,at:work.at});
  taskUpdate25(k,{stage:'review',start:task.start});
  taskSave25('Отчёт добавлен в задачу');
  return true
 }finally{aiState24.busy.delete(k)}
}
// Creation shares validation and storage with the detailed task editor.
// Keep attachments as references, never copy a private file into every workspace snapshot.
function taskLink28(value){
 if(typeof value!=='string'||value.length>1600||!/^https:\/\/[^/\s]/i.test(value))return false;
 try{const u=new URL(value);return !!(u.hostname&&!u.username&&!u.password)}catch{return false}
}
function taskMeta28(t={}){
 const modules=keys24.map(k=>[k,team24[k][0]]);
 return {
  module:sel('module28',modules,t.module28||t.key,'Без модуля'),
  tags:inp('tags28',t.tags28||'','Через запятую','maxlength="180" autocomplete="off"'),
  link:inp('link28',t.link28||'','https://…','maxlength="1600" inputmode="url" autocomplete="off"')+
   (taskLink28(t.link28)?'<a class="tkLink28" href="'+esc(t.link28)+'" target="_blank" rel="noopener noreferrer">'+ico('external-link',14)+'Открыть вложение</a>':'')
 }
}
function taskComposer28(s,stage,who,cols,users,orders){
 const meta=taskMeta28();
 const chip=(label,control)=>'<label class="tkChip28" title="'+esc(label)+'"><span class="tkFace28" aria-hidden="true"></span>'+control.replace('<select ','<select aria-label="'+esc(label)+'" ')+'</label>';
 const trigger=(id,title,icon,cap='',cls='')=>'<button type="button" data-tray28="'+id+'" aria-controls="'+id+'" aria-expanded="false" class="'+cls+'"'+tip(title)+'>'+ico(icon,15)+cap+'</button>';
 const tray=(id,body)=>'<div id="'+id+'" class="tkTray28" hidden>'+body+'</div>';
 return '<div class="tkToolbar28">'+
  '<span id="tkCaption25">'+ico('square-pen',16)+'Задача</span>'+
  (orders.length?chip('Заказ',sel('orderId',orders,s.order,'Без заказа')):inp('orderId','','','type="hidden"'))+
  trigger('tkDetails28','Срок','calendar-days','<span id="tkDeadline28">Срок</span>')+
  '<span class="spacer"></span><button type="button" data-expand28 aria-pressed="false"'+tip('Развернуть')+'>'+ico('maximize-2',15)+'</button>'+
  '<button type="button" data-close'+tip('Закрыть')+'>'+ico('x',18)+'</button></div>'+
  '<div class="tkEditor28">'+
  inp('title','','Название задачи','required autofocus maxlength="500" aria-label="Название задачи" autocomplete="off"')+
  '<textarea name="notes" rows="4" maxlength="3000" aria-label="Описание" placeholder="Добавьте описание…"></textarea>'+
  '<div class="tkExtras28">'+
  tray('tkDetails28',field('Срок',inp('due','','','type="date"'))+field('Начало по плану',inp('start',day(),'','type="date"'))+
   field('На проверке у',sel('reviewer',users,'','Не назначен'))+field('Тип',sel('type',taskKinds25,s.type||taskKinds25[0])))+
  tray('tkTags28',field('Метки',meta.tags))+tray('tkLink28',field('Ссылка на файл',meta.link))+
  '<small class="tkHint25" hidden>После сохранения откройте задачу, чтобы запустить проверку по данным модуля.</small>'+
  '<div role="alert" hidden></div></div>'+
  '<div class="tkBar28"><div class="tkProps28">'+
  chip('Модуль',meta.module)+chip('Статус',sel('stage',cols,stage))+
  chip('Приоритет',sel('priority',Object.entries(taskP25).map(([id,[label]])=>[id,label]),s.priority||'normal'))+
  chip('Исполнитель',who)+trigger('tkTags28','Метки','tag','<span id="tkLabels28">Метки</span>','tkChip28')+
  trigger('tkDetails28','Параметры задачи','ellipsis','','tkChip28')+'</div>'+
  '<div class="tkActions28">'+trigger('tkLink28','Прикрепить ссылку','paperclip')+
  '<div class="tkSubmit28"><button type="submit" aria-keyshortcuts="Control+Enter Meta+Enter" title="Ctrl + Enter">Создать задачу</button>'+
  trigger('tkOptions28','Варианты создания','chevron-down')+
  '<div id="tkOptions28" hidden><button type="submit" data-next28="open">'+ico('arrow-up-right',15)+'Создать и открыть</button>'+
  '<button type="submit" data-next28="next">'+ico('plus',15)+'Создать ещё одну</button></div></div></div></div></div>'
}
function taskComposerWire28({popup,form}){
 const el=name=>form.elements.namedItem(name);
 const owner=el('assignee'),module=el('module28');
 let previous=module.value;
 function refresh(){
  const ai=owner.value.startsWith('a:');
  module.value=ai?owner.value.slice(2):previous;
  module.disabled=ai;
  module.parentElement.title=ai?'Модуль выбран по исполнителю':'Модуль';
  for(const control of $$('.tkChip28 select',form)){
   const value=control.value,name=control.name;
   let caption=control.selectedOptions[0]?.textContent||'',icon='',literal=false;
   if(name==='module28'){icon=ico(team24[value]?.[1]||'box',15);if(!value)caption='Модуль'}
   if(name==='orderId'){icon=ico('package',15);if(!value)caption='Заказ';literal=!!value}
   if(name==='stage')icon=taskStatus25(taskCols25().find(c=>c[0]===value)||taskBase25[0]);
   if(name==='priority'){icon=taskPri25(taskPriority25(value));if(value==='normal')caption='Приоритет'}
   if(name==='assignee'){
    if(value){
     const r=taskOwner25(ai?{kind:'ai',key:value.slice(2)}:{kind:'human',personId:value.slice(2)});
     icon=r.face;caption=r.name;literal=!ai
    }else{icon=ico('user-round',15);caption='Исполнитель'}
   }
   $('.tkFace28',control.parentElement).innerHTML=icon+'<span class="tkText28"'+(literal?' translate="no"':'')+'>'+esc(caption)+'</span>'
  }
  const tags=el('tags28').value.split(',').map(t=>t.trim()).filter(Boolean);
  $('#tkLabels28',form).textContent=tags.length?tags[0]+(tags.length>1?' +'+(tags.length-1):''):'Метки';
  $('#tkDeadline28',form).textContent=el('due').value?dt(el('due').value):'Срок';
  $('[data-tray28="tkLink28"]',form).classList.toggle('tkAttached28',!!el('link28').value.trim())
 }
 form.addEventListener('input',e=>{if(e.target.matches('[name=tags28],[name=link28],[name=due]'))refresh()});
 form.addEventListener('change',e=>{if(e.target===module)previous=module.value;refresh()});
 for(const group of $$('optgroup',owner))group.label=window.EgoxUI?.label(group.label)||group.label;
 const expand=$('[data-expand28]',form);
 expand.onclick=()=>{
  const full=popup.classList.toggle('tkTall28');
  expand.setAttribute('aria-pressed',String(full));expand.title=full?'Свернуть':'Развернуть';expand.setAttribute('aria-label',expand.title);
  expand.innerHTML=full?'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14h7v7M14 3v7h7M10 14l-7 7M14 10l7-7"/></svg>':ico('maximize-2',15)
 };
 const buttons=$$('[data-tray28]',form),options=$('#tkOptions28',form);
 let active;
 function panel(id,open){
  const box=$('#'+id,form);box.hidden=!open;
  for(const b of buttons)if(b.dataset.tray28===id)b.setAttribute('aria-expanded',String(open));
  if(open){const target=$('input,button',box);target?.focus();box.scrollIntoView({block:'nearest'})}
 }
 for(const b of buttons)b.onclick=()=>{
  const id=b.dataset.tray28,show=$('#'+id,form).hidden;
  if(id!=='tkOptions28'){
   for(const p of $$('.tkTray28',form))panel(p.id,false);
   active=show?b:null
  }
  panel(id,show)
 };
 // Show a collapsed date field before native validation tries to focus it.
 form.addEventListener('invalid',e=>{
  const tray=e.target.closest('.tkTray28');
  if(tray?.hidden)buttons.find(b=>b.dataset.tray28===tray.id)?.click()
 },true);
 form.addEventListener('click',e=>{if(!e.target.closest('[data-tray28="tkOptions28"]'))panel('tkOptions28',false)});
 form.addEventListener('focusin',e=>{if(!e.target.closest('.tkSubmit28'))panel('tkOptions28',false)});
 form.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();form.requestSubmit();return}
  if(e.key==='Escape'&&(!options.hidden||active)){
   e.preventDefault();
   if(!options.hidden){panel('tkOptions28',false);$('[data-tray28="tkOptions28"]',form).focus()}
   else{panel(active.dataset.tray28,false);active.focus();active=null}
  }
 });
 refresh()
}
function taskOpen25(k='',stage='new'){
 const old=k?tasksRows25().find(t=>t.id===k):null;
 if(k&&!old)return toast('Задача недоступна.');
 const s=taskOpts25(),owner=old?taskOwner25(old).value:s.assignee||(s.state==='mine'&&db.tasks25?.me?'p:'+db.tasks25.me:'');
 const who='<select name="assignee" required '+(old?.native?'disabled':'')+'>'+taskPersonOptions25()+'</select>';
 const cols=taskCols25().map(([id,label])=>[id,label]),users=db.people.map(p=>[p.id,p.name]),orders=db.orders.map(o=>[o.id,o.name]);
 const title=old?.native?'<textarea name="title" rows="2" readonly>'+esc(old.title)+'</textarea>':inp('title',old?.title||'','Сформулируйте задачу','required maxlength="500"');
 const meta=old&&!old.native?taskMeta28(old):null;
 const body=!old?taskComposer28(s,stage,who,cols,users,orders):field('Название',title)+taskHistory31(old)+taskBotPanel31(old)+
  field('Описание','<textarea name="notes" rows="3" maxlength="3000" placeholder="Детали и ожидаемый результат">'+esc(old?.notes||'')+'</textarea>')+
  '<div class="tkFields25">'+field('Исполнитель',who)+field('На проверке у',sel('reviewer',users,old?.reviewer,'Не назначен'))+
   field('Статус',sel('stage',cols,old?.stage||stage))+field('Приоритет',sel('priority',Object.entries(taskP25).map(([id,[label]])=>[id,label]),old?.priority||s.priority||'normal'))+
   field('Начало по плану',inp('start',old?.start??day(),'','type="date"'))+field('Срок',inp('due',old?.due||'','','type="date"'))+
   field('Тип',sel('type',taskKinds25,old?.type||s.type||taskKinds25[0]))+field('Заказ',sel('orderId',orders,old?.orderId??s.order,'Без заказа'))+
   (old.native?'':field('Модуль',meta.module)+field('Метки',meta.tags))+'</div>'+
   (old.native?'':field('Ссылка на файл',meta.link))+
   '<small class="tkReassign31" hidden>При смене исполнителя задача возвращается в «Новое». При необходимости выберите другой статус перед сохранением.</small>'+
   '<small class="tkHint25" hidden>После сохранения откройте задачу, чтобы запустить проверку по данным модуля.</small>'+
   (old?.kind==='ai'?'<div class="tkReport25">'+
     (old.report?'<strong>Отчёт · '+(old.method==='model'?'OpenAI':old.method==='fallback'?'Локально, модель недоступна':'Локально')+'</strong><p>'+esc(old.report)+'</p>':'')+
     (taskBusy25(old)?'Выполняется проверка…':
     '<small>Агент проверит показатели своего модуля и вернёт отчёт на проверку. Описание задачи остаётся в базе.</small>'+
     '<div class="tkRow25"><button type="button" data-run="local">Запустить проверку</button>'+
     (aiRemote24()?'<button type="button" data-run="model">Через OpenAI</button></div><small>При выборе OpenAI запрос агенту и показатели модуля отправятся в платный API.':'</div><small>Локальная проверка работает без подключения к модели.')+'</small>')+'</div>':'');
 const popup=taskPopup25(old?old.code:'Новая задача',body,old?'Сохранить':'Создать задачу',(d,done,fail,form,next)=>{
  const assignee=old?.native?owner:d.assignee;
  if(!d.title)return fail('Добавьте название задачи.');
  if(d.link28&&!taskLink28(d.link28))return fail('Укажите HTTPS-ссылку на файл без логина и пароля.','link28');
  if(!assignee)return fail('Выберите исполнителя.');
  if(d.start&&!taskDate25(d.start)||d.due&&!taskDate25(d.due)||d.due&&d.start>d.due)return fail('Проверьте даты. Срок должен быть не раньше начала.','due');
  const ai=assignee.startsWith('a:'),ref=assignee.slice(2);
  if(!(ai?keys24.includes(ref):tkHuman25(ref)))return fail('Исполнитель недоступен.');
  const patch={title:d.title,kind:ai?'ai':'human',personId:ai?'':ref,key:ai?ref:'',reviewer:d.reviewer,notes:d.notes,stage:d.stage,
   priority:d.priority,due:d.due,start:d.start,orderId:d.orderId,type:d.type};
  if(!old?.native)Object.assign(patch,{tags28:d.tags28||'',link28:d.link28||'',module28:ai?ref:d.module28||''});
  let created;
  if(old){
   if(!taskLatest31(old))return fail('Задача изменилась. Откройте её заново.');
   if(!taskUpdate25(k,patch))return fail('Задача больше недоступна.')
  }else{
   created=taskInsert25(db,patch);
   const onBoard=taskFilter25([{...patch,closed:patch.stage==='done'}],s).length;
   taskSet25(onBoard?{folds:s.folds.filter(v=>v!==patch.stage)}:{state:'all',q:'',kind:'',assignee:'',dept:'',stage:'',priority:'',order:'',type:'',folds:[]});
   if(s.view==='time'&&patch.due)taskSet25({offset:Math.round((Date.parse(patch.due)-Date.parse(day()))/86400000)})
  }
  done();taskSave25(old?'Задача сохранена':'Задача создана');
  if(created&&next==='next')taskOpen25('',patch.stage);
  if(created&&next==='open')taskOpen25(created)
 },!old);
 if(!popup)return;
 const {form,fail}=popup,selOwner=form.elements.assignee;
 selOwner.value=owner;
 function hints(){
  const changed=selOwner.value!==owner;
  const reassigned=!!old&&changed;
  if(old)$('.tkReassign31',form).hidden=!reassigned;
  if(reassigned)form.elements.stage.value='new';
  if(old&&!changed)form.elements.stage.value=old.stage;
  $('.tkHint25',form).hidden=!selOwner.value.startsWith('a:')||!!old&&!changed;
  const report=$('.tkReport25',form);if(report)report.hidden=changed
 }
 hints();selOwner.addEventListener('change',hints);
 if(!old)return taskComposerWire28(popup);
 if(!old.native){
  const module=form.elements.namedItem('module28');
  let previous=old.kind==='ai'?'':module.value;
  function sync(){
   module.disabled=selOwner.value.startsWith('a:');
   module.value=module.disabled?selOwner.value.slice(2):previous
  }
  module.onchange=()=>{previous=module.value};selOwner.addEventListener('change',sync);sync()
 }
 popup.popup.dataset.taskId31=k;
 taskBotControls31(old,popup);
 for(const button of $$('[data-stage31]',form))button.onclick=()=>{
  if(popup.dirty())return fail('Сначала сохраните изменения в карточке.');
  if(tkBlocked25())return fail('Обновите страницу перед изменением.');
  if(!taskLatest31(old))
   return fail('Задача изменилась. Откройте её заново.');
  taskUpdate25(k,{stage:button.dataset.stage31});
  popup.done();taskSave25('Статус и время сохранены')
 };
 if(!old.native){
  const button=document.createElement('button');
  button.type='button';button.className='tkRemove25';button.textContent='Удалить';
  button.onclick=()=>warningDialog12('Удалить задачу «'+old.title+'»?','Удалить',()=>{
   if(tkBlocked25())return fail('Обновите страницу перед изменением.');
   if(!taskLatest31(old))return fail('Статус изменился. Откройте карточку заново.');
   taskWithdraw31(old.bot31);
   db.tasks25.rows=db.tasks25.rows.filter(r=>r.id!==k);
   popup.done();taskSave25('Задача удалена')
  },'delete');
  $('.tkFooter25',form).prepend(button)
 }
 for(const button of $$('[data-run]',form))button.onclick=async()=>{
  if(popup.dirty())return fail('Сохраните изменения перед проверкой.');
  if(!taskLatest31(old))return fail('Задача изменилась. Откройте её заново.');
  for(const node of $$('input,select,button:not([data-close]),textarea',form))node.disabled=true;
  button.textContent='Проверяем…';
  try{
   const ok=await taskRun25(k,button.dataset.run==='model');
   if(!popup.popup.isConnected)return;
   popup.done();
   if(ok)taskOpen25(k);else toast('Задача изменилась. Откройте её заново.')
  }catch{
   popup.done();toast('Не удалось выполнить проверку. Откройте задачу и попробуйте снова.')
  }
 }
}
function tasksAct25(a,k,el){
 const s=taskOpts25();
 switch(a){
  case 'task25Manager31':return go('home',{aiPage24:'tasks',tasks25:{kind:'human',assignee:tkHuman25(f.kpi31?.person)?'p:'+f.kpi31.person:''}});
  case 'task25Csv31':return taskKpiDownload31();
  case 'task25Open':return taskOpen25(k);
  case 'task25New':return taskOpen25('',k||s.stage||'new');
  case 'task25Column':return taskEditColumn25(k);
  case 'task25Me':return taskMe25();
  case 'task25Fold':taskSet25({folds:s.folds.includes(k)?s.folds.filter(v=>v!==k):[...s.folds,k]});break;
  case 'task25State':
   if(k==='mine'&&!tkHuman25(db.tasks25?.me))return taskMe25(true);
   taskSet25(k==='mine'?{state:k,kind:'',assignee:''}:{state:k});break;
  case 'task25Kind':taskSet25({kind:k,assignee:''});break;
  case 'task25Clear':f.tasks25={view:s.view};tabSave();break;
  case 'task25View':taskSet25({view:k});break;
  case 'task25Filters':taskSet25({filters:!s.filters});break;
  case 'task25Range':taskSet25({offset:k==='0'?0:s.offset+Number(k)});break;
  default:return false
 }
 tasksPaint25();return true
}
document.addEventListener('input',e=>{
 if(e.target.id!=='tkQuery25'||e.isComposing)return;
 taskSet25({q:e.target.value});tasksPaint25(true)
});
document.addEventListener('change',e=>{
 const key=e.target.dataset.tkFilter;
 if(!['assignee','stage','type','dept','priority','order'].includes(key))return;
 taskSet25({[key]:e.target.value,...(key==='assignee'?{kind:''}:{})});tasksPaint25()
});
let tkDrag25='';
function taskDragClear25(){
 tkDrag25='';for(const c of $$('.tkOver25'))c.classList.remove('tkOver25')
}
document.addEventListener('dragstart',e=>{
 const card=e.target.closest('[data-tk-drag]');if(!card||tkBlocked25())return;
 tkDrag25=card.dataset.tkDrag;
 e.dataTransfer.setData('text/plain',tkDrag25);e.dataTransfer.effectAllowed='move'
});
document.addEventListener('dragover',e=>{
 const group=tkDrag25&&e.target.closest('.tkBoard25 [data-tk-stage]');if(!group)return;
 e.preventDefault();
 if(!group.classList.contains('tkOver25')){
  for(const c of $$('.tkOver25'))c.classList.remove('tkOver25');
  group.classList.add('tkOver25')
 }
});
document.addEventListener('dragend',taskDragClear25);
document.addEventListener('drop',e=>{
 const group=tkDrag25&&e.target.closest('.tkBoard25 [data-tk-stage]');if(!group)return;
 e.preventDefault();const k=tkDrag25,stage=group.dataset.tkStage;taskDragClear25();
 if(tkBlocked25())return toast('Обновите страницу перед изменением.');
 if(tasksRows25().some(r=>r.id===k&&r.stage!==stage)&&taskCols25().some(c=>c[0]===stage)&&taskUpdate25(k,{stage}))taskSave25('Статус изменён')
});
