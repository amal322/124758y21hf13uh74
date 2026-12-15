/* Credentials are only submitted to the bundled loopback service. Never put
   them into snapshots, draft storage, query parameters or export data. */
const providers13=[
 {id:'gmail',name:'Gmail',auth:'Google OAuth',icon:'lock-keyhole',desc:'Поиск договоров в письмах и импорт выбранных вложений.',group:'Почта'},
 {id:'slack',name:'Slack',auth:'Bot Token',icon:'key-round',desc:'Заявки из каналов с разбивкой по категориям и часам.',group:'Сообщения'},
 {id:'telegram',name:'Telegram',auth:'Bot Token',icon:'key-round',desc:'Маршруты операторов, фото с площадки и статусы смены.',group:'Сообщения'},
 {id:'openai',name:'OpenAI',auth:'API Key',icon:'key-round',desc:'Разбор заказов, оценка рисков и подбор замены при сбоях.',group:'Модели'}
];
if(typeof modelTasks10!=='undefined'&&!modelTasks10.some(([key])=>key==='dispatch'))modelTasks10.push(['dispatch','Замены и анализ смен']);
const provider13=id=>providers13.find(p=>p.id===id);
const active13=id=>!!integr8[({slack:'connected',gmail:'gmail',openai:'llm',telegram:'telegram'})[id]];
const savedChecks13=new Map();
let saving13=false;
function brand13(id){
 const svg=(size,body)=>'<svg class="cnIcon13" viewBox="'+size+'" fill="none" aria-hidden="true" focusable="false">'+body+'</svg>';
 if(id==='telegram')return svg('0 0 32 32','<circle cx="16" cy="16" r="15" fill="#2AABEE"/><path fill="#fff" d="M7.5 15.3c5.6-2.46 9.38-4.06 11.31-4.87 4.84-2 5.54-2.29 5.3-.06-.31 2.83-1.16 7.6-1.79 10.52-.35 1.65-.62 3.3-2.16 2.57l-5.35-3.59c-1.61-.97-.14-1.94 1.15-3.1 2.1-1.9 4.39-4 4.38-4.27 0-.11-.09-.18-.2-.17-.3.03-2.57 1.53-6.86 4.47-.74.5-1.36.73-1.92.7-1.19-.05-2.86-.63-3.85-.94-.96-.28-1.08-.72-.01-1.26Z"/>');
 if(id==='gmail')return svg('0 0 32 32','<path fill="#4285F4" d="M2 26.1V8l6.3 4.8V28H4A2 2 0 0 1 2 26.1Z"/><path fill="#34A853" d="M30 26V8l-6.3 4.8V28H28a2 2 0 0 0 2-2Z"/><path fill="#EA4335" d="M7.8 5.6 16 11.7 24.2 5.6V13.4L16 19.5 7.8 13.4Z"/><path fill="#C5221F" d="M2 8a3.4 3.4 0 0 1 5.45-2.65l.85.63v7.8L2 9.1Z"/><path fill="#FBBC04" d="M30 8a3.4 3.4 0 0 0-5.45-2.65l-.85.63v7.8L30 9.1Z"/>');
 if(id==='slack')return svg('0 0 32 32',['#36c5f0','#2eb67d','#ecb22e','#e01e5a'].map((c,i)=>'<path fill="'+c+'" transform="rotate('+(90*i)+' 16 16)" d="M15.1 11.8A3.15 3.15 0 0 0 12 8.65H4.2a3.15 3.15 0 0 0 0 6.3H12a3.15 3.15 0 0 0 3.1-3.15Zm0-4.6H12a3.15 3.15 0 1 1 3.1-3.15Z"/>').join(''));
 return svg('-17 -17 34 34',Array.from({length:6},(_,i)=>'<path transform="rotate('+(i*60)+')" stroke="currentColor" stroke-width="2.05" stroke-linejoin="round" d="M-5.4 3.12v-10.7a7.5 7.5 0 0 1 14.8-1.7"/>').join(''));
}
function connSide13(){
 return navItem13('conn13Open','','grid-2x2','Все подключения',providers13.length,!f.provider)+
 navsection('providers13','Сервисы',providers13.map(p=>navItem13('conn13Open',p.id,{svg:brand13(p.id)},p.name,null,f.provider===p.id)).join(''))
}
function forgetCheck13(k){savedChecks13.delete(k)}
function connProblem13(id){
 const check=savedChecks13.get(id);if(check?.failed)return check.message;
 return (id==='gmail'?integr8.gmailError:id==='slack'?integr8.errors?.join(' · '):id==='telegram'?integr8.telegramError:integr8.modelError)||''
}
function dot13(text,state=''){return '<span class="cnState13 '+state+'"><i></i>'+esc(text)+'</span>'}
function connStatus13(id){
 if(integr8.available&&apiErr8)return dot13('Нет связи','warn');
 if(id==='gmail'&&integr8.gmailPending)return dot13('Ожидаем вход','pending');
 if(connProblem13(id))return dot13('Проверьте доступ','warn');
 return active13(id)?dot13('Подключено','ok'):dot13('Не подключено')
}
function connEnv13(id){
 if(typeof isTraining16==='function'&&isTraining16())return '<div class="cnEnv13"><div><b>Учебная база</b><p>В этом режиме внешние сервисы отключены. Для настройки перейдите в рабочую базу.</p></div>'+btn('training16Toggle','','Рабочая база','btn')+'</div>';
 if(integr8.available&&!apiErr8)return '';
 return '<div class="cnEnv13">'+ico('monitor-smartphone',17)+'<div><b>'+(integr8.available?'Связь с сервисом прервана':'Локальный запуск')+'</b>'+
 '<p>Для авторизации запустите '+(typeof navigator!=='undefined'&&/Win/.test(navigator.platform)?'Start.bat':'Start.command на Mac или Start.bat на Windows')+' из архива.</p></div>'+
 '<a class="btn" rel="noopener noreferrer" href="http://127.0.0.1:8868/#connections'+(id?'/'+id:'')+'">Открыть сервис '+ico('arrow-up-right',14)+'</a></div>'
}
function connOverview13(){
 const n=providers13.filter(p=>active13(p.id)).length;
 const set=providers13.filter(p=>!f.linked13||active13(p.id));
 return header('Подключения',providers13.length,null,'<div class="cnLocal13">'+(integr8.available&&!apiErr8?dot13('Сервис запущен','ok'):dot13(integr8.available?'Связь прервана':'Автономный режим'))+'</div>')+
 '<div class="bodyScroll cnScroll13"><section class="cnMain13"><div class="cnFilter13">'+
 [['','Все',providers13.length],['on','Подключённые',n]].map(([key,label,size])=>btn('conn13Filter',key,label+'<span class="ncount">'+size+'</span>','pill '+(key===(f.linked13||'')?'on':''),'','aria-pressed="'+(key===(f.linked13||''))+'"')).join('')+'</div>'+
 (set.length?'<div class="cnGrid13">'+set.map(p=>'<article class="cnCard13"><div class="cnTop13"><span class="cnBrand13">'+brand13(p.id)+'</span>'+connStatus13(p.id)+'</div><h2>'+p.name+'</h2><p>'+p.desc+'</p>'+
 '<div class="cnBottom13"><span>'+ico(p.icon,13)+p.auth+'</span>'+btn('conn13Open',p.id,(active13(p.id)?'Настройки':'Настроить')+ico('arrow-right',13),'btn cnAction13','Настроить '+p.name)+'</div></article>').join('')+'</div>':
 '<div class="cnEmpty13">'+ico('unplug',22)+'<h3>Нет активных подключений</h3>'+btn('conn13Filter','','Все сервисы','btn')+'</div>')+
 connEnv13('')+'</section></div>'
}
function connIntro13(p){
 return '<div class="cnIntro13"><span class="cnBrand13">'+brand13(p.id)+'</span><div><h2>'+p.name+'</h2><p>'+p.desc+'</p></div>'+connStatus13(p.id)+'</div>'
}
function connDoc13(link,name,summary,content){
 return '<details class="cnHelp13"><summary>'+ico('circle-help',14)+summary+ico('chevron-down',13)+'</summary><p>'+content+'</p><a href="'+link+'" target="_blank" rel="noopener noreferrer">'+name+ico('arrow-up-right',13)+'</a></details>'
}
function connNote13(id){
 const entry=savedChecks13.get(id),problem=connProblem13(id);
 const detail=problem||(entry?entry.message+' · '+new Date(entry.time*1000).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'');
 return '<p class="apiNote8 cnMessage13 '+(problem?'err':entry?'ok':'')+'" role="status" id="'+(id==='gmail'?'ctGNote10':'cnNote13')+'">'+esc(detail)+'</p>'
}
function connTest13(id){
 if(!active13(id))return '';
 const disconnect={gmail:'ct10Disconnect',slack:'ordGetDisconnect',openai:'ordGetNoModel',telegram:'conn13TgDisconnect'}[id];
 const desc=id==='gmail'?integr8.gmailEmail:id==='slack'?integr8.workspace:id==='telegram'?'@'+integr8.telegramBot:integr8.model;
 return '<div class="cnCheck13">'+ico('shield-check',16)+'<b class="clip">'+esc(desc||'Подключено')+'</b><div class="spacer"></div>'+
 btn('conn13Test',id,ico('refresh-cw',14)+'Проверить связь','btn','','title="Проверка сохранённых настроек"')+
 btn(disconnect,'','Отключить','txt cnDanger13')+'</div>'
}
function gmailSettings10(){
 const on=integr8.gmail,pending=integr8.gmailPending;
 const how=connDoc13('https://console.cloud.google.com/apis/credentials','Google Cloud','Как получить OAuth JSON','Включите Gmail API, настройте экран согласия и создайте OAuth-клиент типа Desktop app. Добавьте свой адрес в тестовые пользователи, если приложение в режиме тестирования. Скачайте JSON.');
 const upload='<div class="cnUpload13"><div>'+ico('file-json',17)+'<div><b>OAuth JSON</b><p>Файл настольного приложения Google Cloud</p></div></div><label class="btn violet fileLabel8">'+ico('paperclip',14)+'Выбрать файл<input type="file" accept=".json,application/json" aria-label="Файл OAuth Google" id="ctOAuthFile10" '+(integr8.available?'':'disabled')+'></label></div>';
 const authorize=(ctAuth10?'<a class="btn violet" href="'+esc(ctAuth10)+'" target="_blank" rel="noopener noreferrer">Войти через Google '+ico('arrow-up-right',14)+'</a>':'<span>Завершите вход в Google в открытой вкладке.</span>')+btn('ct10Disconnect','','Отменить вход','txt');
 return '<section id="gmailSettings10" data-state="'+esc(ctConnectionStamp10())+'">'+
 '<div class="cnSetTitle13"><h3>Вход через Google</h3><span>'+ico('lock-keyhole',13)+'Только чтение</span></div>'+
 (on?connTest13('gmail'):pending?'<div class="cnWait13">'+authorize+'</div>':upload)+connNote13('gmail')+
 '<p class="cnCaption13">Приложение ищет письма по запросу. В реестр попадут только договоры, которые вы выберете вручную.</p>'+(on?'':how)+'</section>'
}
function secretField13(label,key,id,example,max,enabled){
 return field(label,'<span class="cnSecret13">'+inp(key,'',active13(id)?'Оставьте пустым, чтобы сохранить текущий':example,
 'type="password" aria-label="'+esc(label)+'" id="secret13" autocomplete="new-password" maxlength="'+max+'" '+(active13(id)?'':'required ')+(enabled?'':'disabled ')+ 'spellcheck="false"')+
 ib('conn13Reveal','','eye','Показать ключ','',15,enabled?'':'disabled')+'</span>')
}
function saveBtn13(id,enabled){
 const label=active13(id)?'Проверить и сохранить':'Подключить '+provider13(id).name;
 return '<div class="cnSave13"><span>'+ico('lock-keyhole',13)+'Ключ действует до остановки сервиса</span><button class="btn violet" type="submit" '+(enabled?'':'disabled')+'>'+label+'</button></div>'
}
function slackSettings13(enabled){
 const active=integr8.connected;
 return '<section id="slack10"><div class="cnSetTitle13"><h3>Доступ к каналам</h3><span>'+ico('lock-keyhole',13)+'Только чтение</span></div>'+connTest13('slack')+
 (active?'<div class="cnSync13"><span id="ready8">'+readyLine8()+'</span>'+btn('ordGetSync','',ico('refresh-cw',13)+'Синхронизировать','txt')+'</div>':'')+
 '<form id="slackSetup8" autocomplete="off" class="cnForm13">'+secretField13('Bot User OAuth Token','token','slack','xoxb-…',512,enabled)+
 '<div class="cnPair13">'+field('ID каналов через запятую',inp('channels',integr8.channels.join(', '),'C0123456789, G0123456789','required maxlength="1200" spellcheck="false"'))+
 field('Дней истории',inp('days',integr8.days||7,'7','type="number" min="1" max="365" step="1" required'))+'</div>'+
 '<p class="cnCaption13">Синхронизация загружает сообщения из указанных каналов. Ответы в ветках и файлы пропускаются.</p>'+
 connDoc13('https://api.slack.com/apps','Slack Apps','Как получить токен и ID каналов','Добавьте боту право channels:history для публичных каналов и groups:history для закрытых. Установите приложение в рабочее пространство, пригласите бота в каналы и скопируйте их ID из сведений о канале.')+
 connNote13('slack')+saveBtn13('slack',enabled)+'</form></section>'
}
function modelSettings10(enabled){
 const model=integr8.model||'gpt-5.4-mini';
 const choose=(name,label,value,placeholder,required=false)=>field(label,inp(name,value,placeholder,'maxlength="160" autocomplete="off" spellcheck="false"'+(required?' required':'')));
 const tasks=modelTasks10.map(([key,label])=>choose('m_'+key,label,integr8.models?.[key]||'',model)).join('');
 return '<section id="models10"><div class="cnSetTitle13"><h3>Доступ к моделям</h3><span>'+ico('key-round',13)+'OpenAI API</span></div>'+connTest13('openai')+
 '<form id="modelSetup8" autocomplete="off" class="cnForm13">'+secretField13('Ключ OpenAI API','key','openai','sk-…',1024,enabled)+
 choose('model','Основная модель',model,'Идентификатор модели',true)+
 '<details class="cnAdvanced13"><summary>'+ico('sliders-horizontal',14)+'Модели по задачам'+ico('chevron-down',13)+'</summary>'+
 '<p>Пустые поля используют основную модель. Нужна поддержка структурированных ответов, а для профиля компании ещё и веб-поиска.</p><div class="cnModelGrid13">'+tasks+'</div>'+
 '<p>В планировании модель помогает выбрать замену из заранее проверенного резерва. Расписание и доступность операторов проверяет планировщик.</p></details>'+
 '<label class="cnAuto13"><input type="checkbox" role="switch" name="auto10" '+(integr8.auto10?'checked':'')+'><span><b>Автоматическое заполнение</b><small>Отправлять в OpenAI описания заказов и категории, названия и сайты компаний, а при открытии проверки заказа — сводку нагрузки и рисков без имён. Обработка брифов и договоров запускается вручную.</small></span></label>'+
 connDoc13('https://platform.openai.com/api-keys','Ключи OpenAI','Доступ и расходы','Выберите API-ключ проекта с доступом к нужным моделям. При подключении проверяется доступ к их описаниям без генерации. Рабочие запросы оплачиваются через ваш аккаунт OpenAI.')+
 connNote13('openai')+saveBtn13('openai',enabled)+'</form></section>'
}
function connectionStamp13(){
 return JSON.stringify([integr8.available,!!apiErr8,ctConnectionStamp10(),integr8.connected,integr8.workspace,integr8.channels,integr8.days,integr8.llm,integr8.model,integr8.models,integr8.errors,integr8.modelError,integr8.telegram,integr8.telegramBot,integr8.telegramPaired,integr8.telegramError])
}
function settingsView8(){
 const p=provider13(f.provider),enabled=!!integr8.available;
 const panel=p?'<div class="head">'+btn('conn13Open','',ico('chevron-left',15)+'Подключения','txt')+
 '<span class="cnSlash13">/</span><h1>'+p.name+'</h1></div>'+
 '<div class="bodyScroll cnScroll13"><div class="cnMain13 cnDetail13">'+connIntro13(p)+
 (p.id==='gmail'?gmailSettings10():p.id==='slack'?slackSettings13(enabled):p.id==='telegram'?telegramSettings15(enabled&&!apiErr8):modelSettings10(enabled))+
 connEnv13(p.id)+'</div></div>':connOverview13();
 return '<div id="cnView13" data-stamp="'+esc(connectionStamp13())+'">'+panel+'</div>'
}
function connChanged13(){
 const form=$('.cnForm13');
 return form&&$$('input',form).some(x=>x.type==='checkbox'?x.checked!==x.defaultChecked:x.value!==x.defaultValue)
}
function syncConnector13(){
 const node=$('#cnView13');
 if(view!=='connections'||!node||saving13||node.dataset.stamp===connectionStamp13()||fly||$('#confirm12'))return;
 if(connChanged13()||$('.cnForm13:focus-within'))return;
 const scroll=$('.cnScroll13')?.scrollTop||0;
 const opened=$$('details',node).map(d=>d.open);
 node.outerHTML=settingsView8();
 $$('#cnView13 details').forEach((d,i)=>{d.open=!!opened[i]});
 $('.cnScroll13').scrollTop=scroll
}
function connGuard13(a,k,el){
 if(view!=='connections'||(fly&&fly!=='popover'))return false;
 if(saving13){toast('Дождитесь завершения проверки');return true}
 if(['tools','conn13Reveal','conn13Test','conn13Reload','ordGetSync','dismiss','shell13Fold','ordGetDisconnect','ordGetNoModel'].includes(a))return false;
 if(!connChanged13())return false;
 if(fly==='popover')closeFloat();
 askInline('Закрыть настройки без сохранения? Введённые данные будут потеряны.','Не сохранять',()=>{$('.cnForm13')?.reset();act(a,k,el)});
 return true
}
function note13(el,msg,kind=''){
 if(!el)return;
 el.classList.toggle('err',kind==='err');el.classList.toggle('ok',kind==='ok');el.textContent=msg
}
async function connectSubmit8(form){
 if(!integr8.available||saving13||view!=='connections'||!localMode8())return;
 const result=$('.apiNote8',form);
 const slack=form.id==='slackSetup8',fields=new FormData(form),id=slack?'slack':'openai';
 const token=String(fields.get(slack?'token':'key')||'').trim();
 if(!token&&!active13(id))return note13(result,slack?'Введите токен бота.':'Введите ключ API.','err');
 const data=slack?{...(token?{token}:{keepToken:true}),channels:uniq(fields.get('channels').toUpperCase().split(/[\s,;]+/u).filter(Boolean)),days:+fields.get('days')}:
  {...(token?{key:token}:{keepKey:true}),model:fields.get('model').trim(),models:preferredModels10(fields),verify:true};
 if(!slack&&!data.model)return note13(result,'Укажите основную модель.','err');
 if(slack&&!data.channels.length)return note13(result,'Укажите ID хотя бы одного канала.','err');
 const disabled=$$('button,input',form).filter(b=>!b.disabled);
 saving13=true;disabled.forEach(b=>b.disabled=true);note13(result,'Проверяем доступ к '+(slack?'каналам Slack':'моделям OpenAI')+'…');
 try{
  const status=await api8(slack?'connect':'model',data);
  if(!(slack?status.connected:status.llm))throw Error('Сервис не подтвердил доступ.');
  Object.assign(integr8,status);statusStamp8='';apiErr8='';
  savedChecks13.set(id,{message:slack?'Доступ к каналам подтверждён':'Доступ к моделям подтверждён',time:Date.now()/1000});
  if(slack){messages8=[];page8=0}else{integr8.auto10=fields.has('auto10');try{sessionStorage.setItem('egox.auto10',integr8.auto10?'1':'0')}catch{}}
  form.reset();
  if(form.isConnected){render();toast('Настройки сохранены')}
 }catch(e){note13(result,e.message,'err')}
 finally{saving13=false;disabled.forEach(b=>b.disabled=false)}
}
async function connectorAct13(a,k,el){
 if(a.startsWith('conn13Tg'))return telegramAct15(a,k,el);
 if(a==='conn13Open')return go('connections',{provider:k});
 if(a==='conn13Filter')return go('connections',{linked13:k});
 if(a==='conn13Reveal'){
  const input=$('#secret13');if(!input||input.disabled)return;
  const visible=input.type==='password';input.type=visible?'text':'password';
  el.innerHTML=ico(visible?'eye-off':'eye',15);
  el.title=visible?'Скрыть ключ':'Показать ключ';el.setAttribute('aria-label',el.title);return
 }
 if(a==='conn13Reload'){
  if(!localMode8()){toast('Для проверки запустите сервис из архива');return}
  if(busy8||saving13)return;
  el.disabled=true;await refreshIntegrations8(true);el.disabled=false;
  toast(integr8.available&&!apiErr8?'Статусы обновлены':'Сервис недоступен');return
 }
 if(a!=='conn13Test'||!active13(k)||saving13||!integr8.available)return;
 const note=$('#cnView13 .apiNote8');
 if(connChanged13())return note13(note,'Сохраните изменения для проверки новых настроек.');
 saving13=true;el.disabled=true;note13(note,'Проверяем связь…');
 try{
  const res=await api8('check',{provider:k});
  if(!res.ok||res.provider!==k)throw Error('Ответ сервиса не подтверждает подключение.');
  const {provider,ok,message,checkedAt,...status}=res;
  savedChecks13.set(k,{message,time:checkedAt});Object.assign(integr8,status);apiErr8='';
  note13(note,message,'ok')
 }catch(e){
  savedChecks13.set(k,{message:e.message,failed:true});note13(note,e.message,'err');
  await refreshIntegrations8(true)
 }finally{
  el.disabled=false;saving13=false;
  if(el.isConnected&&view==='connections'){
   const label=$('.cnIntro13 .cnState13');if(label)label.outerHTML=connStatus13(k);
   if(!connChanged13()&&!fly)syncConnector13()
  }
 }
}
document.addEventListener('input',e=>{
 if(e.target.name==='model'&&e.target.form?.id==='modelSetup8')for(const input of $$('.cnModelGrid13 input'))input.placeholder=e.target.value;
});

