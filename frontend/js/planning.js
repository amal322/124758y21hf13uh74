/* Planning is a separate workspace. It reads the original orders and frozen
   plan lines, so browsing views cannot take an order or launch collection. */
const planStages11=[
 ['review','К планированию','clock-3'],
 ['active','В работе','circle-play'],
 ['done','Сбор завершён','circle-check']
];
const planModes11=[['list','Список','list'],['gantt','Гант','chart-no-axes-gantt'],['board','Канбан','columns-3']];
function planOrders11(){
 return db.orders.filter(o=>['review','active'].includes(o.stage))
}
function planDate11(o){return o.plan?.end||o.due||''}
function planRows11(){
 return planOrders11().map(o=>{
  const total=o.requirements.reduce((s,r)=>s+lifeUnits8(r.hours),0)/100;
  const t=o.plan?lifeTotals8(o):{target:total,remaining:total,collected:0,accepted:0};
  const stage=o.plan?(t.remaining?'active':'done'):'review';
  const end=planDate11(o),late=!!(end&&end<day()&&t.remaining);
  const pct=t.target?Math.round((t.target-t.remaining)/t.target*1000)/10:0;
  return {o,t,stage,late,end,pct:stage==='done'?100:Math.min(pct,99.9)}
 }).sort((a,b)=>+b.late-+a.late||+(a.stage==='done')-+(b.stage==='done')||(a.end||'z').localeCompare(b.end||'z')||a.o.name.localeCompare(b.o.name,'ru'))
}
// HR estimates concern the processes in this order. A venue's unrelated
// category must not change the crew required to deliver these hours.
function planModeCats19(l,r,maxRate=null){
 if(!l)return [];
 if(!r)return l.cats?.length?l.cats:[null];
 const eligible=k=>isRate(priceFor(l,k))&&(maxRate==null||priceFor(l,k)<=maxRate);
 if(r.l2!=null)return l.cats?.includes(r.l2)?[r.l2]:[];
 const work=workRows12(l,r).filter(p=>p.hours&&p.workers&&eligible(p.l2)&&collection19(l,p.l2)?.hours!==0);
 if(work.length)return uniq(work.map(p=>p.l2));
 return (l.cats||[]).filter(k=>(!r.l1||TAX[k]?.[0]===r.l1)&&eligible(k))
}
function planSiteMode11(id,r){
 const l=findLoc(id),categories=planModeCats19(l,r);
 if(!categories.length)return '';
 const badge=modeBadge11(categories.length>1?{...l,cats:categories}:l,categories.length===1?categories[0]:null);
 return badge?'<span class="pLocMode11">'+badge+'</span>':''
}
// One crew per site, even if several processes share it. A shift is a subset of
// the launch crew. Do not convert workers, devices or collection hours to headcount.
function planCrew13(o,p,openOnly=true){
 const sites=new Map,policy=typeof logicCurrent15==="function"?logicCurrent15().values:null;
 const lines=o.plan?o.plan.lines:(p?.lines||[]);
 for(const [index,line] of lines.entries()){
  if(o.plan&&openOnly&&line.collected>=line.target)continue;
  const assigned=o.plan?line.sites:Array.isArray(line.matches)?allocationSnapshot8(line):[];
  for(const s of assigned||[]){
   if(!(s.hours>0)||!['main','reserve'].includes(s.bucket))continue;
   const l=findLoc(s.id);
   if(!sites.has(s.id)){
    const crew=l&&siteCrew13(l)?(policy?dispatchCrew15(l,policy):siteCrew13(l)):null;
    sites.set(s.id,{id:s.id,name:s.name,size:l?siteSize13(l):'',crew,modes:[],reserve:false,units:0})
   }
   const row=sites.get(s.id);
   const cats=planModeCats19(l,line.r||o.requirements?.[index],o.maxRate);
   row.classes=uniq([...(row.classes||[]),...(cats.length?cats.map(k=>partnerClass28(l,k)):['unknown'])]);
   row.modes=uniq([...row.modes,...(cats.length?cats.map(k=>modeKey11(l,k)):['unknown'])]);
   // Count a shared crew only once. Budget a full shift if any open
   // requirement needs it, even when the first one is autonomous.
   row.mode=['assisted','unknown','short','high'].find(k=>row.modes.includes(k));
   row.shift=row.mode==='assisted'?row.crew:row.mode==='unknown'?null:0;
   row.units+=lifeUnits8(s.hours);
   if(s.bucket==='reserve')row.reserve=true
  }
 }
 const rows=[...sites.values()];
 const unknown=k=>rows.filter(x=>x[k]==null).length;
 const total=k=>rows.reduce((n,x)=>x[k]==null?n:(n??0)+x[k],null);
 const areas=planningAreas14(rows);
 for(const cell of areas.cells){
  const active=cell.ids.filter(id=>findLoc(id)?.status!=='red').map(id=>sites.get(id));
  cell.shiftUnknown=active.filter(row=>row.shift==null).length;
  cell.shiftCrew=active.reduce((n,row)=>row.shift==null?n:(n??0)+row.shift,null)
 }
 return {rows,areas,launch:total('crew'),shift:total('shift'),sizeUnknown:unknown('crew'),
  modeUnknown:rows.filter(x=>x.modes.includes('unknown')).length,shiftUnknown:unknown('shift'),
  largest:rows.reduce((n,x)=>x.crew==null?n:Math.max(n??0,x.crew),null)}
}
function planUsage11(o,p){
 const done=o.plan&&lifeTotals8(o).remaining===0;
 const c=planCrew13(o,p,!done);
 if(!c.rows.length)return '';
 const shown=(n,missing)=>n==null||(!n&&missing)?'Уточнить':(missing?'от ':'')+number(n);
 const supervised=c.rows.some(x=>x.mode==='assisted');
 const row=x=>'<div class="crewLine13" role="row"><span role="rowheader">'+esc(x.name)+'<small>'+hr7(x.units/100)+' по плану'+(x.reserve?' · <em class="reserve7">Резерв</em>':'')+'</small></span>'+
  '<span role="cell">'+esc(x.size||'Не указано')+'</span><span role="cell" class="'+x.mode+'">'+x.classes.map(k=>esc(partnerDefs28[k][0])).join('<br>')+'</span>'+
  '<b role="cell">'+shown(x.crew)+'</b><b role="cell">'+shown(x.shift)+'</b></div>';
 return '<details class="planModes11"'+(!done&&c.rows.length<=5&&(supervised||c.launch)?' open':'')+'><summary>'+
  ico('users',14)+'Наши операторы'+(done?' · Стартовый план':'')+
  '<span>Одновременный выезд <b>'+shown(c.launch,c.sizeUnknown)+'</b></span>'+
  '<span>Из них на всю смену <b>'+shown(c.shift,c.shiftUnknown)+'</b></span></summary>'+
  '<div role="table" aria-label="Наши операторы по локациям"><div class="crewLine13 crewHead13" role="row">'+
  ['Локация','Помещение','Класс партнёра','Выезд','Вся смена'].map(label=>'<span role="columnheader">'+label+'</span>').join('')+'</div>'+
  c.rows.map(row).join('')+'</div>'+
  (supervised?'<p>Оператор нужен на всю смену только при сборе с постоянным наблюдением.</p>':'')+
  '<p>Каждая локация с выделенными часами учтена один раз, включая резерв. '+
  (o.plan?(done?'Показан состав для стартового плана':'Показаны локации незакрытых требований')+' по текущим данным площадок. ':'')+
  'На автономных площадках после передачи устройств команда может продолжить маршрут.</p></details>'
}
function planFilters11(){
 return {plMode:f.plMode||'list',plStage:f.plStage||'',plSearch:f.plSearch||'',plMonth:f.plMonth||''}
}
function planSide11(){
 const rows=planRows11();
 const start=btn('go','planning',ico('calendar-range')+'Все планы<span class="nc">'+rows.length+'</span>','navline '+(f.orderId||f.opDemo||f.opSim||f.opLogic||f.opHistory||f.opReviews||f.opNight17||f.opTab==='night'?'':'sel'));
 return start+opSide15()+planStages11.map(([key,label,icon])=>{
  const ls=rows.filter(r=>r.stage===key);
  return ls.length?navsection('pl'+key,label+' · '+ls.length,ls.map(({o,late})=>
   btn('ordToPlan',o.id,ico(late?'calendar-clock':icon,15,late?'late7':'')+'<span class="clip" translate="no">'+esc(o.name)+'</span>',
     'navline '+(o.id===f.orderId&&!['scenario','night'].includes(f.opTab)?'sel':''),o.name+(o.owner?' · '+o.owner:''))).join('')):''
 }).join('')+dailySide15()
}
function planStageView11(r){
 const [k,name,icon]=planStages11.find(([key])=>key===r.stage);
 const locked=typeof approvalFor16==='function'&&approvalFor16(r.o);
 return '<span class="pvStage11 '+k+'">'+ico(locked?'calendar-check':icon,14)+(locked?'Подтверждён':name)+'</span>'
}
function planBrief11(r){
 const t=r.t;
 return [r.o.name,r.o.owner,planStages11.find(([key])=>key===r.stage)[1],r.end?'До '+dt(r.end):'Без срока','План '+hr7(t.target),
  r.o.plan?'Собрано '+hr7(t.collected)+' · Принято '+hr7(t.accepted)+' · Осталось '+hr7(t.remaining):''].filter(Boolean).join(' · ')
}
function planTime11(r){
 return '<span class="pvDate11'+(r.late?' late7':'')+'">'+ico(r.late?'calendar-clock':'calendar-days',13)+(r.late?'Срок прошёл · ':'')+(r.end?dt(r.end):'Без срока')+'</span>'
}
function planProgress11(r){
 const t=r.t;
 return r.o.plan?'<span class="pvTrack11"><i style="width:'+r.pct+'%"></i></span><small>'+number(r.pct)+'% · Осталось '+hr7(t.remaining)+'</small>':'<small>'+(typeof approvalFor16==='function'&&approvalFor16(r.o)?'Смена на '+dt(approvalFor16(r.o).date):'Открыть расчёт')+'</small>'
}
function planList11(rows){
 const hd=['Заказ','Этап','Владелец','Срок','Собрано','Принято','Выполнение',''];
 return '<div class="pvList11"><div class="pvRow11 hd">'+hd.map(t=>'<span>'+t+'</span>').join('')+'</div>'+rows.map(r=>{
 const {o,t}=r;
 return btn('ordToPlan',o.id,'<span class="pvTitle11"><b class="clip" translate="no">'+esc(o.name)+'</b><small class="clip">'+esc(ordRegion(o))+' · '+hr7(t.target)+'</small></span>'+
  planStageView11(r)+regOwner9(o)+planTime11(r)+'<span class="pvFact11" data-label="Собрано">'+(o.plan?hr7(t.collected):'—')+'</span>'+
  '<span class="pvFact11" data-label="Принято">'+(o.plan?hr7(t.accepted):'—')+'</span><span class="pvProgress11">'+planProgress11(r)+'</span>'+ico('chevron-right',14),
  'pvRow11 tr',planBrief11(r))
 }).join('')+'</div>'
}
function planBoard11(rows){
 return '<div class="pvBoard11">'+planStages11.map(([key,label,icon])=>{
  const set=rows.filter(r=>r.stage===key);
  return '<section><h3 class="pvStage11 '+key+'">'+ico(icon,15)+label+'<span class="qty">'+set.length+'</span></h3>'+
  set.map(r=>btn('ordToPlan',r.o.id,'<b class="clip">'+esc(r.o.name)+'</b><small class="clip">'+esc(ordRegion(r.o))+' · '+hr7(r.t.target)+'</small>'+
    (r.o.plan?'<span class="pvProgress11">'+planProgress11(r)+'</span>':'')+
    '<span class="pvCardFoot11">'+regOwner9(r.o)+planTime11(r)+'</span>','pvCard11',planBrief11(r))).join('')+
    (set.length?'':'<p>Нет заказов</p>')+'</section>'
 }).join('')+'</div>'
}
function pvMonth11(){return /^\d{4}-(0[1-9]|1[012])$/.test(f.plMonth||'')?f.plMonth:day().slice(0,7)}
function pvStep11(month,delta){
 const year=+month.slice(0,4),m=+month.slice(-2)-1+delta;
 const y=year+Math.floor(m/12);
 if(y<1||y>9999)return month;
 return String(y).padStart(4,'0')+'-'+String(1+(m+12)%12).padStart(2,'0')
}
function planGantt11(rows){
 const month=pvMonth11(),today=day(),first=month+'-01';
 const n=month==='9999-12'?31:(Date.parse(pvStep11(month,1)+'-01')-Date.parse(first))/86400000;
 const last=month+'-'+n;
 const current=month===today.slice(0,7)?+today.slice(-2):0;
 const title=new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(first));
 const days=Array.from({length:n},(_,i)=>{
   const weekday=(new Date(first).getUTCDay()+i)%7;
   return '<span class="'+(i+1===current?'today':!weekday||weekday===6?'weekend':'')+'">'+(i+1)+'</span>'
 }).join('');
 const heading='<div class="pvNav11">'+ib('pl11Month','-1','chevron-left','Предыдущий месяц')+'<b>'+esc(title)+'</b>'+
  ib('pl11Month','1','chevron-right','Следующий месяц')+btn('pl11Month','0','Сегодня','btn')+'<span class="spacer"></span>'+
  '<span class="pvNote11">Полоса — период сбора · Ромб — срок сдачи</span></div>';
 const monthDay=s=>+s.slice(-2);
 const rowsHTML=rows.map(r=>{
  const {o}=r,from=o.plan?.start,to=o.plan?.end,deadline=o.due;
  const start=from&&from<first?1:monthDay(from||first),end=to&&to>last?n:monthDay(to||last);
  const title=o.plan?dt(from)+' – '+dt(to):deadline?'Сдать до '+dt(deadline):'Даты не выбраны';
  const bar=o.plan&&from<=last&&to>=first?'<span class="pvPeriod11 '+r.stage+'" style="grid-column:'+start+' / '+(end+1)+'">'+(end-start>2?number(r.pct)+'%':'')+'</span>':'';
  const due=deadline&&deadline>=first&&deadline<=last?'<i class="pvDue11'+(r.late?' late':'')+'" style="grid-column:'+monthDay(deadline)+'"></i>':'';
  const jump=bar||due?'':!r.end?'<span class="pvOutside11">Выбрать даты</span>':
     '<span class="pvOutside11">'+(r.end<first?'← '+dt(r.end):dt(from||r.end)+' →')+'</span>';
  return btn('ordToPlan',o.id,'<span class="pvTitle11"><b class="clip" translate="no">'+esc(o.name)+'</b><small>'+title+'</small></span>'+
   '<span class="pvDayGrid11">'+bar+due+jump+'</span>','pvTimeRow11',planBrief11(r))
 }).join('');
 return heading+'<div class="pvTimeWrap11"><div class="pvTime11" style="--days:'+n+';min-width:'+(230+n*23)+'px">'+
 '<div class="pvTimeRow11 pvDays11"><span>Заказ</span><div class="pvDayGrid11">'+days+'</div></div>'+rowsHTML+'</div></div>'
}
function planTable11(){
 const {plMode,plStage,plSearch}=planFilters11(),terms=fold(plSearch).split(' ').filter(Boolean);
 const matched=planRows11().filter(x=>regMatches7(x.o,terms));
 const rows=matched.filter(x=>!plStage||plMode==='board'||plStage===x.stage);
 const filters=plMode==='board'?'':'<div class="pills">'+[['','Все'],...planStages11].map(([k,n])=>{
  const num=matched.filter(r=>!k||r.stage===k).length;
  return btn('pl11Stage',k,n+'<span class="ncount">'+num+'</span>','pill '+(k===plStage?'on':''),'','aria-pressed="'+(k===plStage)+'"')
 }).join('')+'</div>';
 const modes='<div class="rToggle9">'+planModes11.map(([k,t,ic])=>btn('pl11Mode',k,ico(ic,14)+'<span>'+t+'</span>','',t,'aria-pressed="'+(plMode===k)+'"')).join('')+'</div>';
 return '<div class="bar rToolbar9 pvTools11">'+filters+'<div class="spacer"></div>'+modes+'</div>'+
  '<div class="bodyScroll pvScroll11">'+(!rows.length?empty('Подходящих планов нет','Измените запрос или этап.',btn('pl11Clear','','Сбросить фильтры','btn'),'list-filter'):
    plMode==='board'?planBoard11(rows):plMode==='gantt'?planGantt11(rows):planList11(rows))+'</div>'
}
function planner11(){
 const o=orderById7(f.orderId);
 if(f.opReviews)return reviewsPage17();
 if(f.opNight17)return nightPicker17();
 if(f.opLogic)return logicPage15();
 if(f.opHistory)return dailyPage15();
 if(f.opDemo)return opDemoPage15();
 if(f.opSim&&!o)return opPickSim15();
 if(o&&['review','active'].includes(o.stage))return flowPage16(o);
 if(o)return planningView9(o);
 const n=planOrders11().length;
 if(!n)return header('Планы смен',0)+'<div class="bodyScroll pvEmpty11">'+empty('Планов пока нет','Откройте заказ и возьмите его в работу. Здесь можно будет рассчитать смену и назначить операторов.',btn('go','orders','Открыть заказы','btn violet')+btn('op15Demo','',ico('chart-gantt',14)+'Пример смены','btn'),'calendar-range')+'</div>';
 return header('Планы смен',n,null,'<label class="pvSearch11">'+ico('search',14)+inp('plSearch11',f.plSearch||'','Заказ или владелец','id="plSearch11" type="search" aria-label="Поиск планов" maxlength="180"')+'</label>')+
  '<div id="pvContent11">'+planTable11()+'</div>'
}
document.addEventListener('input',e=>{
 if(view!=='planning'||e.target.id!=='plSearch11')return;
 f.plSearch=e.target.value;tabSave();$('#pvContent11').innerHTML=planTable11()
});
function plannerAct11(a,k){
 if(view!=='planning')return;
 const state=planFilters11();
 if(a==='pl11Mode'&&planModes11.some(([t])=>t===k)){state.plMode=k;if(k==='board')state.plStage=''}
 else if(a==='pl11Month')state.plMonth=+k?pvStep11(pvMonth11(),Number(k)):day().slice(0,7);
 else if(a==='pl11Stage')state.plStage=k;
 else if(a==='pl11Clear'){state.plSearch='';state.plStage=''}
 else if(a!=='pl11Home')return;
 go('planning',state)
}

