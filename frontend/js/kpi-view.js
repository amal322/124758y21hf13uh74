/* One filter state per HR tab. Demo uses the existing planning example,
   never the employee directory, server or payroll records. */
const kMin31=n=>n==null?'—':number(Math.round(n*10)/10)+' мин';
const kSpan31=n=>n==null?'—':n>=60?pyTime21(n):kMin31(n);
const kDelta31=n=>n==null?'—':n===0?'По плану':(n>0?'+':'−')+kMin31(Math.abs(n));
const kCols31=[
 ['done','Выезды','Завершённые выезды',r=>r.finished],
 ['arrive','Вовремя','Доля прибытий не позже исходного плана',r=>r.arrivals?r.timely/r.arrivals:null],
 ['road','Дорога','Среднее отклонение от плана',r=>r.travel],
 ['setup','Настройка','Медиана личных отклонений от плана',r=>r.delta],
 ['time','Занятость','Учтённые минуты без пересечений',r=>r.active],
 ['output','Доля сбора','Распределённые часы данных',r=>r.output],
 ['issue','Сверить','Выезды с отклонениями или пропусками',r=>r.missing.length]
];
function hrSort15(key){
 if(!kCols31.some(c=>c[0]===key))return;
 f.hrReverse=f.hrSort===key?!f.hrReverse:false;f.hrSort=key;render(true)
}
function hrOrdered15(rows,key,reverse){
 const column=kCols31.find(c=>c[0]===key),dir=(['road','setup'].includes(key)?1:-1)*(reverse?-1:1);
 return [...rows].sort((a,b)=>{
  const first=+!a.visits.length-+!b.visits.length;
  if(first)return first;
  const tie=()=>b.visits.length-a.visits.length||a.person.name.localeCompare(b.person.name,'ru');
  if(!column)return tie();
  const x=column[3](a),y=column[3](b);
  if(x==null||y==null)return (x==null)-(y==null)||tie();
  return (x-y)*dir||tie()
 })
}
function kData31(people,month,date,filter){
 let orders=db.orders,runs=db.runs15||[],asOf=day(),minute=opMinute15();
 if(filter.demo){
  rvSample22();
  withDemo15((o,r)=>{
   people=db.people;orders=[o];runs=[r];asOf=r.date;month=asOf.slice(0,7);date=asOf;
   minute=Math.max(...r.events.map(e=>e.minute),r.cfg.start)
  })
 }
 const model=fieldKpi31(people,runs,month,date,filter,asOf,minute);
 model.names=new Map(orders.map(o=>[o.id,o.name]));
 model.list=hrOrdered15(model.rows.filter(r=>(!filter.person||r.person.id===filter.person)&&
  (!filter.state||filter.state==='check'&&r.missing.length||filter.state==='live'&&r.ongoing.length||
   filter.state==='assigned'&&r.visits.length)),f.hrSort,f.hrReverse);
 model.date=date;model.month=month;model.demo=!!filter.demo;
 return model
}
function kCsv31(m){
 const head=['Сотрудник','Дата','Смена','Заказ','Локация','Процесс','Роль','Режим','Этап','Выезд план','Выезд факт','Прибытие план','Прибытие факт',
  'Настройка план, мин','Начало настройки','Конец настройки','Личная настройка, мин','Ожидание до настройки, мин',
  'Запись с','Запись до','Освобождение','Занятость без пересечений, мин','Доля плана, ч','Доля сбора, ч','Источник личных отметок','Сверить','Причина сбоя'];
 const t=v=>kClock31(v)?hrTime15(v):'';
 return payExportTable21([head,...m.list.flatMap(row=>row.visits.map(v=>[
  row.person.name,v.date,v.shift,m.names.get(v.orderId)||v.orderId,v.j.name,v.j.process,v.index?'Помощник':'Старший',
  v.mobile?'Разъездной':'Сопровождение',v.step,t(v.leg.depart),t(v.depart),t(v.leg.arrive),t(v.arrive),v.prepPlan,t(v.begin),t(v.end),
  v.setup,v.wait,t(v.start),t(v.done),t(v.release),v.net,v.quota===null?null:v.quota/100,v.share===null?null:v.share/100,
  v.sources.join(', '),v.flags.join(' · '),v.issued.map(e=>e.note||'Сбой').join(' · ')
 ]))])
}
function kpiAction31(a,key){
 const s=f.kpi31||{},month=hrMonthValue10(),date=lifeDate8(f.hrDate)&&f.hrDate.startsWith(month+'-')?f.hrDate:'';
 if(a==='hr10MetricTab'){
  f.kpi31=key==='tasks'?{tasks:true}:key==='sample'?{demo:true}:{};
  f.hrOpen15=[];f.kpiExpanded31=[];f.hrSort='';f.hrReverse=false;return render(true)
 }
 if(a==='hr10MetricReview')return go('planning',{opReviews:true,demoReview17:!!s.demo,reviewDate17:s.demo?'':date,rvPerson17:key,
  rvOrder17:s.order||'',rvShift18:s.shift||'',rvFilters22:true});
 if(a==='hr10MetricCSV'&&!s.demo){
  const m=kData31(db.people,month,date,s);
  return download('EGOX-KPI-'+(date||month)+'.csv','text/csv;charset=utf-8',kCsv31(m))
 }
 if(a==='hr10MetricVisit'){
  const [rid,jid,pid]=JSON.parse(key);
  const r=s.demo?withDemo15((o,r)=>r):(db.runs15||[]).find(r=>r.id===rid);
  if(!r||!r.jobs.some(j=>j.id===jid&&j.crew.some(c=>c.personId===pid)))return toast('Выезд не найден.');
  return go('planning',{...(s.demo?{opDemo:true}:{orderId:r.orderId}),opDate:r.date,opShift18:shiftNo18(r),opJob:jid,opPerson:pid,opTab:'fact'})
 }
 if(a==='hr10MetricReset'){f.kpi31={demo:!!s.demo};f.hrSort='';f.hrReverse=false;return render(true)}
 if(a==='hr10MetricFocus'){
  const p=db.people.find(x=>x.id===key);if(!p)return;
  return go('people',{hrKpi:true,hrMonth:month,hrOpen15:[key],kpi31:operator20(p)?{person:key}:{tasks:true,person:key}})
 }
}
document.addEventListener('change',e=>{
 const key=e.target.dataset?.kFilter31;
 if(view!=='people'||!f.hrKpi||!['shift','order','process','state','person'].includes(key))return;
 const value=e.target.value;f.kpi31={...f.kpi31,[key]:value};
 if(key==='person')f.hrOpen15=value?[value]:[];
 render(true)
});
function kMetric31(label,main,hint,accent=''){
 return '<div><small>'+label+'</small><b class="'+accent+'">'+main+'</b><span>'+hint+'</span></div>'
}
function kSummary31(m){
 const pair=(a,b)=>a+' <em>/ '+b+'</em>';
 return '<div class="kSummary31">'+
  kMetric31('Завершено',pair(m.closed,m.count),count(m.team,'оператор','оператора','операторов')+' · в работе '+m.ongoing)+
  kMetric31('Прибыли вовремя',hrPct10(m.timely,m.arrivals),m.arrivals?m.timely+' из '+m.arrivals+' прибытий':'Нет пар отметок')+
  kMetric31('Полнота отметок',hrPct10(m.complete,m.expected),m.expected?m.complete+' из '+m.expected+' назначений':'Нет новых запусков')+
  kMetric31('Собрано',m.recorded?hr7(m.actual):'—',m.recorded?'План закрытых · '+hr7(m.quota):'Нет закрытых выездов')+
  kMetric31('К проверке',number(m.flags),'Сбоев на площадках · '+m.incidents,m.flags?'kWarn31':'')+'</div>'
}
function kFilters31(m,s){
 const choice=(key,options,label)=>sel('kpi_'+key,options,s[key]||'',label,'data-k-filter31="'+key+'" aria-label="'+label+'"');
 const filter=s.person||s.order||s.shift||s.state||s.process||f.hrSort;
 const assignments=m.list.some(r=>r.visits.length);
 const orders=[...m.orders].map(k=>[k,m.names.get(k)||'Заказ']);
 const persons=m.rows.map(x=>[x.person.id,x.person.name]).sort((a,b)=>a[1].localeCompare(b[1],'ru'));
 return '<div class="kPick31">'+choice('order',orders,'Все заказы')+choice('shift',[['1','Смена 1'],['2','Смена 2']],'Обе смены')+
 choice('process',[...m.processes].sort(),'Все процессы')+
 (filter?btn('hr10MetricReset','',ico('rotate-ccw',14)+'Сбросить','txt'):'')+
 '<span class="spacer"></span>'+(!m.demo?btn('hr10MetricCSV','',ico('download',14)+'CSV','txt','Скачать журнал выбранных выездов',assignments?'':'disabled'):'')+'</div>'+
 (m.count?kSummary31(m):'')+
 '<div class="kPick31 kList31"><strong>Сотрудники</strong><span>'+m.list.length+'</span><span class="spacer"></span>'+
 choice('person',persons,'Все операторы')+choice('state',[['assigned','С выездами'],['live','В работе'],['check','К проверке']],'Любой статус')+'</div>'
}
function kDuration31(v,base,tag){
 if(v===null)return '';
 const comparison=base==null?'':kDelta31(v-base);
 return '<span class="kValue31"><small>'+tag+'</small><b>'+kSpan31(v)+'</b><small>'+comparison+'</small></span>'
}
function kJournal31(v,m){
 const {j,leg,base}=v;
 const logKey=JSON.stringify([v.r.id,j.id,v.pid]);
 const label=dt(v.date)+' · '+shiftLabel18(v.r)+' · '+esc(m.names.get(v.orderId)||'Заказ');
 const ref=logKey;
 const journal=v.shared.map(e=>{
  const common=['photo','start','done','issue'].includes(e.type);
  const via=common?'Старший · '+kSource31(e):kSource31(e);
  const reported=e.type==='done'&&Number.isFinite(e.reportedAt)?' · отчёт '+hrTime15(opMinute15(e.reportedAt)):'';
  return '<li><time>'+hrTime15(e.minute)+'</time><span>'+esc(opLabels15[e.type]||e.type)+
   (e.type==='done'?' · '+hr7(e.hours):'')+'</span><small>'+esc(via+reported)+'</small></li>'
 }).join('');
 const moments=[
  ['Выезд',leg.depart,v.depart,v.c.depart],['Прибытие',leg.arrive,v.arrive,v.c.arrive],
  ['Начало настройки',base.start-v.prepPlan,v.begin,j.start-j.setup],['Конец настройки',base.start,v.end,j.start],
  ['Старт записи',base.start,v.start,j.start],['Конец записи',base.end,v.done,j.end]
 ];
 const adjusted=moments.some(([,plan,,next])=>next!==plan);
 const stamps=moments.map(([key,plan,fact,next])=>{
  const delta=kClock31(fact)&&kClock31(plan)?fact-plan:null;
  return '<div><small>'+key+'</small><b>'+hrTime15(fact)+'</b><small>План '+hrTime15(plan)+'</small>'+
   (adjusted?'<small>'+(next!==plan?'Уточнён '+hrTime15(next):'')+'</small>':'')+
   (delta!==null?'<span class="'+(delta>0?'kWarn31':'')+'">'+kDelta31(delta)+'</span>':'')+'</div>'
 }).join('');
 const notes=v.issued.map(e=>String(e.note||'Сбой на площадке').replace(/[.\s]+$/,'')+(e.free?' · свободно '+e.free+' устр.':''));
 const alerts=[...notes,...v.flags];
 const duration=kDuration31(v.road,v.roadPlan,'Дорога')+kDuration31(v.wait,null,'До настройки')+
  kDuration31(v.setup,v.prepPlan,'Личная настройка')+kDuration31(v.after,null,'До запуска')+
  kDuration31(v.record,kDiff31(base.start,base.end),v.mobile?'Автозапись':'Сопровождение')+
  kDuration31(v.active,v.planTime,'Занятость');
 const volume=v.share!==null?'<span class="kValue31"><small>Доля сбора</small><b>'+hr7(v.share/100)+'</b><small>Бригада · '+hr7(v.units/100)+'</small></span>':'';
 return '<article class="kStop31"><div class="kHead31"><span><small>'+label+'</small><b>'+esc(v.c.from)+' → '+esc(j.name)+'</b><small>'+
  (v.index?'Помощник':'Старший')+' · '+(v.mobile?'Передача устройств':'Сопровождение')+' · '+esc(j.process)+' · '+j.devices+' устр.'+
  (j.fromJob?' · Резерв':'')+'</small></span><span class="spacer"></span><span class="kPhase31'+(v.halted?' kWarn31':'')+'">'+v.step+
  (v.elapsed!==null?' · '+kSpan31(v.elapsed):'')+'</span>'+btn('hr10MetricVisit',ref,'Открыть выезд'+ico('arrow-up-right',14),'txt')+'</div>'+
  (alerts.length?'<div class="kNotice31">'+ico('circle-alert',14)+esc(alerts.join(' · '))+'</div>':'')+
  (!v.tech?'<div class="kLegacy31">В этой смене фиксировали только общую настройку. Личного замера нет.</div>':'')+
  '<div class="kMoments31">'+stamps+'</div>'+
  (duration||volume?'<div class="kDuration31">'+duration+volume+'</div>':'')+
  (journal?'<details class="kLog31" data-kpi-expand="'+esc(logKey)+'"'+(f.kpiExpanded31?.includes(logKey)?' open':'')+'><summary>'+ico('list',14)+'Журнал отметок · '+v.shared.length+'<span class="spacer"></span>'+
   esc(v.sources.join(' · ')||'Только отметки старшего')+ico('chevron-down',13)+'</summary><ol>'+journal+'</ol></details>':'')+'</article>'
}
function kPersonal31(row,m){
 const {person:p,visits,measured}=row;
 const old=visits.filter(v=>!v.tech).length;
 const pace=kPace31(visits);
 const speeds=pace.length?'<div class="kPace31"><small>Настройка одного устройства · только одиночные выезды без сбоев</small>'+
  pace.map(x=>'<div><span>'+esc(x.name)+' · '+(x.mobile?'Передача':'Сопровождение')+'</span><span>'+
   count(x.n,'замер','замера','замеров')+' · '+x.devices+' устр.</span><span>Медиана <b>'+kMin31(x.pace)+'</b> · план '+kMin31(x.target)+
   '</span><span>В пределах плана '+x.onTime+' из '+x.n+'</span></div>').join('')+'</div>':'';
 const details=measured.length?('Медиана настройки '+kMin31(row.setup)+' · '+count(measured.length,'замер','замера','замеров')+
  (measured.length<3?' · мало данных для сравнения':'')):'Пока нет полных личных замеров настройки';
 const meta=['Прибытие вовремя · '+(row.arrivals?row.timely+' из '+row.arrivals:'—'),
  'Полные отметки · '+(row.expected?row.complete+' из '+row.expected:'—'),
  'Из Telegram · '+visits.filter(v=>v.sources.includes('Telegram')).length,
  old?'Старые выезды · '+old:''].filter(Boolean);
 return '<div class="kRoutes31"><div class="kHead31"><span><b>'+details+'</b><small>'+meta.join('　')+'</small></span>'+
 '<span class="spacer"></span>'+(!m.demo&&db.people.some(e=>e.id===p.id)?btn('hr10Edit',p.id,ico('user-round',14)+'Карточка','txt'):'')+
 btn('hr10MetricReview',p.id,'Reviews'+ico('arrow-up-right',14),'txt','Сигналы сотрудника за период')+'</div>'+
 speeds+visits.map(v=>kJournal31(v,m)).join('')+'</div>'
}
let kVisible31=null;
function kRows31(m){
 kVisible31=m;
 if(!m.list.length||!m.count)return '<div class="kNone31">Нет выездов по выбранным условиям. '+btn('hr10MetricReset','','Сбросить фильтры','txt link')+'</div>';
 const cols=kCols31.map(([key,label,help])=>{
  const on=key===f.hrSort,up=['road','setup'].includes(key)!==!!f.hrReverse;
  const arrow=on?ico(up?'arrow-up':'arrow-down',12):'';
  return btn('hr10Sort',key,label+arrow,'hrSort15'+(on?' on':''),help+(on?(up?' · по возрастанию':' · по убыванию'):''))
 }).join('');
 const mobile=sel('hrSortSmall15',kCols31.flatMap(([id,name])=>{
  const label=name+(['setup','road'].includes(id)?' · отклонение':'');
  const up=['setup','road'].includes(id);
  return [[id+'|0',label+(up?' ↑':' ↓')],[id+'|1',label+(up?' ↓':' ↑')]]
 }),f.hrSort?f.hrSort+'|'+Number(!!f.hrReverse):'','По числу выездов','id="hrSortSmall15" aria-label="Сортировать сотрудников"');
 const cell=(label,value,meta='',cls='')=>'<span data-label="'+label+'"><b class="'+cls+'">'+value+'</b>'+(meta?'<small>'+meta+'</small>':'')+'</span>';
 const line=r=>{
  const n=r.visits.length,p=r.person,live=r.ongoing[0];
  const who='<span class="hrName15">'+ico('chevron-right',13)+avatar20(p,30)+'<span><b translate="no">'+esc(p.name)+'</b><small>'+
   (live?'<i class="kLive31"></i>'+live.step+(live.elapsed!==null?' · '+kSpan31(live.elapsed):''):!n?'Нет выездов':r.visits.every(v=>v.index)?'Помощник':r.visits.some(v=>v.index)?'Старший и помощник':'Старший')+'</small></span></span>';
  if(!n)return '<div class="hrGrid15 hrAbsent15">'+who+kCols31.map(([,label])=>cell(label,'—')).join('')+'</div>';
  const duration=(name,v,delta,count)=>cell(name,kMin31(v),v===null?'Без замера':kDelta31(delta)+' · '+count,delta>0?'hrOver15':'');
  return '<details class="hrFold15" data-hr-person15="'+esc(p.id)+'"'+(f.hrOpen15?.includes(p.id)?' open':'')+'><summary class="hrGrid15">'+who+
   cell('Выезды',r.finished+' / '+n,'завершено')+
   cell('Вовремя',hrPct10(r.timely,r.arrivals),r.arrivals?r.timely+' из '+r.arrivals:'Без замера')+
   duration('Дорога',r.road,r.travel,r.roadN)+duration('Настройка',r.setup,r.delta,r.measured.length)+
   cell('Занятость',kSpan31(r.active),count(r.spans,'интервал','интервала','интервалов'))+
   cell('Доля сбора',r.output===null?'—':hr7(r.output),r.quota===null?'':'из '+hr7(r.quota))+
   cell('Сверить',r.missing.length||'—',r.missing.length?'из '+n:'',r.missing.length?'hrOver15':'')+
   '</summary>'+(f.hrOpen15?.includes(p.id)?kPersonal31(r,m):'')+'</details>'
 };
 return mobile+'<div class="hrGrid15 hrHeader15"><span>Оператор</span>'+cols+'</div>'+m.list.map(line).join('')
}
function kExplanation31(){
 return '<details class="kGuide31" data-kpi-expand="guide"'+(f.kpiExpanded31?.includes('guide')?' open':'')+'><summary>'+ico('circle-help',14)+'Как считаются показатели'+ico('chevron-down',14)+'</summary>'+
 '<p><b>Вовремя.</b> Сравниваем прибытие с исходным планом только при наличии выезда и прибытия. В деталях видно, как диспетчер менял время. Задержка в пути сама по себе не говорит о вине сотрудника.</p>'+
 '<p><b>Настройка.</b> Для каждого оператора берём медиану интервалов между его двумя нажатиями. Под ней указаны медиана отклонений от планового окна настройки бригады и число замеров. Дорога показана в среднем. Темп на устройство считаем только для одиночных закрытых выездов с полными отметками без сбоев и пересечений. Для каждого процесса показываем медиану времени настройки, делённого на число устройств в выезде. Сравнивайте одинаковые процессы с похожей нагрузкой. При сбое учитывайте комментарий бригады.</p>'+
 '<p><b>Полнота.</b> Доля назначений с четырьмя личными отметками среди тех, где старший запустил запись. Для смен со старым журналом настройку по людям не восстанавливаем. Время указано по Ташкенту с точностью до минуты.</p>'+
 '<p><b>Занятость.</b> От выезда до передачи устройств при запуске автономной записи, до конца сопровождения или остановки из-за сбоя. Время ожидания входит в занятость. Открытые интервалы не суммируем, совпадающие минуты разных заказов считаем один раз.</p>'+
 '<p><b>Сбор.</b> Учитываем закрытые выезды и сопоставляем их с объёмом после переноса устройств. Часы данных распределяем между участниками поровну, как в Payroll. Это вклад бригады. Приёмку клиентом проверяйте отдельно.</p>'+
 '<p><b>К проверке.</b> Отмечаем сбои и недобор команды, пропущенные и пересекающиеся интервалы, незакрытые выезды и текущие задержки. В сводке каждый выезд учитывается один раз. KPI сами по себе не меняют выплаты.</p></details>'
}
function hrPerformance15(people,month){
 kVisible31=null;
 const date=lifeDate8(f.hrDate)&&f.hrDate.startsWith(month+'-')?f.hrDate:'',s=f.kpi31||{};
 const tab=(key,label,on)=>btn('hr10MetricTab',key,label,'','','aria-pressed="'+on+'"');
 const header='<div class="kHead31 kNav31"><div class="rToggle9" role="group" aria-label="Раздел KPI">'+
  tab('visits','Выезды',!s.tasks)+tab('tasks','Задачи',!!s.tasks)+'</div><span class="spacer"></span>'+
  (s.tasks?'':s.demo?'<span class="opTag15 sample">Пример смены</span>'+btn('hr10MetricTab','visits','Закрыть пример'+ico('x',14),'txt'):
  btn('hr10MetricTab','sample',ico('circle-play',14)+'Пример смены','txt'))+'</div>';
 const wrap=body=>'<section class="bodyScroll hrRoster10 hrPerformance15 kPage31">'+header+body+'</section>';
 if(s.tasks)return wrap(taskKpiView31(people,month,date));
 const m=kData31(people,month,date,s);
 if(!m.orders.size){
  return wrap('<div class="kEmpty31"><div>'+ico('gauge',25)+'<h2>Нет выездов за '+(date?'этот день':'этот месяц')+'</h2>'+
   '<p>После запуска смены здесь появятся назначения. Оператор отмечает в Telegram выезд, прибытие, начало и конец настройки. Старший подтверждает запись и объём сбора.</p>'+
   '<div>'+btn('hr10MetricTab','sample','Посмотреть пример','btn violet')+
   btn('go','planning','Планирование'+ico('arrow-up-right',14),'btn')+'</div></div></div>')
 }
 return wrap((s.demo?'<div class="kDemo31">'+ico('circle-play',15)+'Смена за '+dt(m.date)+'. Данные примера не влияют на выплаты.</div>':'')+
  kFilters31(m,s)+kRows31(m)+
  '<p>Раскройте сотрудника, чтобы сверить этапы выезда. Под временем указаны отклонение от исходного плана и число замеров.</p>'+kExplanation31())
}
// Build the full event journal only for inspected operators.
document.addEventListener('toggle',e=>{
 if(view!=='people'||!f.hrKpi||!e.target.isConnected)return;
 const t=e.target,key=t.dataset?.kpiExpand;
 if(key){
  const expanded=new Set(f.kpiExpanded31||[]);
  if(t.open)expanded.add(key);else expanded.delete(key);
  f.kpiExpanded31=[...expanded];return
 }
 if(t.open&&kVisible31&&t.classList?.contains('hrFold15')&&!t.querySelector('.kRoutes31')){
  const row=kVisible31.list.find(x=>x.person.id===t.dataset.hrPerson15);
  if(row)t.insertAdjacentHTML('beforeend',kPersonal31(row,kVisible31))
 }
},true);
function kPulse31(){
 if(view!=='people'||!f.hrKpi||f.personId||f.hrNew||f.kpi31?.demo||f.kpi31?.tasks||
  document.hidden||fly||!kVisible31||!$('.kPage31')||$('#tkDialog25')||$('#confirm12')||
  document.activeElement?.closest?.('select,input,textarea,button,[contenteditable]'))return;
 if(kVisible31.rows.some(r=>r.visits.some(v=>!v.closed&&!v.halted&&v.date===day())))render()
}
