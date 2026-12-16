/* The dock lives beside the module pane. Conversational updates never redraw
   a form, the map or the active route underneath it. */
function aiBadge24(k,size=15){
 const [,icon,,,,color]=team24[k];
 return '<span class="a24sigil" style="--agent:'+color+'">'+ico(icon,size)+'</span>'
}
function aiTrigger24(){
 if(currentArea13()==='finance')return '';
 const key=aiModule24();
 if(!key)return '';
 const open=!!aiState24.dock;
 return btn('ai24Dock','',ico('mouse-pointer-2',14)+'<span>Агент</span><i data-a24dot hidden></i>','a24trigger'+(open?' active':''),'Агент · '+team24[key][0],'aria-expanded="'+open+'" aria-controls="aiDock24"')
}
function aiNav24(){
 const key=aiKey24(),page=aiPage24(),store=aiData24(false,false),sample=aiSample24();
 const item=(a,k,icon,title,active=false,n=0)=>{
  const primary=a==='go'||a==='ai24Page';
  const current=primary?'aria-current="page"':'aria-current="true"';
  return btn(a,k,icon+'<span class="clip">'+esc(title)+'</span>'+(n?'<span class="nc">'+n+'</span>':''),
   'navline'+(active&&primary?' sel':''),title,active?current:'')
 };
 const tasks=tasksRows25().filter(t=>!t.closed).length;
 const alerts=aiState24.signals.filter(x=>!x.seen);
 const roster=['lead',...keys24].map(k=>item('ai24Pick',k,aiBadge24(k,14),team24[k][0],!sample&&page==='chat'&&key===k,alerts.filter(x=>x.key===k).length)).join('');
 const threads=store.threads.slice().sort((a,b)=>b.at-a.at).slice(0,12).map(t=>item('ai24Thread',t.id,ico('message-circle',14),t.messages[0]?.text?.slice(0,90)||'Чат',!sample&&page==='chat'&&t.id===aiThread24()?.id)).join('');
 return item('go','home',ico('house',14),'Главная',page==='start')+
  item('ai24Page','chat',ico('sparkles',14),'AI',page==='chat')+
  item('ai24Page','tasks',ico('list-checks',14),'Tasks',page==='tasks',tasks)+
  item('ai24Page','analytics',ico('chart-no-axes-combined',14),'Analytics',page==='analytics')+
  item('ai24Page','signals',ico('bell',14),'Сигналы',page==='signals',alerts.length)+
  (page==='chat'?navsection('agents24','AI-агенты',roster)+
  (threads?navsection('recent24','Недавние чаты',threads):''):'')
}
function aiHome24(){
 if(isStart25())return hub25();
 return '<section id="aiHome24" aria-label="'+({tasks:'Tasks',analytics:'Analytics',signals:'Сигналы'}[aiPage24()]||'AI-агенты')+'">'+aiBody24()+'</section>'
}
function aiBody24(){
 if(aiPage24()==='signals')return aiAlerts24();
 if(aiPage24()==='tasks')return tasksView25();
 if(aiPage24()==='analytics')return analyticsView25();
 return aiChat24(false)
}
function aiDock24(){
 const k=aiModule24();
 if(!k||aiState24.dock!==aiSlot24())return '';
 return '<aside class="a24panel" aria-label="Агент · '+team24[k][0]+'">'+aiChat24(true)+'</aside>'
}
function aiFoot24(k){
 const demo=aiSample24();
 if(demo)return 'Пример смены · диалог до перезагрузки';
 if(!storable||tgStale15||store23.conflict)return 'Проверьте сохранение базы';
 if(aiState24.remote[aiSlot24()]&&aiRemote24())return 'OpenAI · текст запроса, контекст чата и показатели';
 return k==='lead'?'Локальные проверки по данным модулей':'Только данные раздела «'+team24[k][2]+'»'
}
function aiCompose24(k,small){
 const s=aiState24,slot=aiSlot24(),q=s.drafts[slot]||'',busy=s.busy.has(slot),remote=aiRemote24()&&!!s.remote[slot];
 const help=aiRemote24()?'Выбрать модель':'Локальный режим. Как подключить OpenAI';
 return '<div class="a24form"><div class="a24box">'+
  '<textarea id="aiText24" rows="'+(small?1:2)+'" maxlength="4000" aria-label="Сообщение агенту" placeholder="'+(k==='lead'?'Спросите EGOX или назначьте задачу…':'Задайте вопрос или опишите задачу…')+'">'+esc(q)+'</textarea>'+
  '<div class="a24actions">'+btn('ai24Engine','',ico(remote?'sparkles':'hard-drive',13)+(remote?'OpenAI':'Локально')+ico('chevron-down',12),'a24engine',help)+
  '<span class="spacer"></span><span class="a24cost">'+aiCost24()+'</span>'+
  btn('ai24Send','',ico(busy?'loader-circle':'arrow-up',18),'a24send'+(busy?' loading':''),'Отправить',!q.trim()||busy?'disabled':'')+'</div></div>'+
  '<div class="a24foot">'+esc(aiFoot24(k))+'</div></div>'
}
function aiCost24(){
 const slot=aiSlot24(),s=aiState24;
 if(!aiRemote24()||!s.remote[slot]||!s.drafts[slot]?.trim())return '';
 return aiKey24()==='lead'?'до 10 запросов':'до 2 запросов'
}
function aiIntro24(k,small){
 return '<div class="a24intro">'+egoxRelief25()+(k!=='lead'?'<h1>'+team24[k][0]+'</h1><p>'+team24[k][2]+'</p>':'')+'</div>'
}
function aiSuggestions24(k,small){
 const main=btn('ai24Ask','summary',ico('message-circle',13)+team24[k][3],'a24chip');
 const give=btn('ai24Ask','check',ico('arrow-up-right',13)+(k==='lead'?'Сверить план и расходы':'Запустить проверку'),'a24chip');
 return '<div class="a24suggest">'+main+(small?'':give)+'</div>'
}
const aiMethod24=method=>({model:'OpenAI',local:'Локальная проверка',fallback:'OpenAI недоступен · локальная проверка',pending:'Проверка не завершена',tasks:'Tasks',human:'Tasks',clarify:'Уточнение'}[method]||'');
function aiLink25(i){
 return aiSample24()?'':btn('ai24ShowTask',i,'Открыть задачу '+ico('arrow-up-right',13),'a24chip')
}
function aiCard24(t){
 return '<article class="a24task"><div class="a24row">'+aiBadge24(t.key)+'<b>'+team24[t.key][0]+'</b><span class="spacer"></span><small>'+aiMethod24(t.method)+'</small></div>'+
  '<h3>'+esc(t.title25||t.subject)+'</h3>'+(t.report?'<div class="a24copy">'+esc(t.report)+'</div>':'')+
  '<div class="a24row a24links"><small>'+esc(pretty(t.at))+'</small><span class="spacer"></span>'+aiLink25(t.id)+'</div></article>'
}
function aiTranscript24(k,t){
 const store=aiData24(),slot=aiSlot24();
 const messages=(t?.messages||[]).map(m=>{
  if(m.role==='user')return '<div class="a24user"><div class="a24copy">'+esc(m.text)+'</div></div>';
  const jobs=(m.refs||[]).map(i=>store.tasks.find(j=>j.id===i&&j.thread===t.id&&(k==='lead'||j.key===k))).filter(Boolean);
  return '<article class="a24reply"><div class="a24row">'+aiBadge24(k)+'<b>'+team24[k][0]+'</b><small>'+aiMethod24(m.method)+'</small></div><div class="a24copy">'+esc(m.text)+'</div>'+jobs.map(aiCard24).join('')+(m.task25?aiLink25(m.task25):'')+'</article>'
 }).join('');
 return '<div class="a24log" role="log" aria-live="polite"><div class="a24width">'+messages+
  (aiState24.busy.has(slot)?'<div class="a24wait">'+ico('loader-circle',15)+'Проверяю данные…</div>':'')+'</div></div>'
}
function aiChat24(small){
 const k=aiKey24(),t=aiThread24(),name=team24[k][0],demo=aiSample24();
 const other=aiData24().threads.filter(x=>x.key===k);
 const recent=small&&aiState24.threadList?'<div class="a24history">'+(other.length?other.map(x=>btn('ai24Thread',x.id,ico('message-circle',14)+'<span class="clip">'+esc(x.messages[0]?.text||'Чат')+'</span>')).join(''):'Нет диалогов в этом разделе')+'</div>':'';
 const open=small?btn('go','home',ico('arrow-up-right',16),'ib a24wide','Развернуть чат','data-home24="'+k+'"'):'';
 const head=small||t?'<div class="a24head">'+aiBadge24(k,16)+'<b>'+name+'</b><div class="spacer"></div>'+open+
 (small?ib('ai24List','','messages-square','Чаты этого агента','',15)+ib('ai24New','','square-pen','Новый чат','',15)+ib('ai24Dock','','x','Закрыть агента','',16):'<span>'+esc(demo?'Пример смены':team24[k][2])+'</span>')+'</div>':'';
 const cards=small&&!t?(demo?aiRead24(k,true).signals:aiState24.signals.filter(x=>x.key===k&&!x.seen)):[];
 return '<div class="a24chat '+(small?'compact24 ':'')+(t?'has24':'empty24')+'">'+head+recent+
  (t?aiTranscript24(k,t):'<div class="a24start">'+aiIntro24(k,small)+(small?aiSuggestions24(k,true):'')+
  (cards.length?btn('ai24Notice','',ico('bell-dot',13)+esc(cards[0].title),'a24notice'):'')+'</div>')+
  '<div class="a24bottom a24width">'+aiCompose24(k,small)+(!t&&!small?aiSuggestions24(k,false):'')+'</div></div>'
}
function aiRail24(){
 const home=$('.rail [data-key="home"].ib');
 const n=aiState24.signals.filter(x=>!x.seen).length;
 const dot=$('[data-home-alert25]');
 if(dot)dot.hidden=!n;
 if(!home)return;
 home.classList.toggle('a24unread',view!=='home'&&n>0);
 home.title='Главная'+(n?' · '+count(n,'непрочитанный сигнал','непрочитанных сигнала','непрочитанных сигналов'):'')
}
function aiRefreshNav24(){
 aiRail24();
 const list=view==='home'&&$('.sideScroll');
 if(list){const top=list.scrollTop;list.innerHTML=aiNav24();list.scrollTop=top}
 const trigger=$('.a24trigger');
 if(trigger){
  const open=!!aiState24.dock;
  trigger.classList.toggle('active',open);trigger.setAttribute('aria-expanded',String(open));
  const dot=$('[data-a24dot]',trigger);
  if(dot)dot.hidden=aiSample24()||!aiState24.signals.some(x=>!x.seen&&x.key===aiModule24())
 }
}
function aiMounted24(focus=false,scroll=true){
 const t=$('#aiText24'),log=$('.a24log');
 if(log&&scroll){
  const last=$$('.a24user',log).at(-1);
  log.scrollTop=last?Math.min(log.scrollHeight,Math.max(0,last.getBoundingClientRect().top-log.getBoundingClientRect().top+log.scrollTop-14)):log.scrollHeight
 }
 if(t){aiInput24(t);if(focus) t.focus({preventScroll:true})}
 aiRail24();
 const dot=$('[data-a24dot]');
 if(dot)dot.hidden=aiSample24()||!aiState24.signals.some(x=>!x.seen&&x.key===aiModule24());
 if((view==='home'||aiState24.dock)&&onServer23&&!trainingLocked8()&&!integr8.available&&!aiState24.checking)aiStatus24()
}
async function aiStatus24(){
 const s=aiState24;
 if(s.checking||!onServer23||trainingLocked8()||busy8)return;
 s.checking=true;
 try{
  const status=await api8('status');
  if(status.service==='egox-operations-v29'){
   Object.assign(integr8,status,{available:true});apiErr8=''
  }
 }catch(e){apiErr8=e.message}
 finally{
  s.checking=false;
  if(!aiRemote24())s.remote={};
  if(isStart25())updateHub28();
  const e=$('.a24engine');
  if(e){
   e.title=aiRemote24()?'Выбрать режим ответа':'Как подключить OpenAI';
   if(!aiRemote24()&&e.textContent.includes('OpenAI'))aiPaint24(false,false)
  }
 }
}
function aiPulse24(notify){
 if(db===opDemoDb15||!aiState24.owner)return;
 if(!['orders','connections','planning','contracts'].includes(view))aiStatus24();
 const before=aiState24.signals;
 const after=aiScan24(notify);
 const changed=before.length!==after.length||before.some((x,i)=>x.stamp!==after[i].stamp||x.seen!==after[i].seen);
 if(isStart25())updateHub28();
 if(view==='home'&&aiPage24()==='signals'&&!fly){
  if(changed){
   const focused=$('#signals28 [data-act]:focus');
   aiPaint24(false,false);
   if(focused)$$('#signals28 [data-act]').find(el=>el.dataset.act===focused.dataset.act&&el.dataset.key===focused.dataset.key&&el.className===focused.className)?.focus({preventScroll:true});
   return
  }
  const time=$('.sigScan28 time');if(time)time.textContent=signalTime28()
 }
 if(changed){
  aiRefreshNav24();
  if(aiState24.dock&&!aiThread24()&&!$('#aiText24')?.value)aiPaint24(false,false)
 }
}
function aiPaint24(focus=false,scroll=true){
 const home=$('#aiHome24'),dock=$('#aiDock24'),box=$('.a24list'),y=box?.scrollTop||0;
 const old=$('#aiText24'),active=old&&document.activeElement===old,selection=active?[old.selectionStart,old.selectionEnd]:null;
 if(home&&['signals','chat'].includes(aiPage24()))home.innerHTML=aiBody24();
 if(dock)dock.innerHTML=aiDock24();
 const after=$('.a24list');if(after)after.scrollTop=y;
 aiRefreshNav24();aiMounted24(focus||active,scroll);
 const field=$('#aiText24');
 if(active&&field&&old.value===field.value)field.setSelectionRange(...selection)
}
function aiInput24(t){
 const slot=aiSlot24();
 aiState24.drafts[slot]=t.value;
 t.style.height='auto';t.style.height=Math.min(164,t.scrollHeight+2)+'px';
 const send=$('.a24send');if(send)send.disabled=!t.value.trim()||aiState24.busy.has(slot);
 const cost=$('.a24cost');if(cost)cost.textContent=aiCost24()
}
function aiKeys24(e){
 if(fly||$('#confirm12')||$('#rvDialog22'))return false;
 if(e.key==='Escape'&&$('.a24engines')){e.preventDefault();$('.a24engines').remove();$('.a24engine')?.focus();return true}
 if(e.key==='Escape'&&aiState24.dock){e.preventDefault();aiAct24('ai24Dock');$('.a24trigger')?.focus();return true}
 if(e.target.id!=='aiText24')return false;
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!e.repeat)aiSend24()}
 return true
}
function aiMenu24(){
 const box=$('.a24box'),popup=$('.a24engines');
 if(popup){popup.remove();return}
 const mode=aiRemote24(),on=mode&&aiState24.remote[aiSlot24()];
 const option=mode?btn('ai24Select','model',ico('sparkles',15)+'OpenAI<span class="spacer"></span>'+(on?ico('check',14):'')):
 (trainingLocked8()||aiSample24()?'<p>В примере смены доступен только локальный режим.</p>':
 !onServer23?'<p>Для OpenAI запустите сервис из ZIP и добавьте модель в разделе «Подключения».</p>':btn('conn13Open','openai','Подключить OpenAI '+ico('arrow-up-right',14)));
 box?.insertAdjacentHTML('beforeend','<div class="a24engines">'+btn('ai24Select','local',ico('hard-drive',14)+'Локально<span class="spacer"></span>'+(!on?ico('check',14):''))+
  '<p>Сводки по правилам, без внешних запросов.</p>'+option+
  (mode?'<p>Запросы оплачиваются через ваш аккаунт. Передаются сообщение, до 8 реплик и числовые показатели. Ответ на вопрос расходует один запрос. Для задачи координатор может сделать до 10 запросов вместе с агентами.</p>':'')+'</div>')
}
document.addEventListener('click',e=>{if(!e.target.closest('.a24engine,.a24engines'))$('.a24engines')?.remove()});
function aiOpen24(key,patch={}){
 go('home',{aiKey24:key,aiPage24:'chat',...patch});
 $('#aiText24')?.focus({preventScroll:true})
}
async function aiAct24(a,v='',el){
 if(fly==='popover')closeFloat();
 if(fly)return;
 const key=aiKey24(),sample=aiSample24(),slot=aiSlot24(),s=aiState24,home=view==='home',store=aiData24(),source=db;
 if(a==='ai24Dock'){
  s.threadList=false;
  s.dock=s.dock?'':slot;
  if(s.dock&&!sample)aiScan24(false);
  return aiPaint24(!!s.dock)
 }
 if(a==='ai24List'){s.threadList=!s.threadList;return aiPaint24(false)}
 if(a==='ai24Page'&&home)return aiOpen24('lead',{aiPage24:v});
 if(a==='ai24Pick'&&home&&known24(v))return aiOpen24(v);
 if(a==='ai24ShowTask'&&!sample)return taskOpen25(v);
 if(a==='ai24Thread'){
  const t=aiData24(false,home?false:sample).threads.find(x=>x.id===v);
  if(!t||!home&&t.key!==key)return;
  const target=aiSlot24(t.key,home?false:sample);
  if(s.busy.has(target))return toast('Дождитесь ответа агента.');
  s.threadList=false;s.selected[target]=t.id;
  if(home)return aiOpen24(t.key);
  return aiPaint24(true)
 }
 if(a==='ai24Jump'&&home&&keys24.includes(v)){
  if(v==='review')return go('planning',{opReviews:true});
  if(v==='finance')return go('people',{hrPay20:true});
  return go({cash:'finance',plan:'planning',hr:'people',sales:'orders',ops:'map',connect:'connections'}[v])
 }
 if(['ai24Seen','ai24Unseen','ai24Inspect','ai24Filter','ai24Fold','ai24Scan'].includes(a))return signalAction28(a,v);
 if(a==='ai24Engine')return aiMenu24();
 if(a==='ai24Select'){s.remote[slot]=v==='model'&&aiRemote24();return aiPaint24(true)}
 if(a==='ai24Send')return aiSend24();
 if(s.busy.has(slot))return toast('Дождитесь ответа агента.');
 if(a==='ai24New'){
  s.threadList=false;delete s.selected[slot];delete s.drafts[slot];
  if(home&&aiPage24()!=='chat')return aiOpen24('lead');
  return aiPaint24(true)
 }
 if(a==='ai24Notice'){
  const item=aiRead24(key,sample).signals[0];
  return aiSend24(item?'Проверь сигнал «'+item.title+'». Что сделать дальше?':team24[key][3],true)
 }
 if(a==='ai24Ask'){
  const text=v==='check'?(key==='lead'?'Сверь план смен и расходы.':'Проверь данные. '+team24[key][4]):team24[key][3];
  if(!s.drafts[slot]?.trim()&&v==='summary')return aiSend24(text);
  s.drafts[slot]=[s.drafts[slot],text].filter(Boolean).join(' ').slice(0,4000);
  return aiPaint24(true)
 }
}
