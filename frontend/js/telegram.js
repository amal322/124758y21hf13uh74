/* The browser owns the plan. The bundled loopback service owns the private
   chat mapping, bot credentials, outbox and unacknowledged event queue.
   A polling tick never creates an assignment. Only a published shift can
   request delivery through telegramSend15. */
let tgTimer15=null,tgWorking15=false,tgRevision15=0,tgWarning15='',tgBot15='',tgStale15=false;
const tgTabWarning15='База изменилась в другой вкладке. Для работы с Telegram обновите эту страницу.';
if(typeof window!=='undefined')window.addEventListener('storage',e=>{
 if(onServer23||e.key!==KEY&&e.key!==null)return;
 // A second, outdated browser tab must never overwrite an acknowledged
 // report or send its older copy of an assignment.
 if(e.newValue===JSON.stringify(db))return;
 tgStale15=true;
 if(telegramReady15())tgWarn15(tgTabWarning15)
});
const tgInvites15=new Map();
function telegramReady15(personId){
 return !!(localMode8()&&integr8.available&&integr8.telegram&&(personId===undefined||integr8.telegramPaired?.includes(personId)))
}
function tgLiveText15(){
 const t=integr8.telegramLastSync;
 return [t?'Связь · '+new Date(t*1000).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'Ждём обновления бота',
  'К отправке · '+number(integr8.telegramQueue||0),'К обработке · '+number(integr8.telegramPending||0)].join('    ')
}
function tgDisplay15(){
 if(view!=='connections'||f.provider!=='telegram')return;
 const live=$('#tgLive15'),msg=$('#tgWarning15');
 if(live)live.textContent=tgLiveText15();
 if(msg)msg.textContent=tgWarning15
}
function tgText15(until){
 return new Date(until*1000).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
}
function tgRosterCount20(){
 const people=db.people;
 return 'Привязано · '+people.filter(p=>telegramReady15(p.id)).length+' из '+people.length
}
function tgRows15(){
 const linked=new Set(integr8.telegramPaired||[]);
 const rows=[...db.people].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 // A former employee may still have a live binding or an unexpired invite.
 // Keep the revoke action available without disclosing or renewing the link.
 for(const id of new Set([...linked,...tgInvites15.keys()])){
  if(rows.some(p=>p.id===id))continue;
  const invite=tgInvites15.get(id);
  if(!linked.has(id)&&!(invite?.expires>Date.now()/1000&&invite.bot===integr8.telegramBot))continue;
  rows.push({id,former:true,operator:false,name:'Нет в HR · '+id})
 }
 if(!rows.length)return '<p class="cnCaption13 tgBlank15">Добавьте сотрудников в HR &amp; Payroll. Здесь можно будет создать персональную ссылку для каждого.</p>';
 return '<ul class="tgRoster15">'+rows.map(p=>{
  const paired=linked.has(p.id),invite=tgInvites15.get(p.id);
  const show=!p.former&&!paired&&invite?.expires>Date.now()/1000&&invite.bot===integr8.telegramBot;
  const stage=paired?dot13('Привязан','ok'):show?dot13('Ожидаем вход','pending'):operator20(p)&&p.paused?dot13('Вне плана'):'';
  const action=paired?btn('conn13TgUnpair',p.id,'Отвязать','txt cnDanger13','Отвязать · '+p.name):
   p.former?btn('conn13TgRevoke',p.id,'Отозвать ссылку','txt cnDanger13','Отозвать ссылку · '+p.name):
   btn('conn13TgPair',p.id,ico(show?'refresh-cw':'link',13)+(show?'Обновить':'Создать ссылку'),'btn',(show?'Обновить':'Создать')+' ссылку · '+p.name);
  const details=show?'<div class="tgInvite15"><div class="tgCopy15">'+
   inp('invite',invite.url,'','readonly autocomplete="off" spellcheck="false" aria-label="Ссылка для '+esc(p.name)+'"')+
   btn('conn13TgCopy',p.id,ico('copy',13)+'Копировать','btn','Копировать ссылку · '+p.name)+'</div>'+
   '<div class="tgLinkHint15"><small>Разовая ссылка до '+tgText15(invite.expires)+'. Передайте её только этому сотруднику.</small>'+
   btn('conn13TgRevoke',p.id,'Отозвать','txt cnDanger13','Отозвать ссылку · '+p.name)+'</div></div>':'';
  return '<li><div class="tgWorker15">'+ico('user-round',14)+'<b class="clip" translate="no">'+esc(p.name)+'</b>'+(!p.former?'<small>'+(operator20(p)?'Выезды и задачи':'Задачи')+'</small>':'')+stage+action+'</div>'+details+'</li>'
 }).join('')+'</ul>'
}
function telegramSettings15(enabled){
 const active=active13('telegram');
 const header='<div class="cnSetTitle13"><h3>Бот для смен и задач</h3><span>'+ico('lock-keyhole',13)+'Личные чаты</span></div>';
 const steps='<p class="cnCaption13">В таск-менеджере сохраните задачу с исполнителем и отправьте её в Telegram из карточки. Для выездов подтвердите и разошлите маршруты на сегодня или завтра по Ташкенту. Для каждой смены и заказа оператор получит отдельное расписание. В день выезда запустите нужную смену и опубликуйте задания с кнопками. Команда /plan показывает активные выезды по времени, включая другие заказы. В новых сменах каждый отмечает выезд, прибытие, начало и конец своей настройки. Старший отправляет фото и подтверждает начало и завершение записи. При сбое бот запрашивает число свободных устройств.</p>';
 const info='<p class="cnCaption13">Для пересчёта в реальном времени оставьте локальный сервис и одну вкладку EGOX открытыми. После остановки сервиса токен, привязки и очередь событий удаляются.</p>';
 if(!active)return '<section id="tgSettings15">'+header+'<form method="post" id="tgSetup15" autocomplete="off" class="cnForm13">'+
  secretField13('Токен Telegram Bot API','token','telegram','1234567890:AA…',512,enabled)+
  connDoc13('https://t.me/BotFather','Открыть BotFather','Где получить токен','Откройте @BotFather в Telegram, отправьте /newbot и задайте имя и адрес. Скопируйте токен в поле выше. Используйте отдельного бота без вебхука и других подключённых сервисов.')+
  steps+info+connNote13('telegram')+saveBtn13('telegram',enabled)+'</form></section>';
 return '<section id="tgSettings15">'+header+connTest13('telegram')+connNote13('telegram')+
  '<div class="cnSync13"><span id="tgLive15">'+esc(tgLiveText15())+'</span>'+btn('conn13TgRefresh','',ico('refresh-cw',13)+'Обновить','txt')+'</div>'+
  '<p id="tgWarning15" class="cnMessage13 err" role="status">'+esc(tgWarning15)+'</p>'+
  '<div class="cnSetTitle13 tgHeading15"><h3>Сотрудники</h3><span id="tgRosterCount20">'+tgRosterCount20()+'</span></div>'+
  (db.people.length?'<p class="cnCaption13">Передайте сотруднику персональную ссылку. В течение 15 минут он должен открыть чат с @'+esc(integr8.telegramBot)+' и нажать «Старт». Выезды поступят после публикации смены. Обычную задачу отправьте из её карточки.</p>':'')+
  '<div id="tgRows15">'+tgRows15()+'</div><details class="cnHelp13"><summary>'+ico('circle-help',14)+'Как отправить задания'+ico('chevron-down',13)+'</summary>'+steps+info+'</details></section>'
}
function tgRowsRefresh15(){
 const heading=$('#tgRosterCount20');
 if(heading)heading.textContent=tgRosterCount20();
 const table=$('#tgRows15');
 if(table)table.innerHTML=tgRows15()
}
function tgWarn15(msg){
 const changed=msg!==tgWarning15;
 tgWarning15=msg;
 if(changed&&msg&&view!=='connections'&&$('#toast'))toast(msg);
 tgDisplay15()
}
function tgStatus15(status){
 // Never merge a pairing response, event or photo into exported app state.
 for(const key of ['telegram','telegramBot','telegramPaired','telegramError','telegramQueue','telegramPending','telegramLastSync']){
  if(Object.hasOwn(status,key))integr8[key]=status[key]
 }
 if(!integr8.telegram)forgetCheck13('telegram');
 tgClean15();
 syncConnector13();tgDisplay15()
}
function tgClean15(){
 if(!integr8.telegram||tgBot15!==integr8.telegramBot){
  if(typeof liveScopes15!=='undefined')liveScopes15.clear();tgInvites15.clear();tgWarning15='';tgBot15=integr8.telegramBot||'';
 }
 let dirty=false;
 for(const [id,code] of tgInvites15){
  if(code.expires<=Date.now()/1000||integr8.telegramPaired?.includes(id)||!db.people.some(p=>p.id===id)){
   tgInvites15.delete(id);dirty=true
  }
 }
 if(dirty)tgRowsRefresh15()
}
async function telegramConnect15(form){
 if(!integr8.available||saving13||view!=='connections'||!localMode8()||integr8.telegram)return;
 const note=$('.apiNote8',form);
 const token=String(new FormData(form).get('token')||'').trim();
 if(!token)return note13(note,'Введите токен бота.','err');
 const controls=$$('button,input',form).filter(b=>!b.disabled);
 saving13=true;controls.forEach(b=>b.disabled=true);
 note13(note,'Проверяем токен бота…');
 try{
  const result=await api8('telegram/connect',{token});
  if(!result.telegram||!result.telegramBot)throw Error('Сервис не подтвердил подключение бота.');
  tgRevision15++;apiErr8='';forgetCheck13('telegram');
  tgStatus15(result);form.reset();telegramSchedule15();
  if(form.isConnected){render();toast('Telegram подключён')}
 }catch(e){note13(note,e.message,'err')}
 finally{saving13=false;controls.forEach(b=>b.disabled=false)}
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='tgSetup15')return;
 e.preventDefault();telegramConnect15(e.target)
});
async function tgChange15(path,id=''){
 if(!telegramReady15()||saving13||view!=='connections'||f.provider!=='telegram')return;
 const note=$('#tgSettings15 .apiNote8');
 const person=db.people.find(p=>p.id===id);
 if(path==='pair'&&(!person||telegramReady15(id)))return;
 if(path==='unpair'&&(!id||(!telegramReady15(id)&&!tgInvites15.has(id))))return;
 const revoke=path==='unpair'&&tgInvites15.has(id);
 saving13=true;
 if(path==='disconnect')tgRevision15++;
 try{
  const result=await api8('telegram/'+path,id?{personId:id}:{});
  if(path==='pair'){
   const url=String(result.url||'');
   if(!/^https:\/\/t\.me\/[a-z0-9_]+\?start=[a-z0-9_-]{1,64}$/i.test(url)||
     !url.startsWith('https://t.me/'+integr8.telegramBot+'?start=')||!Number.isFinite(result.expires)||result.expires<=Date.now()/1000){
    throw Error('Не удалось получить ссылку. Создайте новую.')
   }
   tgInvites15.set(id,{url,expires:result.expires,bot:integr8.telegramBot})
  }else if(path==='unpair')tgInvites15.delete(id);
  apiErr8='';tgStatus15(result);tgRowsRefresh15();
  if(path==='disconnect')toast('Telegram отключён');
  else if(path==='unpair')toast(revoke?'Ссылка отозвана':'Привязка удалена');
  else if(path==='pair')$$('.tgCopy15 input').find(input=>input.value===result.url)?.focus({preventScroll:true});
 }catch(e){note13(note,e.message,'err')}
 finally{saving13=false;syncConnector13();telegramSchedule15()}
}
async function telegramAct15(action,id,el){
 if(!telegramReady15()||saving13||view!=='connections'||f.provider!=='telegram')return;
 if(action==='conn13TgRefresh')return telegramPoll15();
 if(['conn13TgCopy','conn13TgPair'].includes(action)&&!db.people.some(p=>p.id===id))return;
 if(action==='conn13TgCopy'){
  const entry=tgInvites15.get(id);
  if(!entry||entry.expires<=Date.now()/1000||entry.bot!==integr8.telegramBot){
   tgClean15();return toast('Ссылка устарела. Создайте новую.')
  }
  try{await navigator.clipboard.writeText(entry.url);toast('Ссылка скопирована')}
  catch{el.closest('.tgCopy15')?.querySelector('input')?.select();toast('Скопируйте выделенную ссылку')}
  return
 }
 if(action==='conn13TgPair'){
  if(tgInvites15.has(id))return askInline('Предыдущая ссылка перестанет действовать. Выпустить новую?','Обновить',()=>tgChange15('pair',id),'replace');
  return tgChange15('pair',id)
 }
 if(action==='conn13TgRevoke'&&tgInvites15.has(id)){
  return askInline('Ссылка перестанет действовать. Если сотрудник уже открыл чат и выполнил вход, его привязка будет удалена.','Отозвать',()=>tgChange15('unpair',id),'telegram')
 }
 if(action==='conn13TgUnpair'){
  const p=db.people.find(p=>p.id===id);
  return askInline('Отвязать Telegram от сотрудника «'+(p?.name||id)+'»? Бот перестанет принимать его отчёты. Для повторной привязки нужна новая ссылка.','Отвязать',()=>tgChange15('unpair',id),'telegram')
 }
 if(action==='conn13TgDisconnect'){
  const n=integr8.telegramPending||0,q=integr8.telegramQueue||0;
  return askInline('Отключить Telegram и удалить токен, привязки, доступ к фото и очередь? Несохранённых событий — '+n+', сообщений к отправке — '+q+'. Записанный в EGOX факт сохранится.','Отключить',()=>tgChange15('disconnect'),'telegram')
 }
}
// Re-reads are expected when an ACK is lost. The plan handler also checks
// each id against the saved event history after an app restart.
function telegramSchedule15(){
 tgClean15();
 if(!telegramReady15()){
  clearTimeout(tgTimer15);tgTimer15=null;return
 }
 if(tgWorking15||tgTimer15!=null)return;
 tgTimer15=setTimeout(telegramPoll15,3000)
}
async function tgDrain15(){
 if(tgStale15)return tgWarn15(tgTabWarning15);
 const rev=tgRevision15;
 const page=await api8('telegram/events');
 if(rev!==tgRevision15)return;
 if(!Array.isArray(page.events))throw Error('Неполный ответ от локального бота.');
 tgStatus15(page);
 if(!telegramReady15())return;
 const ack=[],blocked=new Set();
 for(const e of page.events){
  if(rev!==tgRevision15||tgStale15||!telegramReady15())return;
  if(blocked.has(e.scope))continue;
  let accepted=false;
  try{
   const task=e.type==='taskStart'||e.type==='taskEnd';
   accepted=!!(await (task?taskBotEvent31(e):telegramEvent15(e)))
  }catch{}
  if(accepted)ack.push(e.id);
  else blocked.add(e.scope)
 }
 if(tgStale15)return tgWarn15(tgTabWarning15);
 if(ack.length&&rev===tgRevision15&&telegramReady15()){
  const result=await api8('telegram/ack',{ids:ack});
  if(rev===tgRevision15)integr8.telegramPending=result.pending
 }
 if(rev===tgRevision15)tgWarn15(blocked.size?'Не все события удалось записать. Проверьте задачи, смену и сохранение данных. События остаются в очереди.':'')
}
async function telegramPoll15(){
 clearTimeout(tgTimer15);tgTimer15=null;
 if(tgWorking15||!telegramReady15())return;
 tgWorking15=true;
 try{
  if(typeof navigator!=='undefined'&&navigator.locks?.request)
   await navigator.locks.request('egox-live-dispatch',{ifAvailable:true},lock=>lock?tgDrain15():undefined);
  else await tgDrain15()
 }catch(e){tgWarn15(e.message||'Нет связи с ботом. Повторяем подключение.')}
 finally{tgWorking15=false;telegramSchedule15()}
}
// Serialize delivery by shift. A slow earlier request cannot be overtaken by
// a newer revision, and a failed network request cannot block later edits.
const tgSending15=new Map();
let tgPublication15=0;
function tgTraining17(payload){
 return !!(payload?.training||payload?.demo||typeof isTraining16==='function'&&isTraining16()||
  typeof opDemoDb15!=='undefined'&&opDemoDb15&&typeof db!=='undefined'&&db===opDemoDb15||
  typeof f!=='undefined'&&f?.opDemo)
}
function tgBriefCheck17(path,payload){
 if(tgTraining17(payload))throw Error('В учебном режиме рассылка недоступна.');
 if(tgStale15)throw Error(tgTabWarning15);
 if(!telegramReady15())throw Error('Подключите Telegram в локальном сервисе.');
 if(!payload?.scope||!/^\d{4}-\d{2}-\d{2}$/.test(payload.date))throw Error('Нужны смена и дата маршрута.');
 if(path!=='brief')return;
 const today=Date.now()+18e6;
 if(![0,864e5].some(d=>new Date(today+d).toISOString().slice(0,10)===payload.date))
  throw Error('Маршрут можно отправить только на сегодня или завтра по Ташкенту.');
 if(payload.confirmed!==true||payload.started!==false||payload.blocked?.length||!Array.isArray(payload.tasks)||
    !payload.tasks.length||payload.tasks.some(t=>t?.status!=='planned'||t.date&&t.date!==payload.date||t.training||t.demo))
  throw Error('Для рассылки нужен подтверждённый план до запуска смены без блокировок.');
 if(typeof proposals16==='function'&&!proposals16().some(p=>p.approved?.approved16&&
     p.approved.id===payload.scope&&p.approved.date===payload.date&&!p.approved.live))
  throw Error('Подтверждённый план изменился. Откройте его заново.');
 if(typeof opRuns15==='function'&&opRuns15().some(r=>r.id===payload.scope))
  throw Error('Смена уже запущена. Используйте рабочие задания.')
}
async function tgItinerary17(path,payload){
 tgBriefCheck17(path,payload);
 const {scope,date}=payload,rev=tgRevision15,body={scope,date},mutate=path!=='brief-status';
 if(mutate){
  tgPublication15=Math.max(Date.now(),tgPublication15+1);
  body.revision=tgPublication15;
  if(path==='brief')Object.assign(body,{tasks:clone(payload.tasks),confirmed:true,started:false})
 }
 const request=(tgSending15.get(scope)||Promise.resolve()).catch(()=>{}).then(async()=>{
  tgBriefCheck17(path,body);
  if(rev!==tgRevision15)throw Error('Подключение Telegram изменилось.');
  const result=await api8('telegram/'+path,body);
  if(rev!==tgRevision15||!telegramReady15())throw Error('Подключение Telegram изменилось.');
  if(result?.scope!==scope||result.date!==date||!Array.isArray(result.operators)||!Number.isInteger(result.pending)||
     result.operators.some(row=>!row?.personId||!['sent','pending','failed','withdrawn','unpaired'].includes(row.status)))
   throw Error('Не удалось проверить доставку маршрута.');
  return result
 });
 if(mutate)tgSending15.set(scope,request);
 try{return await request}
 finally{if(tgSending15.get(scope)===request)tgSending15.delete(scope)}
}
function telegramBrief17(payload){return tgItinerary17('brief',payload)}
function telegramBriefStatus17(payload){return tgItinerary17('brief-status',payload)}
function telegramWithdraw17(payload){return tgItinerary17('withdraw',payload)}
async function telegramSend15(payload){
 if(tgTraining17(payload)||payload?.confirmed||payload?.started===false||
    typeof proposals16==='function'&&proposals16().some(p=>p.approved?.id===payload?.scope))
  throw Error('Рабочие задания доступны только после запуска смены.');
 if(!telegramReady15())throw Error('Подключите Telegram в локальном сервисе.');
 const {scope,tasks}=payload;
 if(!scope||!Array.isArray(tasks))throw Error('Нужны смена и список заданий.');
 // Include withdrawals. If a timed-out publication reaches the local bot
 // after a newer one it must not revive a removed stop.
 tgPublication15=Math.max(Date.now(),tgPublication15+1);
 const rev=tgRevision15,body=clone({scope,tasks,started:true,revision:tgPublication15});
 const send=(tgSending15.get(scope)||Promise.resolve()).catch(()=>{}).then(async()=>{
  if(tgStale15)throw Error(tgTabWarning15);
  if(tgTraining17(payload))throw Error('В учебном режиме рассылка недоступна.');
  if(rev!==tgRevision15||!telegramReady15())throw Error('Подключение Telegram изменилось. Повторите публикацию.');
  const result=await api8('telegram/sync',body);
  if(!Number.isInteger(result.queued)||!Array.isArray(result.unpaired))throw Error('Бот не подтвердил постановку в очередь.');
  return result
 });
 tgSending15.set(scope,send);
 try{return await send}
 finally{if(tgSending15.get(scope)===send)tgSending15.delete(scope)}
}
async function telegramPhoto15(photo){
 if(!telegramReady15())throw Error('Фото доступно только во время сеанса Telegram.');
 const {data}=await api8('telegram/photo',{photo});
 if(typeof data!=='string'||!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(data))throw Error('Фотографию не удалось прочитать.');
 return data
}

