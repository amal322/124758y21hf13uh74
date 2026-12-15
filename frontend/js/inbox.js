async function api8(path,body){
 if(trainingLocked8())throw Error('В учебной базе подключения отключены. Перейдите в рабочую базу.');
 if(!localMode8())throw Error('Запустите локальный сервис из комплекта.');
 if(onCloud23)return cloudApi23(path,body);
 let res,data;
 try{
  res=await fetch('/api/'+path,{method:body?'POST':'GET',cache:'no-store',mode:'same-origin',redirect:'error',headers:{'X-EGOX':'orders-v2',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  data=await res.json()
 }catch{throw Error('Нет связи с локальным сервисом. Проверьте, что он запущен.')}
 if(!res.ok)throw Error(data.error||'Не удалось выполнить запрос.');
 return data
}
function readyLine8(){
 if(apiErr8)return esc(apiErr8);
 if(!integr8.connected)return 'Slack не подключён';
 const status=integr8.busy?'Получаем сообщения…':integr8.retryAfter?'Повтор через '+integr8.retryAfter+' с':integr8.pending?'Загрузка истории продолжается':integr8.lastSync?'Обновлено '+pretty(new Date(integr8.lastSync*1000).toISOString()):'Ожидаем синхронизацию';
 return esc(integr8.workspace)+' · '+status+(integr8.errors?.length?'<span class="late7"> · '+esc(integr8.errors.join(' · '))+'</span>':'')
}
function schedule8(){
 clearTimeout(syncTimer8);
 if(localMode8()&&['orders','connections','contracts','planning'].includes(view))syncTimer8=setTimeout(()=>refreshIntegrations8(),integr8.busy?3000:25000)
}
async function refreshIntegrations8(force=false){
 if(!localMode8()||busy8)return;
 busy8=true;
 try{
  const old=integr8.available,was=integr8.connected;
  const status=await api8('status');if(status.service!=='egox-operations-v17')throw Error('Запустите сервис из нового комплекта EGOX.');apiErr8='';
  Object.assign(integr8,status,{available:true});
  if(typeof telegramSchedule15==='function')telegramSchedule15();
  if(!old&&integr8.llm){try{integr8.auto10=sessionStorage.getItem('egox.auto10')==='1'}catch{}}
  if(!integr8.llm)integr8.auto10=false;
  for(const p of providers13)if(!active13(p.id))forgetCheck13(p.id);
  const key=JSON.stringify([integr8.workspace,integr8.channels,integr8.lastSync,integr8.errors,page8]);
  const changed=key!==statusStamp8||force;
  if(integr8.connected&&changed){
   const page=await api8('messages?offset='+page8);
   messages8=page.messages.filter(m=>sourceKey8(m.id));more8=page.hasMore;statusStamp8=key
  }
  if(!integr8.connected){messages8=[];page8=0;more8=false;statusStamp8=''}
  if(view==='connections'&&!fly)syncConnector13();
  if(!fly&&view==='orders'&&f.ordersPage==='slack'&&(changed||was!==integr8.connected))renderInbox8()
 }catch(e){apiErr8=e.message;if(view==='connections'&&!fly)syncConnector13()}
 finally{
  busy8=false;
  if($('#llmChoice9')){
   const opt=$('#initialModel9');
   if($('#llmChoice9').hidden&&integr8.llm&&opt)opt.checked=!!integr8.auto10;
   $('#llmChoice9').hidden=!integr8.llm
  }
  if($('#askBrief10'))$('#askBrief10').hidden=!integr8.llm;
  contractsSync10();
  syncClientModel10();
  if(typeof adviceMaybe15==='function'&&view==='planning'&&f.opLogic)adviceMaybe15();
  if(view==='planning'&&!fly)riskMounted10();
 if(typeof autoRisk16==='function')autoRisk16();
  if($('#ready8'))$('#ready8').innerHTML=readyLine8();
  if($('#incoming8'))$('#incoming8').textContent=messages8.length+offline8.length||'';
  schedule8()
 }
}
function inboxView8(){
 return header('Входящие Slack',null,null,ib('ordGetSync','','refresh-cw','Обновить сейчас'))+
 '<div class="inboxTools8"><label>'+ico('search',14)+inp('slackQuery','','Поиск по сообщениям','type="search" aria-label="Поиск по сообщениям" id="inboxSearch8"')+'</label><label class="txt fileLabel8">'+ico('upload',14)+'Импорт JSON<input id="slackFile8" type="file" accept=".json"></label></div>'+
 '<div class="mailStatus8"><span id="ready8">'+readyLine8()+'</span><span id="fileNote8" role="status"></span></div>'+
 '<div id="mailBody8" class="bodyScroll">'+inboxRows8('')+'</div>'
}
function renderInbox8(){
 const el=$('#mailBody8');if(!el)return;
 const opened=new Set($$('details[open]',el).map(d=>d.dataset.msg));
 const y=el.scrollTop;el.innerHTML=inboxRows8($('#inboxSearch8').value);
 $$('details',el).forEach(d=>{if(opened.has(d.dataset.msg))d.open=true});el.scrollTop=y
}
const slackParseCache8=new WeakMap();
function slackData8(m){
 let origin=slackParseCache8.get(m);
 if(!origin||origin.text!==m.text){
  let raw;
  try{raw=parseBrief8(m.text)}
  catch{raw=normalizeBrief8({});raw.warnings=['Нужна ручная проверка. Откройте текст в конструкторе.']}
  origin={text:m.text,raw};slackParseCache8.set(m,origin)
 }
 const p={...origin.raw,warnings:[...origin.raw.warnings]};
 const lines=p.requirements.map(r=>({...r,hours:r.hours??0}));
 const missing=lines.filter(r=>!r.hours);
 if(p.totalHours&&missing.length){
  const split=splitHours8(lines.map(r=>({hours:r.hours,lock:!!r.hours})),p.totalHours);
  if(split.values){lines.forEach((r,i)=>r.hours=split.values[i]);p.warnings.push('Неразбитый остаток распределён поровну для оценки.')}
 }
 const plan=orderPlan7({...p,requirements:lines,locationIds:[]});
 const needs=!lines.length||lines.some(r=>!r.hours)||p.totalHours!=null&&p.totalHours!==plan.hours||p.warnings.some(w=>!/^(Распределите общий объём между требованиями|Неразбитый остаток распределён поровну)/.test(w));
 return {p,plan,needs}
}
function mailHtml8(m){
 const existing=db.orders.find(o=>o.sourceSlack===m.id),{p,plan,needs}=slackData8(m);
 const result=existing?'linked':needs?'check':plan.gap?'gap':plan.reserveHours?'reserve':'ready';
 const labels={linked:'Есть заказ',check:'Уточнить запрос',gap:'Нужно добрать',reserve:'Проверить резерв',ready:'Хватает'};
 const when=+m.ts>0&&Number.isFinite(+m.ts)&&+m.ts<3e10?pretty(new Date(+m.ts*1000).toISOString()):'';
 const qty=plan.lines.length?plan.lines.map(line=>{
  const matches=line.matches.filter(a=>a.bucket==='main'||a.bucket==='reserve');
  const text=line.hours?('Основа '+hr7(line.readyHours)+' · Резерв '+hr7(line.reserveHours)+(line.gap?' · Добрать '+hr7(line.gap):'')):sites(matches.length)+' · часы не указаны';
  return '<div class="match8"><span>'+esc(shortReq8(line.r))+'</span><span class="'+(line.gap?'late7':'')+'">'+text+'</span></div>'
 }).join(''):'';
 const jump=existing?btn('ordOpen',existing.id,'Открыть заказ'+ico('arrow-right',13),'txt link'):btn('ordGetMessage',m.id,'В конструктор'+ico('arrow-right',13),'btn');
 return {result,html:'<article class="mail8"><div class="mailHead8"><span>'+esc([m.channel,when].filter(Boolean).join(' · '))+'</span><b class="mail_'+result+'">'+labels[result]+'</b></div>'+
 '<h4>'+esc([p.client,p.name].filter(Boolean).join(' · ')||m.text.split('\n')[0].slice(0,155))+'</h4>'+
 (needs?'':'<div class="mailTotals8">'+hr7(plan.hours)+' · Основа '+hr7(plan.readyHours)+' · Резерв '+hr7(plan.reserveHours)+' · Не хватает '+hr7(plan.gap)+
 (plan.hours>plan.gap?' · Сбор ≈ '+ordUSD(plan.readyCost+plan.reserveCost)+(p.siteLimit||p.hoursPerDevice?'':' · Без лимита на локацию'):'')+'</div>')+qty+
 '<details data-msg="'+esc(m.id)+'"><summary>Исходное сообщение'+(p.warnings.length?' · Проверьте разбор':'')+'</summary><p>'+esc(m.text)+'</p>'+p.warnings.map(w=>'<p class="warnText8">'+esc(w)+'</p>').join('')+'</details>'+
 '<div class="actions8">'+jump+(!existing&&integr8.llm?btn('ordGetModelMessage',m.id,ico('sparkles',13)+'Разобрать через LLM','txt'):'')+
 (m.url&&/^https:\/\/[a-z0-9-]+\.slack\.com\/archives\/[A-Z0-9]+\/p\d+$/i.test(m.url)?'<a rel="noreferrer" target="_blank" href="'+esc(m.url)+'">В Slack '+ico('arrow-up-right',12)+'</a>':'')+'</div></article>'}
}
function inboxRows8(q){
 const all=[...messages8,...offline8];
 if(!all.length&&!page8)return '<div class="zeroMail8">'+empty(integr8.connected?'Пока нет сообщений':'Заявки из Slack',integr8.connected?'После синхронизации здесь появятся сообщения выбранных каналов.':'Подключите каналы или импортируйте JSON из Slack, чтобы увидеть, какие часы можно собрать.',btn('ordGetPage','settings',ico('plug',14)+(integr8.connected?'Настройки':'Подключить Slack'),'btn violet'),'inbox')+'</div>';
 const search=fold(q);
 const rows=all.filter(m=>!search||fold(m.text+' '+m.channel).includes(search)).map(mailHtml8);
 const filters=[['','Все'],['gap','Добрать'],['reserve','Резерв'],['ready','Хватает'],['check','Уточнить'],['linked','Есть заказ']];
 const visible=rows.filter(x=>!filterInbox8||x.result===filterInbox8);
 return (integr8.llm?'<p class="hint7" style="margin:12px 20px">По кнопке «Разобрать через LLM» текст выбранного сообщения и категории отправятся в OpenAI.</p>':'')+
 '<div class="mailPills8">'+filters.map(([id,label])=>btn('ordGetFilter',id,label+' <span class="qty">'+(id?rows.filter(r=>r.result===id).length:rows.length)+'</span>','pill '+(id===filterInbox8?'on':''))).join('')+'</div>'+
 (visible.map(x=>x.html).join('')||'<div class="ordMiss">Нет сообщений по выбранным условиям.</div>')+
 '<div class="pager8">'+(page8?btn('ordGetPrev','','Назад','btn'):'')+(more8?btn('ordGetNext','','Дальше','btn'):'')+(offline8.length?btn('ordGetForget','','Убрать импорт из входящих','txt'):'')+'</div>'
}
async function loadSlackFile8(file){
 const note=$('#fileNote8');if(!note)return;
 try{
  const data=JSON.parse(await readBriefFile8(file)),rows=Array.isArray(data)?data:data.messages;
  if(!Array.isArray(rows))throw Error();
  const map=new Map(offline8.map(m=>[m.id,m]));
  for(const r of rows){
   if(typeof r?.text!=='string'||!r.text.trim()||r.subtype==='message_deleted')continue;
   const channel=String(r.channel||file.name.replace(/\.json$/i,'')).slice(0,64);
   const hash=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0).toString(16)};
   const ts=/^\d{1,14}(?:\.\d{1,9})?$/.test(String(r.ts))?String(r.ts):'0';
   const id='FILE:'+hash(channel+(ts==='0'?r.text:''))+':'+ts;
   map.set(id,{id,text:r.text,ts,channel})
  }
  if(!map.size)throw Error();
  offline8=[...map.values()];filterInbox8='';note.textContent='Из файла · '+map.size+' · до закрытия вкладки';
  renderInbox8();if($('#incoming8'))$('#incoming8').textContent=offline8.length+messages8.length
 }catch(e){note.textContent=e.message&&!/JSON|Unexpected/i.test(e.message)?e.message:'Нужен JSON из Slack с массивом сообщений и полем text.'}
}
async function intakeAct8(a,k,el){
 switch(a){
 case 'ordGetPage':return k==='settings'?go('connections',{provider:'slack'}):go('orders',{ordersPage:k});
 case 'ordGetBrief':return ordOpenForm(null,null,'brief');
 case 'ordGetFilter':filterInbox8=k;return renderInbox8();
 case 'ordGetForget':offline8=[];filterInbox8='';$('#fileNote8').textContent='';$('#incoming8').textContent=messages8.length||'';return renderInbox8();
 case 'ordGetNext':case 'ordGetPrev':if(busy8)return;page8=Math.max(0,page8+(a==='ordGetNext'?200:-200));await refreshIntegrations8(true);if($('#mailBody8'))$('#mailBody8').scrollTop=0;return;
 case 'ordGetMessage':case 'ordGetModelMessage':{
   const m=[...offline8,...messages8].find(m=>m.id===k);if(!m)return;
   const existing=db.orders.find(o=>o.sourceSlack===k);if(existing)return go('orders',{orderId:existing.id});
   const draft=db.drafts12?.find(d=>d.order?.sourceSlack===k);if(draft)return restoreDraft12(draft.id);
   const p=a==='ordGetModelMessage'?null:slackData8(m).p;
   ordOpenForm(null,null,'brief',{data:p,id:m.id,text:m.text.slice(0,100000)});
   if(a==='ordGetModelMessage')await briefAct8('ordLiveBriefModel');
   return
 }
 case 'ordGetSync':
  if(!integr8.connected)return go('connections',{provider:'slack'});
  try{await api8('sync',{});await refreshIntegrations8(true);toast('Синхронизация запрошена')}catch(e){toast(e.message)}return;
 case 'ordGetDisconnect':case 'ordGetNoModel':{
  const slack=a==='ordGetDisconnect';
  return askInline(slack?'Отключить Slack и удалить кэш сообщений на этом устройстве? Заказы сохранятся.':'Отключить модель до следующего подключения?', 'Отключить',async()=>{
   try{
    const s=await api8(slack?'disconnect':'model',slack?{}:{key:''});Object.assign(integr8,s);
    if(slack){messages8=[];page8=0;statusStamp8=''}else{integr8.auto10=false;try{sessionStorage.removeItem('egox.auto10')}catch{}}
    forgetCheck13(slack?'slack':'openai');render();toast(slack?'Slack отключён':'OpenAI отключён')
   }catch(e){toast(e.message)}
  },slack?'disconnect':'')
 }
 }
}

