// Nothing from the finance API is written to browser storage or the parent frame.
const $=s=>document.querySelector(s), el=$('#app'), modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=k=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(C.icons[k]||C.icons.list)+'</svg>';
const visualPrefs27=()=>window.parent===window?'<button type="button" data-appearance27 class="ghost" title="Настройки интерфейса" aria-label="Настройки интерфейса">'+ic('settings')+'</button>':'';
const title={overview:'Обзор',morning:'Выплаты сегодня',sites:'Локации',risks:'Риски',debts:'Кому сколько',calendar:'Календарь',week:'План на неделю',cash:'Касса Тимура',invoices:'Инвойсы и акты',payroll:'Зарплаты и KPI',ledger:'Операции',bank:'Сверка KDB',unassigned:'Неразнесённые',economics:'Заказы',budget:'План и факт',forecast:'Прогноз',chat:'Помощник',data:'Исходные данные',queue:'Подтверждения',settings:'Правила учёта'};
const nav=[['','overview:layers','calendar:calendar-days','debts:coins','queue:inbox','chat:message-circle'],['Поле','morning:banknote','sites:map-pin','risks:triangle-alert','week:calendar-clock','cash:wallet'],['Учёт','ledger:arrow-right-left','unassigned:circle-dashed','bank:scale','invoices:receipt-text','payroll:users-round'],['Экономика','economics:package','budget:chart-no-axes-combined','forecast:activity'],['','data:database','settings:sliders-horizontal']];
const pages=['week','sites','sites','sites','budget','economics'],metricLabels=['Снять на неделю','Мы должны точкам','Переплачено','Деньги под риском','Остаток бюджета','Себестоимость часа'];
const hints={bank:'Добавьте счёт с начальным остатком и загрузите выписку KDB. Сверка ведётся в валюте счёта.',sites:'Добавьте точку, затем свяжите карты по номеру и дню. Новым устройствам нужна отдельная норма ГБ/ч.',morning:'По вчерашним картам, с учётом долга, переплаты и стопов.',cash:'Выдачи, расходы и отчёты за текущую неделю.',week:'Среда — вторник. По умолчанию показана следующая неделя.',economics:'Для расчёта нужны условия SOW, решения Encord и подтверждённые расходы.',invoices:'Сформируйте счёт по принятым эпизодам или акт для старшего точки.',payroll:'Перенесите команду и фактические KPI из HR. Укажите условия премирования в карточке сотрудника.',unassigned:'Выберите похожее назначение и откройте операцию для проверки.',forecast:'Сравните базовый прогноз с изменениями в работе команды.',budget:'Загрузите смету или добавьте лимиты по статьям.',ledger:'Проводки появятся после проверки и подтверждения Амалем.',calendar:'Добавьте регулярные и разовые платежи. Оплата создаёт черновик операции.',debts:'Добавьте обязательства с датой, получателем и направлением платежа.',risks:'Понадобятся данные карт, отчёты и решения Encord.'};
const pagesFor={ledger:'tx',bank:'accounts',cash:'requests',sites:'sites',week:'plans',calendar:'calendar',payroll:'payroll',economics:'orders',debts:'debts',budget:'budgets',settings:'settings',morning:'cards'};
let token='',S,tab='overview',table='tx',q={},source=Object.create(null),F,owner,selected=[],toastTimer,question='',answers=[],live=!C.offline,filterText='',draftFiles={},busy=false;
const execRoute28=live&&typeof location!=='undefined'&&location.hash==='#executive';
let execDays28=30,execOffset28=0,execTimer28;
const btn=(name,text,k='',cls='',ico='')=>'<button type="button" data-do="'+name+'" data-k="'+esc(k)+'" class="'+cls+'">'+(ico?ic(ico):'')+esc(text)+'</button>';
const get=i=>selected[Number(i)], keep=v=>selected.push(v)-1, setText=(s,v)=>{if($(s))$(s).textContent=v};
const opts=(xs,v,empty='')=>(empty?'<option value="">'+esc(empty)+'</option>':'')+Object.entries(xs).map(([k,x])=>'<option value="'+esc(k)+'"'+(String(v)===k?' selected':'')+'>'+esc(x)+'</option>').join('');
const nf=(v,d=2)=>v==null||v===''?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:d,minimumFractionDigits:d});
const day=v=>/^\d{4}-\d\d-\d\d$/.test(v)?v.split('-').reverse().join('.'):v;
const usd=v=>v==null||v===''?'—':nf(v)+' $';
const uz=v=>v==null||v===''||!(Number(S.config.rate)>0)||!Number.isFinite(Number(v)*Number(S.config.rate))?'Нет данных':nf(Number(v)*Number(S.config.rate),0)+' сум';
const rows=t=>S.data[t]||[];
const label=(t,k,x)=>F.options[t+'.'+k]?.[x]||F.options[k]?.[x]||day(x);
const kv=(k,v)=>'<div class="pair"><small>'+esc(k)+'</small><span>'+esc(v??'—')+'</span></div>';
const tip=s=>'<div class="note">'+ic('info')+'<span>'+esc(s)+'</span></div>';
const note=(s,action='')=>'<div class="note">'+ic('circle-alert')+'<span>'+esc(s)+'</span>'+action+'</div>';
const empty=s=>'<div class="empty">'+esc(s)+'</div>';
const card=(h,body,sub='',action='')=>'<section class="card"><div class="cardhead"><div class="flex"><h2>'+esc(h)+'</h2><span class="space"></span>'+action+'</div>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+body+'</section>';
function toast(s){clearTimeout(toastTimer);$('#notice').hidden=false;setText('#notice',s);toastTimer=setTimeout(()=>$('#notice').hidden=true,5000)}
function failure(e){const box=modal.open?$('#modal .error'):$('.start .error');if(box){box.textContent=e.message;box.scrollIntoView({block:'nearest'})}else toast(e.message)}
function box(title,html){
 modal.innerHTML='<div class="head"><h2>'+esc(title)+'</h2><div class="space"></div>'+btn('close','Закрыть','','ghost','x')+'</div><div class="inner">'+html+'<div class="error" role="alert"></div></div>';
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function reset(){
 if(execTimer28){clearTimeout(execTimer28);execTimer28=null}
 execDays28=30;execOffset28=0;
 token='';S=null;source=Object.create(null);F=null;edit=null;batch={};load={};printSections=[];dateRow=null;selectedStage=null;owner=false;q={};answers=[];question='';selected=[];draftFiles={};filterText='';tab='overview';table='tx';modal.close();modal.innerHTML='';$('#print').textContent='';$('#notice').hidden=true}
function enter(){
 reset();
 el.innerHTML='<form class="start" id="login">'+C.logo+visualPrefs27()+'<div><h1>'+(execRoute28?'Финансовая аналитика':'Деньги')+'</h1><p class="subtitle">'+(execRoute28?'Доступ только для владельцев EGOX':'Финансовый модуль EGOX')+'</p></div><label>Личный ключ<input type="password" name="key" required autocomplete="off" placeholder="Введите ключ доступа"></label><button class="primary">'+(execRoute28?'Открыть аналитику':'Открыть модуль')+'</button><div class="error" role="alert"></div><small>Роль определяется по ключу. При локальном запуске путь к файлу ключей указан в терминале. Запросите у администратора только свой ключ.</small></form>'
}
function preview(){
 const p=Object.fromEntries(Object.keys(hints).map(k=>[k,[]]));
 S={forms:C.forms,config:C.settings,data:{},role:'preview',store:'Просмотр HTML',user:'Без подключения',pages:p,history:[],pending:[],received:[],today:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tashkent'}).format(new Date()),metrics:metricLabels.map((name,i)=>({name,value:null,page:pages[i]}))};
 F=S.forms;owner=true;paint()
}
async function api(op,args={}){
 if(!live)throw Error('Распакуйте ZIP и запустите локальный сервер для работы с данными.');
 const r=await fetch('/api/money',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-EGOX':'orders-v2','X-Money-Session':token},body:JSON.stringify({op,q,...args})});
 const data=await r.json();if(!r.ok){if(r.status===403&&token&&(op==='list'||op==='executive')){
  enter();if(execRoute28)throw Error('Сеанс завершён. Войдите снова.')
 }throw Error(data.error||'Сервер недоступен.')}return data
}
function indexSources(data){
 S=data;owner=['amal','islam'].includes(S.role);F=S.forms;
 source=Object.create(null);for(const t of Object.keys(S.data))for(const row of rows(t))if(row.id)source[row.id]={t,row};
}
async function loadExecutive28(days=execDays28,offset=execOffset28){
 if(!execRoute28||!owner||!token)return;
 const session=token;
 const model=await api('executive',{days,offset});
 if(!token||session!==token)return;
 const html=executive28.render(model);
 const tool=(name,label,icon,disabled=false)=>'<button type="button" class="ghost" data-do="'+name+'" title="'+label+'" aria-label="'+label+'"'+(disabled?' disabled':'')+'>'+ic(icon)+'</button>';
 const limits=[7,30,90,365].map(n=>'<button type="button" data-do="exec-days" data-k="'+n+'" aria-pressed="'+(n===days)+'" class="'+(n===days?'sel':'ghost')+'">'+n+' дн.</button>').join('');
 const dates=tool('exec-prev','Предыдущий период','chevron-left',offset>=99)+'<small>'+esc(day(model.from))+' – '+esc(day(model.to))+'</small>'+tool('exec-next','Следующий период','chevron-right',offset===0);
 execDays28=days;execOffset28=offset;S=null;F=null;source=Object.create(null);selected=[];
 el.innerHTML='<main style="grid-column:1/-1;height:100dvh;min-height:0"><div class="head" style="flex-wrap:wrap">'+
  '<h1 class="desktop">Финансовая аналитика</h1><span class="space desktop"></span><div class="flex" style="gap:2px">'+dates+'</div>'+
  '<div class="seg" style="gap:2px">'+limits+'</div>'+tool('reload','Обновить данные','refresh-cw')+
  btn('out','Выйти','','ghost')+'</div><div class="scroll"><div id="exec-report" style="max-width:1400px;margin:auto">'+html+'</div></div></main>';
 const container=$('#exec-report');
 // Fetch originals on demand. A finished session can never repopulate this frame.
 executive28.bind(container,(label,refs)=>run(async()=>{
  if(session!==token||!owner)return;
  if(!S&&refs?.length){
   const data=await api('list');
   if(session!==token||!owner||!['amal','islam'].includes(data.role))return;
   indexSources(data)
  }
  if(session===token&&owner)proof({[label]:'',refs})
 }),model)
}
async function reload(){
 if(!live){paint();return}
 if(execRoute28)return loadExecutive28();
 indexSources(await api('list'));
 if(!F.fields[table])table=Object.keys(F.fields)[0];
 answers=[];question='';paint()
}
function navigate(k){
 tab=k;filterText='';paint();$('.scroll').scrollTop=0
}
function allowed(k){return !!S.pages[k]||['overview','data','queue','chat'].includes(k)||k==='settings'&&F.fields.settings}
function paint(){
 selected=[];
 const menu=nav.map(([name,...items])=>{
  const body=items.map(x=>x.split(':')).filter(([k])=>allowed(k)).map(([k,i])=>btn('nav',title[k]+(k==='queue'&&queueCount()?' · '+queueCount():''),k,tab===k?'sel':'',i)).join('');
  return body?'<div class="group">'+esc(name)+'</div>'+body:''
 }).join('');
 el.innerHTML='<aside><h2>'+C.logo+'Деньги<span class="space"></span>'+btn('menu','','','mobile ghost','x')+'</h2>'+menu+'<div class="space"></div><div class="scope"><b>'+esc(S.user)+'</b><p class="small">'+esc(S.store)+'</p>'+(live?btn('out','Выйти','','ghost','log-out'):'')+'</div></aside><main><div class="head">'+btn('menu','','','mobile ghost','list')+'<h1>'+esc(title[tab])+'</h1><span class="space"></span><small class="desktop">'+esc(day(S.today))+' · Ташкент</small>'+visualPrefs27()+(live?btn('reload','','','ghost','refresh-cw'):'')+(F.fields.tx?btn('edit','Операция','tx','primary','plus'):btn('edit','Заявка','requests','primary','plus'))+'</div><div class="metrics" style="--cols:'+S.metrics.length+'">'+S.metrics.map((m,i)=>'<button type="button" class="metric" data-do="metric" data-k="'+i+'" title="'+esc(m.name+' · '+usd(m.value)+' · '+uz(m.value))+'"><small>'+esc(m.name)+'</small><b>'+usd(m.value)+'</b><em>'+uz(m.value)+'</em></button>').join('')+'</div><div class="scroll"><div class="content">'+(!live?note('Просмотр без данных. Для входа и сохранения запустите Start.command или Start.bat из ZIP.'):'')+content()+'</div></div></main>'
}
const queueCount=()=>S.pending.length+S.received.length;
const colors=['#8e97ed','#6ebda9','#c9a16d','#9b7cbe','#789ec1','#c48380','#96ba77','#c08cab'];
const color=i=>colors[i%colors.length];
function graph(section){
 const a=section.rows,series=section.series||[];if(!a?.length||!section.chart||!series.length)return '';
 const name=r=>String(Object.values(r)[0]??'');
 const valid=(r,k)=>r[k]!=null&&r[k]!==''&&Number.isFinite(Number(r[k]));
 const leg=(i,text)=>'<span class="key"><i class="dot" style="background:'+color(i)+'"></i>'+esc(text)+'</span>';
 const go=r=>' data-do="proof" data-k="'+keep(r)+'"';
 if(!a.some(r=>series.some(k=>valid(r,k))))return '';
 if(section.chart==='donut'){
  const k=series[0],parts=a.filter(r=>Number(r[k])>0),sum=parts.reduce((n,r)=>n+Number(r[k]),0);if(!sum)return '';
  let offset=0;
  const arcs=parts.map((r,i)=>{let pct=Number(r[k])*100/sum;offset+=pct;return '<circle'+go(r)+' cx="56" cy="56" r="43" pathLength="100" stroke="'+color(i)+'" stroke-width="14" fill="none" transform="rotate(-90 56 56)" stroke-dasharray="'+pct+' '+(100-pct)+'" stroke-dashoffset="'+(pct-offset)+'"><title>'+esc(name(r))+' · '+nf(r[k])+'</title></circle>'}).join('');
  return '<div class="ring chart"><svg viewBox="0 0 112 112">'+arcs+'</svg><div>'+parts.map((r,i)=>'<button class="ghost"'+go(r)+'>'+leg(i,name(r))+'<span class="space"></span>'+nf(r[k])+'</button>').join('')+'</div></div>'
 }
 const stack=section.chart==='stack',line=k=>section.chart==='line'||section.line===k;
 const values=[0,...a.flatMap(r=>series.filter(k=>valid(r,k)).map(k=>Number(r[k])))];
 if(stack)values.push(...a.map(r=>series.reduce((n,k)=>!line(k)&&valid(r,k)?n+Math.max(0,Number(r[k])):n,0)));
 const hi=Math.max(...values),lo=Math.min(...values),h=132,band=590/a.length,y=n=>12+h*(hi-n)/(hi-lo||1),dx=i=>56+band*(i+.5);
 const bars=series.filter(k=>!line(k)),w=Math.max(.2,band*.68/(stack?1:(bars.length||1)));
 let out=[lo,(lo+hi)/2,hi].filter((n,i,b)=>b.indexOf(n)===i).map(n=>'<path d="M52 '+y(n)+'H650" stroke="#303034"/><text x="47" y="'+(y(n)+4)+'" text-anchor="end">'+esc(n.toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1}))+'</text>').join('');
 a.forEach((r,i)=>{
  let offset=0;
  bars.forEach((k,j)=>{
   if(!valid(r,k))return;
   const n=Number(r[k]),x=dx(i)-band*.34+(stack?0:j*w),pos=stack?offset:0;
   out+='<rect'+go(r)+' x="'+x+'" y="'+Math.min(y(pos+n),y(pos))+'" width="'+Math.min(58,w*.94)+'" height="'+Math.abs(y(pos+n)-y(pos))+'" rx="1" fill="'+color(series.indexOf(k))+'"><title>'+esc(name(r)+' · '+k+' · '+nf(n))+'</title></rect>';
   if(stack)offset+=n
  });
  if(i%Math.ceil(a.length/5)===0)out+='<text x="'+dx(i)+'" y="166" text-anchor="middle">'+esc(name(r).slice(0,15))+'</text>'
 });
 series.forEach((k,j)=>{
  if(!line(k))return;
  let path='',dots='',move=true;
  a.forEach((r,i)=>{if(!valid(r,k)){move=true;return}
   const x=dx(i),yy=y(Number(r[k]));
   path+=(move?'M':'L')+x+','+yy;move=false;
   dots+='<circle'+go(r)+' cx="'+x+'" cy="'+yy+'" r="'+(a.length>45?2:4)+'" fill="'+color(j)+'"><title>'+esc(name(r)+' · '+k+' · '+nf(r[k]))+'</title></circle>'
  });out+='<path d="'+path+'" stroke="'+color(j)+'" stroke-width="2" fill="none"/>'+dots
 });
 return '<div class="chart"><svg class="graph" viewBox="0 0 670 177" font-size="11" fill="#aaaab0">'+out+'</svg><div class="legend">'+series.map((k,i)=>leg(i,k)).join('')+'</div></div>'
}
function values(r){return Object.entries(r).filter(([k])=>!['refs','level'].includes(k)).map(([k,v])=>'<div><small>'+esc(k)+'</small>'+(k.includes('$')&&v!=null&&v!==''&&Number.isFinite(+v)?usd(v)+'<small>'+uz(v)+'</small>':esc(day(v??'—')) )+'</div>').join('')}
function line(r,actions=''){
 let i=keep(r);
 return '<div class="line hot '+(r.level==='red'?'redline':r.level==='yellow'?'yellowline':'')+'" data-do="proof" data-k="'+i+'"><div class="row">'+values(r)+'</div><div class="actions">'+actions+btn('proof','',i,'ghost','chevron-right')+'</div></div>'
}
function actionFor(r){
 const x=source[r.refs?.[0]];if(!x||!owner)return '';
 const k=keep(r),id=x.row.id;
 if(tab==='calendar'&&x.t==='calendar')return btn('pay','Оплачено',k)+btn('postpone','Перенести',k,'ghost')+btn('skip','Не плачу',k,'ghost');
 if(tab==='bank'&&x.t==='bank'&&!rows('tx').some(t=>[t.bankId,t.toBankId].includes(id)))return btn('bank','Сверить',id);
 if(tab==='invoices'&&x.t==='invoices')return btn('invoicePrint','Печать',id,'ghost','printer');
 if(tab==='unassigned'&&x.t==='tx')return btn('record','Разнести',id);
 if(tab==='calendar'&&['debts','payroll'].includes(x.t))return btn('pay','Оплачено',k);
 return ''
}
function section(s,i=0,print=false){
 const a=s.rows||[],chart=print?'':graph(s);
 const entries=(print?a:a.slice(0,55)).map(r=>line(r,print?'':actionFor(r))).join('');
 const extra=a.length>55&&!print?btn('allRows','Все строки · '+a.length,keep(s),'ghost'):'';
 const inner=chart?chart+'<details><summary>Строки расчёта · '+a.length+'</summary>'+entries+extra+'</details>':entries+extra;
 return card(s.title,inner||empty('Нет данных'),s.hint,s.draft&&owner?btn('prefill','Проверить операцию',keep(s.draft),'','pencil'):'')
}
function recordName(t,r){return [r.number||r.name||r.episode||r.card||r.person||r.location||r.category||r.ref||r.note||r.account||F.names[t],day(r.date||r.month||''),r.amount?r.amount+' '+r.currency:'',r.delta?r.delta+' '+r.currency:''].filter(Boolean).join(' · ')}
function proof(r){
 const refs=[...new Set(r.refs||[])].filter(id=>source[id]);
 box('Основание расчёта','<div class="row">'+values(r)+'</div><br>'+(!refs.length?tip('Для этого показателя пока нет доступных первичных строк.'):refs.map(id=>{
  const {t,row}=source[id];
  return '<div class="line"><div><small>'+esc(F.names[t])+'</small><p>'+esc(recordName(t,row))+'</p><small>'+esc(row.source||row.note||id)+'</small></div>'+btn('record','Открыть',id,'ghost','chevron-right')+'</div>'
 }).join('')))
}
function overview(){
 const quick=owner?btn('edit','Заказ','orders','','plus')+btn('edit','Счёт','accounts','','plus')+btn('import','Выписка KDB','bank','','file-spreadsheet')+btn('import','Карты','cards','','download')+btn('import','Encord','episodes','','download'):btn('nav',S.role==='timur'?'Касса Тимура':'Операции',S.role==='timur'?'cash':'ledger');
 const tiles=[['calendar','Календарь','Сегодня и ближайшие платежи','calendar-days'],['morning','Выплаты точкам','Авансы по вчерашним картам','map-pin'],['week','План на неделю','Сумма к снятию и смета','wallet'],['risks','Что проверить','Брак, переплаты и задержки','triangle-alert'],['bank','Банк и учёт','Построчная сверка с KDB','scale'],['forecast','Кассовый разрыв','Остатки и прогноз поступлений','activity']];
 return (queueCount()?note('Ожидают проверки · '+queueCount(),btn('nav','Проверить','queue','ghost accent','arrow-right')):'')+
 '<div class="title"><h2>Сводка на '+day(S.today)+'</h2><span class="space"></span><small>'+(live?'Курс покупки · '+nf(S.config.rate,0)+' сум за $':'')+'</small></div><div class="tools">'+quick+'</div>'+
 '<div class="grid">'+tiles.filter(([k])=>allowed(k)).map(([k,h,l,icon])=>{
 const block=S.pages[k]?.find(s=>s.rows?.length&&s.rows.some(r=>r.refs?.length));
 const body=block?'<div class="proof">'+esc(block.title)+'</div>'+block.rows.slice(0,2).map(r=>line(Object.fromEntries(Object.entries(r).filter(([key],i)=>i<3||['refs','level'].includes(key))))).join(''):empty(hints[k]||'Пока нет данных.');
 return card(h,body,l,btn('nav','',k,'ghost',icon))
 }).join('')+'</div><br>'+(!Object.keys(source).length&&owner?tip('Начните со счёта и заказа. Внесите начальный остаток из KDB и ставку из SOW. Каждую запись можно проверить до подтверждения.'):'')
}
function content(){
 if(tab==='overview')return overview();
 if(tab==='data')return dataView();
 if(tab==='chat')return assistant();
 if(tab==='queue')return queue();
 if(tab==='settings'){
  const choices=F.fields.settings.filter(k=>!['signature','stamp'].includes(k));
  return card('Правила расчёта','<div class="inner">'+choices.map(k=>kv(F.labels[k],S.config[k]??'—')).join('')+'</div>','Изменение правил требует подтверждения Амаля. Перед расчётом проверьте курс покупки у Отабека.',btn('edit','Изменить','settings','','pencil'))+
  (owner?card('Финансовый бот',tip(S.bot?.error||(S.bot?.running?'Подключён':S.bot?.enabled?'Подключается':'Не подключён'))):'')
 }
 let t=pagesFor[tab],add=(k,name)=>F.fields[k]?btn('edit',name,k,'','plus'):'';
 let controls=t?add(t,tab==='calendar'?'Платёж':F.names[t]):'';
 if(tab==='invoices'&&owner)controls+=btn('inv','По принятым часам','','','file-plus-2')+btn('act','Акт точки','','','file-check-2')+add('invoices','Предоплата');
 if(tab==='economics')controls+=add('allocations','Доли расходов');
 if(tab==='forecast')controls+=btn('scenario','Что если','','','sliders-horizontal')+(q.scenario?btn('resetScenario','Сбросить','','ghost'):'');
 if(tab==='bank')controls+=btn('import','Выписка','bank','','download');
 if(tab==='budget')controls+=btn('import','50K Final Expenses','budgets','','file-spreadsheet');
 if(tab==='sites'&&owner)controls+=add('cards','Карта')+btn('import','Загрузки','cards')+btn('import','Encord','episodes');
 if(['payroll','week'].includes(tab)&&owner)controls+=btn('sync',tab==='payroll'?'Из HR':'Из плана поля',t,'','arrow-right-left');
 if(['economics','budget','forecast'].includes(tab)){
  const orders=Object.fromEntries(rows('orders').map(o=>[o.name,o.name]));
  controls+='<select id="order" aria-label="Выберите заказ">'+opts(orders,q.order,'Все заказы')+'</select>'
 }
 if(['budget','economics','payroll'].includes(tab))controls+='<label>Месяц<input id="month" type="month" value="'+esc(q.month||(tab==='payroll'?S.today.slice(0,7):''))+'"></label>';
 if(['week','cash'].includes(tab))controls+='<label>Дата недели<input id="week" type="date" value="'+esc(q.week||'')+'"></label>';
 const tools='<div class="tools">'+controls+'<span class="space"></span>'+btn('export','Excel','','ghost','file-spreadsheet')+btn('pdf','PDF','','ghost','printer')+'</div>';
 let blocks=S.pages[tab]||[];
 return tools+(hints[tab]?tip(hints[tab]):'')+(blocks.length?blocks.map((s,i)=>section(s,i)).join(''):empty('Пока нет доступных данных.'))
}
function queue(){
 const pending=S.pending.map(p=>'<div class="line"><div>'+esc(p.reason)+'<p>Версия '+p.rev+' · '+(p.rev===S.rev?'На проверке':'Обновите черновик')+'</p></div><div class="actions">'+(S.role==='amal'?btn('review','Проверить',p.token):'')+btn('reject',S.role==='amal'?'Отклонить':'Отозвать',p.token,'ghost')+'</div></div>').join('');
 const cards=S.received.map(p=>'<div class="line"><div>'+esc(recordName('cards',p.row))+'<p>'+esc([p.row.location,p.row.operator,p.row.gb+' ГБ'].join(' · '))+'</p></div>'+(S.role==='amal'?btn('incoming','Проверить',keep(p))+btn('dismiss','Отклонить',p.key,'ghost'):'')+'</div>').join('');
 return card('Ожидают подтверждения',pending||empty('Все заявки разобраны.'),'Черновики доступны один час, пока запущен сервер. После изменения версии их нужно проверить заново.')+(owner?card('Карты из полевого бота',cards||empty('Нет новых карт.'),'Команда /card в личном чате с ботом.')+card('Подтверждённые изменения',S.history.map(([v,date,by,n])=>'<div class="line"><div>'+esc(n)+'<p>Версия '+esc(v)+' · '+esc(date)+' · Амаль</p></div></div>').join('')||empty('Журнал пока пуст.')):'')
}
function dataView(){
 const optsData=Object.fromEntries(Object.keys(F.fields).filter(t=>t!=='settings').map(t=>[t,F.names[t]+' · '+rows(t).length]));
 if(!optsData[table])table=Object.keys(optsData)[0];
 return '<div class="tools"><select id="table" aria-label="Реестр">'+opts(optsData,table)+'</select><input id="find" value="'+esc(filterText)+'" placeholder="Поиск по строкам…"><span class="space"></span>'+
 (table!=='bank'?btn('edit','Добавить',table,'','plus'):'')+(owner&&['cards','episodes','plans','requests','sites','bank','budgets','payroll'].includes(table)?btn('import','Импорт',table,'','download'):'')+'</div><div id="records">'+records()+'</div>'
}
function records(){
 const list=rows(table).filter(r=>Object.values(r).join(' ').toLowerCase().includes(filterText.toLowerCase())).reverse();
 return card(F.names[table]+' · '+list.length,list.slice(0,400).map(r=>'<div class="line hot" data-do="record" data-k="'+esc(r.id)+'"><div><b>'+esc(recordName(table,r))+'</b><p>'+esc([r.order,r.location,r.category,r.tag&&F.options.tag[r.tag],r.status&&label(table,'status',r.status),r.note,r.source].filter(Boolean).join(' · '))+'</p></div>'+btn('record','',r.id,'ghost','chevron-right')+'</div>').join('')||empty('Нет строк.'),list.length>400?'Показаны последние 400. Уточните поиск.':'')
}
function viewRow(id){
 const {t,row}=source[id];
 let actions=owner&&t!=='bank'?btn('modify','Изменить',id,'','pencil'):'';
 if(t==='bank'&&owner)actions+=btn('bank','Подготовить операцию',id);
 if(t==='invoices')actions+=btn('invoicePrint','Печать',id,'','printer')+btn('invoicePay','Поступление',id);
 if(t==='requests'&&owner&&row.kind==='report'&&!row.txId)actions+=btn('attach','Связать с операцией',id);
 if(execRoute28)actions='';
 const detail=Object.entries(row).filter(([k])=>k!=='id').map(([k,v])=>'<div class="pair"><small>'+esc(F.labels[k]||k)+'</small><span>'+(['signature','stamp'].includes(k)?'Прикреплено':source[v]&&F.links[k]?btn('record',recordName(source[v].t,source[v].row),v):esc(label(t,k,v)))+'</span></div>').join('');
 box(F.names[t],'<div class="small">'+esc(id)+'</div>'+detail+'<div class="foot">'+actions+'</div>')
}
const prompts=['Сколько ушло на бензин по 50k в декабре?','Кому из точек переплатили?','Расходы Самарканда по неделям графиком','Себестоимость часа по Sieve'];
function assistant(){
 return '<form id="ask" class="moneyAsk"><textarea required name="question" placeholder="Спросите о деньгах и источниках…">'+esc(question)+'</textarea><button class="primary">Спросить</button></form><div class="tools">'+(owner?prompts:['Кому из точек переплатили?','Что к оплате сегодня?']).map(s=>btn('prompt',s,s,'ghost')).join('')+'</div>'+
 (answers.length?'<div class="tools">'+btn('export','Excel')+btn('pdf','PDF')+'</div>'+answers.map(s=>section(s)).join(''):tip('Поиск по документам вашей роли. Откройте строку ответа, чтобы посмотреть источники.'))
}
function suggestions(t,k){
 const take=(typ,key)=>rows(typ).map(r=>r[key]);
 const names=[...take('orders','name'),...F.targets];
 const a=({account:take('accounts','name'),toAccount:take('accounts','name'),order:names,name:t==='orders'?names:[],category:[...F.articles,...take('budgets','category'),...take('tx','category')],person:[...take('payroll','person'),...take('tx','person')],location:[...take('sites','location'),...take('cards','location')],agent:take('sites','agent'),operator:take('cards','operator')})[k]||[];
 return [...new Set(a.filter(Boolean))]
}
function field(t,k,v='',name='',req=false,options=null){
 const id='f_'+k,required=req||F.required[t]?.split(' ').includes(k),text=name||F.labels[k]||k;
 let opt=options||F.options[t+'.'+k]||F.options[k],wide=['note','details','source','category'].includes(k);
 let html='',attr=' name="'+k+'"'+(required?' required':'');
 if(F.links[k])opt=Object.fromEntries(rows(F.links[k]).map(r=>[r.id,recordName(F.links[k],r)+' · '+r.id.slice(-5)]));
 if(['signature','stamp'].includes(k))html='<input type="file" accept="image/png" data-sign="'+k+'">'+(v?'<span>Есть файл · '+btn('removeSign','Убрать',k,'ghost')+'</span>':'');
 else if(opt)html='<select'+attr+'>'+opts(opt,v,'Выберите')+'</select>';
 else if(['details','note'].includes(k))html='<textarea'+attr+'>'+esc(v)+'</textarea>';
 else{
  const type=F.dates.includes(k)||k==='until'?'date':k==='month'?'month':'text',list=suggestions(t,k);
  html='<input'+attr+' type="'+type+'" value="'+esc(v)+'"'+(F.numbers.includes(k)?' inputmode="decimal"':'')+(list.length?' list="'+id+'"':'')+'>'+
   (list.length?'<datalist id="'+id+'">'+list.map(s=>'<option value="'+esc(s)+'"></option>').join('')+'</datalist>':'')
 }
 return '<label class="'+(wide?'full':'')+'" data-field="'+k+'">'+esc(text)+(required?' *':'')+html+'</label>'
}
let edit=null;
function form(id,body,ok='Проверить изменения'){
 return '<form id="'+id+'"><div class="form">'+body+'</div><div class="foot">'+btn('close','Отмена','','ghost')+'<button class="primary">'+esc(ok)+'</button></div></form>'
}
function editRow(t,old={},incoming=''){
 const initial={date:S.today,month:q.month||S.today.slice(0,7),status:t==='calendar'?'open':t==='invoices'?'issued':'',repeat:'none',kind:t==='requests'?'request':t==='invoices'?'prepay':'',rate:S.config.rate};
 const v=t==='settings'?{...S.config,...old}:old.id?old:{...initial,...old};
 edit={t,old:v,incoming};draftFiles={};
 const list=F.fields[t].filter(k=>!['exceptions','episodeIds'].includes(k));
 const explain={tx:'Укажите получателя и период. Расходы без привязок попадают на разнесение. Для снятия выберите перевод между счетами.',cards:'При повторной загрузке укажите ту же дату съёмки и номер карты. Для новых устройств нужна своя норма ГБ/ч.',settings:'Курс используется для пересчёта. Меняйте его на дату расчёта. Подпись и печать добавляются в документ только по отдельной команде.',payroll:'Укажите показатель, цель и премию при выполнении. Факт берётся из данных HR и загрузки. Для ручного значения укажите основание.',requests:'Для сверки приложите количество, цену за единицу и оплачиваемый период.',calendar:'Повтор создаёт обязательства по датам. Проводки потребуют отдельного подтверждения.',invoices:'Для выставления по часам пользуйтесь кнопкой «По принятым часам».',accounts:'Укажите остаток на начало дня по выписке. Остаток полевой кассы вводится отдельно.'};
 box(F.names[t],(explain[t]?tip(explain[t]):'')+form('edit',list.map(k=>field(t,k,v[k]??'')).join(''),live?'Проверить изменения':'Просмотр формы'));
 toggleTransfer()
}
function toggleTransfer(){
 const f=$('#edit');if(!f||edit.t!=='tx')return;
 const kind=f.elements.kind.value;
 for(const k of ['toAccount','toCurrency','toAmount','toBankId']){
  const label=f.querySelector('[data-field="'+k+'"]');
  if(label){label.hidden=kind!=='exchange'&&(kind!=='transfer'||['toCurrency','toAmount'].includes(k));label.querySelector('input,select').disabled=label.hidden}
 }
}
function spec(id,heading,items,ok,extra=''){box(heading,extra+form(id,items.map(([k,...args])=>field('_',k,...args)).join(''),ok))}
async function stage(t,records,incoming=''){
 if(!live)throw Error('В автономном просмотре изменения не сохраняются. Запустите сервер из ZIP.');
 const result=await api('stage',{rev:S.rev,changes:records.map(row=>({table:t,row})),incoming});
 showStage(result)
}
function diffLine(change){
 const t=change.table,r=change.after||change.row,o=change.before||{};
 const changed=[...new Set([...Object.keys(o),...Object.keys(r)])].filter(k=>k!=='id'&&o[k]!==r[k]);
 const val=(k,x)=>['stamp','signature'].includes(k)&&x?'Файл PNG':label(t,k,x)||'—';
 return '<details'+(selectedStage.diff.length<=2?' open':'')+'><summary>'+esc(F.names[t]+' · '+recordName(t,r))+'</summary>'+changed.map(k=>kv(F.labels[k]||k,(change.before?val(k,o[k])+' → ':'')+val(k,r[k]))).join('')+'</details>'
}
let selectedStage;
modal.addEventListener('close',()=>{
 const p=selectedStage;selectedStage=null;
 if(!p||p.shared||!token||!live)return;
 api('discard',{token:p.token}).catch(()=>{})
});
function showStage(p){
 selectedStage=p;
 const approve=S.role==='amal';
 box('Проверка изменений',tip(p.reason+' · версия '+p.rev+'. Пока ничего не записано.')+p.diff.map(diffLine).join('')+
 '<div class="foot">'+btn('reject','Отменить',p.token,'ghost')+(p.rev!==S.rev?btn('recheck','Сверить с текущей версией',p.token,'primary'):approve?btn('approve','Да, создать копию и записать',p.token,'primary','check'):btn('share','На подтверждение Амалю',p.token,'primary','arrow-right'))+'</div>')
}
function pay(r){
 const {t,row}=source[r.refs[0]],s=row;
 const tx={kind:s.tag==='withdraw'?'transfer':s.direction==='in'?'income':'expense',tag:s.tag||(t==='payroll'?'salary':'other'),amount:s.amount,currency:s.currency,order:s.order,person:s.person,location:s.location,field:s.field,note:s.note||r['Платёж'],periodFrom:r['Период с']||r['Исходная дата']||r['Дата']};
 if(t==='calendar')tx.calendarId=s.id;
 if(t==='debts')tx.debtId=s.id;
 if(t==='payroll')tx.periodFrom=s.month+'-01';
 const n=r['Сумма, $'];if(n!=null&&s.currency==='USD')tx.amount=n;
 if(s.currency==='UZS'&&n!=null&&Math.abs(+s.amount/S.config.rate-n)>.005)tx.amount='';
 editRow('tx',tx)
}
function calendarChange(r,to){
 const s=source[r.refs[0]].row,date=r['Исходная дата']||r['Дата'],exceptions=JSON.parse(s.exceptions||'{}');
 exceptions[date]=to;
 return stage('calendar',[{...s,exceptions:JSON.stringify(exceptions)}])
}
function readFile(file){
 return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error('Файл недоступен.'));r.readAsDataURL(file)})
}
let load={},batch={},printSections=[],dateRow;
function importDialog(t){
 load={table:t};
 box('Импорт · '+F.names[t],tip('Загрузите XLSX или CSV. Сначала сверьте столбцы и строки. Данные попадут в модуль только после подтверждения.')+
 '<input type="file" id="load" accept=".csv,.xlsx"><div id="mapping"></div>')
}
async function inspect(){
 const info=await api('sheet',load),t=load.table,header=load.header||0;
 const keys=t==='bank'?['date','delta','debit','credit','direction','balance','ref','note','account','currency']:F.fields[t].concat(t==='episodes'?['card','device','shootDate']:[]);
 const labels={...F.labels,debit:'Списание',credit:'Зачисление',direction:'Признак дебета или кредита',shootDate:'Дата съёмки'};
 const columns=Object.fromEntries(info.head.map((v,i)=>[i,(i+1)+' · '+String(v).slice(0,55)]));
 const norm=s=>String(s||'').toLowerCase().replace(/[^а-яёa-z0-9]/g,'');
 const choose=keys.map(k=>{
  const idx=t==='bank'?-1:info.head.findIndex(s=>[k,labels[k]].map(norm).includes(norm(s)));
  return '<label>'+esc(labels[k])+'<select name="col_'+k+'">'+opts(columns,idx,'Авто / не выбран')+'</select></label>'
 }).join('');
 const params=t==='bank'?field('_','account','','',true)+field('_','currency','','',true):F.fields[t].includes('order')?field('_','order','','Заказ, если не указан в строке'):'';
 const estimate=t==='budgets'?'<label class="full"><span><input type="checkbox" name="estimate" checked> Разобрать «50K Final Expenses» по группам основного периода</span></label>'+field('_','date','','Первый день периода сметы')+'<label>Повторить месячные лимиты, мес.<input type="number" min="1" max="120" name="months" value="1"></label><label>Повторить недельные лимиты, нед.<input type="number" min="1" max="520" name="weeks" value="1"></label>':'';
 $('#mapping').innerHTML='<br><div class="tools"><select id="sheet">'+opts(Object.fromEntries(info.sheets.map(x=>[x,x])),load.sheet)+'</select><label>Заголовки в строке<input style="width:78px" type="number" min="1" max="'+info.n+'" id="header" value="'+(header+1)+'"></label></div>'+
  '<details><summary>Первые строки · всего '+info.n+'</summary><div class="doc">'+info.preview.map((r,i)=>esc((i+1)+' · '+r.join(' | '))).join('\n')+'</div></details><br>'+
  form('import',params+estimate+'<details class="full"><summary>Сопоставить столбцы</summary><div class="form">'+choose+'</div></details>','Посмотреть строки')
}
function showBatch(t,items,warnings=[]){
 batch={t,items};
 if(!items.length){box('Импорт',tip(warnings.join(' ')||'Исходных данных нет. Проверьте выбранный период и заполнение раздела.'));return}
 box('Проверка строк · '+items.length,warnings.map(tip).join('')+'<form id="batch">'+items.map((r,i)=>'<details><summary><input type="checkbox" name="row" checked value="'+i+'"> '+esc(recordName(t,r))+'</summary>'+Object.entries(r).filter(([k])=>k!=='id').map(([k,v])=>kv(F.labels[k]||k,label(t,k,v))).join('')+'</details>').join('')+'<div class="foot">'+btn('close','Отмена','','ghost')+'<button class="primary">Подготовить изменения</button></div></form>')
}
async function printDoc(type,id){
 const result=await api('print',{id});printSections=result.sections.filter(x=>x.title!=='Основание для сверки');
 const can=S.config.stamp||S.config.signature;
 box('Инвойс',printSections.map(s=>section(s,0,true)).join('')+'<div class="foot">'+btn('cleanPrint','Печать без подписи')+(can&&S.role==='amal'?btn('stamp','Добавить подпись и печать','', 'primary'):tip('Подпись и печать может добавить Амаль после загрузки PNG в настройках.'))+'</div>')
}
async function printNow(sections,stamp=false,caption=''){
 if(stamp&&S.role!=='amal')return;
 modal.close();
 const files=stamp?[S.config.signature,S.config.stamp].filter(Boolean):[];
 $('#print').innerHTML='<h1>'+esc(caption)+'</h1>'+sections.map(s=>section(s,0,true)).join('')+files.map(v=>'<img alt="Подпись или печать" src="'+esc(v)+'">').join('');
 try{await Promise.all([...$('#print').querySelectorAll('img')].map(i=>i.decode()));window.print()}
 finally{$('#print').innerHTML=''}
}
async function exportData(){
 const r=await api('export',tab==='chat'?{question}:{page:tab});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(r.b64),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='EGOX-'+tab+'-'+S.today+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function dispatch(doIt,k){
 switch(doIt){
 case 'menu':$('aside').classList.toggle('open');return;
 case 'nav':navigate(k);return;
 case 'close':modal.close();return;
 case 'exec-prev':return loadExecutive28(execDays28,Math.min(execOffset28+1,99));
 case 'exec-next':return loadExecutive28(execDays28,Math.max(execOffset28-1,0));
 case 'exec-days':return loadExecutive28(Number(k),0);
 case 'reload':await reload();toast('Данные обновлены');return;
 case 'out':try{await api('logout')}finally{enter()}return;
 case 'edit':editRow(k);return;
 case 'modify':editRow(source[k].t,source[k].row);return;
 case 'attach':editRow('requests',source[k].row);return;
 case 'record':viewRow(k);return;
 case 'proof':proof(get(k));return;
 case 'metric':{
  const m=S.metrics[k];navigate(m.page);if(m.refs?.length)proof({[m.name+', $']:m.value,refs:m.refs});return
 }
 case 'allRows':box(get(k).title,get(k).rows.map(r=>line(r,actionFor(r))).join(''));return;
 case 'pay':return pay(get(k));
 case 'skip':return calendarChange(get(k),'skip');
 case 'postpone':dateRow=get(k);return spec('postpone','Перенести платёж',[['date','','Новая дата',true]],'Проверить');
 case 'approve':await api('approve',{answer:'да',token:k});selectedStage=null;modal.close();await reload();toast('Копия создана. Изменения записаны.');return;
 case 'share':await api('share',{token:k});selectedStage=null;modal.close();await reload();toast('Передано Амалю на подтверждение.');return;
 case 'reject':await api('reject',{token:k});selectedStage=null;modal.close();await reload();return;
 case 'recheck':{const result=await api('recheck',{token:k});await reload();return showStage(result)}
 case 'review':return showStage(await api('review',{token:k}));
 case 'incoming':return editRow('cards',get(k).row,get(k).key);
 case 'dismiss':if(confirm('Отклонить карточку из бота?')){await api('dismiss',{incoming:k});await reload()}return;
 case 'bank':return editRow('tx',(await api('bank',{id:k})).row);
 case 'import':return importDialog(k);
 case 'prefill':return editRow('tx',get(k));
 case 'sync':return showBatch(k,(await api('workspace',{table:k})).rows,['Проверьте источники и суммы. Уже оплаченные выдачи из старой ведомости сверьте с KDB.']);
 case 'inv':return spec('inv','Счёт по принятым часам',[['order','','Заказ',true],['number','','Номер инвойса',true],['start','','Приёмка с',true],['end',S.today,'Приёмка по',true]],'Рассчитать по SOW');
 case 'act':return spec('act','Акт для точки',[['order','','Заказ',true],['location','','Локация',true],['start','','Съёмка с',true],['end',S.today,'Съёмка по',true]],'Сформировать акт');
 case 'invoicePrint':return printDoc('invoice',k);
 case 'invoicePay':{
  const r=source[k].row;editRow('tx',{kind:'income',invoiceId:k,note:'Оплата по счёту '+r.number+' · '+r.order,order:r.order,currency:r.currency});return
 }
 case 'cleanPrint':return printNow(printSections);
 case 'stamp':if(confirm('Включить сохранённые изображения подписи и печати в этот экземпляр?'))return printNow(printSections,true);return;
 case 'removeSign':draftFiles[k]='';modal.querySelector('[data-sign="'+k+'"]').value='';modal.querySelector('[data-sign="'+k+'"]').nextElementSibling.textContent='Файл будет убран';return;
 case 'pdf':return printNow(tab==='chat'?answers:S.pages[tab],false,tab==='chat'?question:title[tab]);
 case 'export':return exportData();
 case 'prompt':$('#ask textarea').value=k;$('#ask textarea').focus();return;
 case 'resetScenario':delete q.scenario;return reload();
 case 'scenario':{
  const a=q.scenario||{};
  return spec('scenario','Что изменится в бюджете',[['until',a.until,'Горизонт прогноза'],['location',a.location,'Остановить локацию'],['days',a.days,'На сколько дней'],['salaryPerson',a.salaryPerson,'Отложить оклад',false,{'*':'Вся команда',...Object.fromEntries(rows('payroll').map(r=>[r.person,r.person]))}],['noCar',a.noCar,'Исключить машину',false,{yes:'Да',no:'Нет'}],['hires',a.hires,'Нанять человек'],['hireSalary',a.hireSalary,'Оклад одного в месяц, $']],'Сравнить',tip('Расчёт сохранится только на этом экране. Отложенная зарплата остаётся долгом.'))
 }
 }
}
async function submit(f){
 const data=new FormData(f),v=Object.fromEntries(data.entries());
 switch(f.id){
 case 'login':{
  const r=await api('login',{key:v.key});token=r.token;f.reset();
  if(execRoute28){
   owner=['amal','islam'].includes(r.role);
   if(!owner){
    try{await api('logout')}finally{enter()}
    throw Error('Доступ только для владельцев EGOX')
   }
   // The server expires a money session eight hours after authentication.
   execTimer28=setTimeout(()=>{enter();setText('.start .error','Сеанс завершён. Войдите снова.')},8*3600000);
   try{await loadExecutive28()}catch(err){
    if(token){try{await api('logout')}catch{}enter()}
    throw err
   }
   return
  }
  await reload();
  if(owner&&typeof location!=='undefined'&&['#income','#expense'].includes(location.hash))editRow('tx',{kind:location.hash.slice(1)});
  return
 }
 case 'edit':{
  const t=edit.t,r=edit.old;
  for(const k of ['id','exceptions','episodeIds','signature','stamp'])if(r[k]&&F.fields[t].includes(k)||k==='id'&&r[k]&&owner)v[k]=r[k];
  for(const input of f.querySelectorAll('[data-sign]'))if(input.files[0]){
    if(input.files[0].size>256000)throw Error('PNG должен быть до 250 КБ.');
    draftFiles[input.dataset.sign]=await readFile(input.files[0])
  }
  return stage(t,[{...v,...draftFiles}],edit.incoming)
 }
 case 'inv':return editRow('invoices',(await api('invoice',v)).row);
 case 'act':{
  printSections=(await api('act',v)).sections;
  return box('Акт',printSections.map(s=>section(s,0,true)).join('')+btn('cleanPrint','Печать / PDF','','primary','printer'))
 }
 case 'scenario':{const before=q.scenario;q.scenario=v;try{await reload();modal.close()}catch(e){q.scenario=before;throw e}return}
 case 'postpone':return calendarChange(dateRow,v.date);
 case 'ask':{const r=await api('ask',v);answers=r.sections;question=v.question;paint();return}
 case 'import':{
  const map={};for(const k of Object.keys(v))if(k.startsWith('col_')){if(v[k]!=='')map[k.slice(4)]=+v[k];delete v[k]}
  const r=await api('import',{...load,...v,map});showBatch(load.table,r.rows,r.warnings);return
 }
 case 'batch':return stage(batch.t,data.getAll('row').map(i=>batch.items[i]))
 }
}
async function run(fn){
 if(busy)return;busy=true;
 const button=document.activeElement?.tagName==='BUTTON'?document.activeElement:null;
 if(button)button.disabled=true;
 setText('.error','');const timer=setTimeout(()=>document.body.style.cursor='progress',200);
 try{await fn()}catch(e){failure(e)}
 finally{busy=false;clearTimeout(timer);document.body.style.cursor='';if(button)button.disabled=false}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');
 if(!b){if(!e.target.closest('aside'))$('aside')?.classList.remove('open');return}
 run(()=>dispatch(b.dataset.do,b.dataset.k))
});
document.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target))});
document.addEventListener('input',e=>{if(e.target.id==='find'){filterText=e.target.value;$('#records').innerHTML=records()}});
document.addEventListener('change',e=>run(async()=>{
 const a=e.target;
 if(a.name==='kind')toggleTransfer();
 if(['order','week','month'].includes(a.id)){
  const old=q[a.id];q[a.id]=a.value;try{await reload()}catch(err){q[a.id]=a.value=old||'';throw err}
 }
 if(a.id==='table'){table=a.value;filterText='';paint()}
 if(a.id==='load'&&a.files[0]){
  const file=a.files[0];if(file.size>15*1024*1024)throw Error('Размер файла ограничен 15 МБ.');
  load={table:load.table,file:file.name,content:(await readFile(file)).split(',')[1]};await inspect()
 }
 if(a.id==='sheet'||a.id==='header'){load.sheet=$('#sheet').value;load.header=Number($('#header').value)-1;await inspect()}
}));
window.addEventListener('pagehide',()=>{if(live){reset();el.textContent=''}});
window.addEventListener('pageshow',e=>{if(e.persisted&&live)enter()});
if(live)enter();else preview();
