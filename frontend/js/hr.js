/* The shift is a local-time availability window. Output hours and field
   wages use separate units. Existing staff without dispatch inherit the plan. */
function validDispatchPerson15(p){
 const d=p?.dispatch;
 if(d===undefined)return true;
 return !!d&&typeof d==='object'&&!Array.isArray(d)&&
  typeof d.base==='string'&&d.base.length<=150&&
  (d.lat===null&&d.lng===null&&!d.base||Number.isFinite(d.lat)&&Math.abs(d.lat)<=90&&Number.isFinite(d.lng)&&Math.abs(d.lng)<=180)&&
  Number.isInteger(d.start)&&Number.isInteger(d.end)&&d.start>=0&&d.end<=1440&&d.end>d.start&&
  (d.rate===null||isRate(d.rate))
}
const hrTime15=n=>Number.isFinite(n)?String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):'—';
function hrReadDispatch15(data){
 const value=k=>String(data.get(k)??'').trim();
 const parse=k=>{
  const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value(k));
  return m?Number(m[1])*60+Number(m[2]):null
 };
 const start=parse('hrStart15'),end=parse('hrEnd15'),base=value('hrBase15'),gps=value('hrGps15'),r=value('hrWage15');
 const rate=r?readRate(r):null;
 if(start===null||end===null)return {key:start===null?'hrStart15':'hrEnd15',error:'Задайте начало и конец смены.'};
 if(end&&end<=start)return {key:'hrEnd15',error:'Завершите смену позже начала в тот же день. Для полуночи укажите 00:00.'};
 if(r&&rate===null)return {key:'hrWage15',error:'Введите ставку за час выезда от 0 до 99 999 $ с точностью до цента.'};
 if(base&&!gps)return {key:'hrGps15',error:'Для своей точки укажите координаты. Чтобы выезжать с общей базы, оставьте оба поля пустыми.'};
 const point=gps?gpsInput(gps):[null,null];
 if(!point)return {key:'hrGps15',error:'Введите широту и долготу через запятую или укажите точку на карте.'};
 return {value:{start,end:end||1440,rate,base,lat:point[0],lng:point[1]}}
}
function hrDispatchForm15(p){
 const d=p?.dispatch;
 const time=(k,t,min)=>field(t,inp(k,hrTime15(min%1440),'','type="time" required'));
 const telegram=p&&typeof telegramReady15==='function'&&integr8.telegram?
  '<span class="hrBot15">'+ico('bot',14)+(telegramReady15(p.id)?'Telegram привязан':'Telegram не привязан')+'</span>':'';
 const bases=[];
 for(const row of operators20()){
  const b=row.dispatch;
  if(row.id!==p?.id&&b?.lat!=null&&!bases.some(([k])=>k===b.lat+','+b.lng))bases.push([b.lat+','+b.lng,b.base||b.lat+', '+b.lng])
 }
 const venues=(db.locs||[]).filter(l=>l.exact&&l.lat!=null).map(l=>[l.lat+','+l.lng,l.name]);
 const avail=bases.length||venues.length;
 return '<div class="hrCols10 three">'+time('hrStart15','Доступен с',d?.start??480)+time('hrEnd15','Доступен до',d?.end??1080)+
  field('Работа на выезде, $/ч',inp('hrWage15',d?.rate??'','Из плана','inputmode="decimal" maxlength="8"'))+'</div>'+
  '<p>В эти часы оператор может брать выезды по разным заказам в обеих сменах. Для полуночи укажите 00:00. Ставка применяется к времени в дороге и на площадке.</p>'+
  '<div class="hrBaseControls15"><b>Точка выезда</b>'+telegram+'<span class="spacer"></span>'+
   (avail?'<select aria-label="Подставить точку выезда" id="hrPresets15">'+opts([],null,'Выбрать точку…')+
   (bases.length?'<optgroup label="Точки команды">'+opts(bases,null)+'</optgroup>':'')+
   (venues.length?'<optgroup label="Проверенные локации">'+opts(venues,null)+'</optgroup>':'')+'</select>':'')+'</div>'+
  '<div class="hrCols10">'+field('Название',inp('hrBase15',d?.base,'Общая база из плана','maxlength="150"'))+
  field('Координаты или ссылка на карту',inp('hrGps15',d?.lat!=null?d.lat+', '+d.lng:'','Широта, долгота','maxlength="1000"'))+'</div>'+
  '<details id="hrGeo15"><summary>'+ico('map-pin',14)+'Указать на карте'+ico('chevron-down',13)+'</summary>'+
  '<div id="hrMap15"></div><p>Нажмите на точку выезда или перетащите метку к нужному входу.</p></details>'
}
document.addEventListener('change',e=>{
 const x=e.target;
 if(view==='people'&&x.id==='hrSortSmall15'){
  const [key,reverse]=x.value.split('|');
  f.hrSort=key;f.hrReverse=reverse==='1';render(true);return
 }
 if(view!=='people'||x.form?.id!=='hrForm10')return;
 const form=x.form.elements;
 if(x.id==='hrPresets15'&&x.value){
  form.hrGps15.value=x.value.replace(',',', ');
  form.hrBase15.value=x.selectedOptions[0].textContent.slice(0,150);
  x.selectedIndex=0
 }else if(x.name!=='hrGps15')return;
 if(mapobj&&$('#hrGeo15')?.open){
  const pair=gpsInput(form.hrGps15.value.trim());if(pair)mapobj.show(...pair)
 }
});
document.addEventListener('toggle',e=>{
 const x=e.target;
 if(view==='people'&&f.hrKpi&&x.isConnected&&x.dataset?.hrPerson15){
  // An incoming event redraws the table. Keep the inspected routes open.
  const ids=new Set(f.hrOpen15||[]),key=x.dataset.hrPerson15;
  if(ids.has(key)!==x.open){
   if(x.open)ids.add(key);else ids.delete(key);
   f.hrOpen15=[...ids];tabSave()
  }
  return
 }
 if(x.id!=='hrGeo15'||!x.isConnected||view!=='people')return;
 mapobj?.destroy();mapobj=null;
 if(!x.open)return;
 const controls=$('#hrForm10').elements,txt=controls.hrBase15.value.trim();
 const place=db.locs.find(l=>txt&&l.city&&fold(txt).includes(fold(l.city)))||db.locs[0];
 const [lat,lng]=gpsInput(controls.hrGps15.value.trim())||[null,null];
 mapobj=startPicker($('#hrMap15'),{lat,lng,city:place?.city,country:place?.country,
  onPick:(a,b)=>{controls.hrGps15.value=a+', '+b;$('.hrError10').textContent=''}
 })
},true);
function hrTabs15(month){
 const choice=(key,label,icon,on)=>btn(key,'',ico(icon,14)+label,'pill'+(on?' on':''),'','aria-pressed="'+on+'"');
 const schedule=!!f.hrSchedule18;
 const daily=schedule||!!(f.hrKpi&&lifeDate8(f.hrDate)&&f.hrDate.startsWith(month+'-'));
 const date=daily&&lifeDate8(f.hrDate)?f.hrDate:day();
 const period=schedule?(date!==day()?btn('hr10Schedule',day(),'Сегодня','txt link'):'')+
  ib('hr10Schedule',opPlus15(date,-1),'chevron-left','Предыдущий день'):
  f.hrKpi?'<div class="rToggle9" role="group" aria-label="Период">'+
  btn('hr10Period','day','День','','','aria-pressed="'+daily+'"')+
  btn('hr10Period','month','Месяц','','','aria-pressed="'+!daily+'"')+'</div>':'';
 return '<div class="bar hrTabs15"><div class="pills">'+choice('hr10Team','Команда','users-round',false)+
  choice('hr10Schedule','Загрузка','calendar-range',schedule)+
  choice('hr10Kpi','Выезды и KPI','route',!!f.hrKpi)+choice('org20Pay','Payroll','wallet',!!f.hrPay20&&!f.hrKpi&&!schedule)+'</div><span class="spacer"></span>'+
  ((f.hrKpi&&f.kpi31?.demo)?'':'<div class="hrPeriod15">'+period+(daily?inp('hrDate15',date,'','type="date" id="hrDate15" aria-label="Дата выездов" required'):
   '<label>'+(f.hrKpi?'':'Месяц ')+inp('month',month,'','type="month" id="hrMonth10" aria-label="Выбрать месяц" required')+'</label>')+
  (schedule?ib('hr10Schedule',opPlus15(date,1),'chevron-right','Следующий день'):'')+'</div>')+'</div>'
}
// One row per employee. Only the drive, setup and any required supervision
// occupy an operator. Recording may continue when that person has left.
function hrDaySchedule18(people,runs,date){
 const weekday=(new Date(date+'T00:00Z').getUTCDay()+6)%7;
 const rows=new Map(people.map(person=>{
  const off=!operator20(person)?'Выезды отключены':person.paused?'Вне планирования':!person.week.includes(weekday)?'Выходной':
   person.capacity<=person.external?'Нет доступного объёма':'';
  return [person.id,{person,off,legs:[],busy:0,orders:new Set()}]
 }));
 const orders=new Set(),assigned=new Set();
 let visits=0,assignments=0;
 for(const r of runs){
  if(r.date!==date)continue;
  for(const j of r.jobs){
   if(j.state==='cancelled'||j.state==='issue'&&j.neverDeparted)continue;
   let used=false;
   for(const leg of j.crew){
    const row=rows.get(leg.personId);
    if(!row)continue;
    const span=span18(j,leg,r.events||[]);
    if(!span)continue;
    const from=span.start,to=span.end;
    if(!Number.isFinite(to)||!Number.isFinite(from)||to<from)continue;
    row.legs.push({from,to,r,j,leg,shift:shiftNo18(r)});
    row.orders.add(r.orderId);orders.add(r.orderId);assigned.add(leg.personId);
    assignments++;used=true
   }
   if(used)visits++
  }
 }
 for(const row of rows.values()){
  row.legs.sort((a,b)=>a.from-b.from||a.to-b.to);
  let last=0;
  for(const v of row.legs){
   v.overlap=last>v.from;
   row.busy+=Math.max(0,v.to-Math.max(last,v.from));
   last=Math.max(last,v.to)
  }
 }
 return {rows:[...rows.values()].filter(row=>operator20(row.person)||row.legs.length).sort((a,b)=>+!a.legs.length-+!b.legs.length||+!!a.off-+!!b.off||a.person.name.localeCompare(b.person.name,'ru')),
  operators:assigned.size,orders:orders.size,visits,assignments}
}
function hrScheduleView18(people){
 const date=lifeDate8(f.hrDate)?f.hrDate:day();
 const dayPlan=hrDaySchedule18(people,capacityRuns16(),date);
 const orders=new Map(db.orders.map(o=>[o.id,o.name]));
 const metric=(t,n)=>'<span>'+t+'<b>'+n+'</b></span>';
 const mins=t=>[Math.floor(t/60)?Math.floor(t/60)+' ч':'',t%60?t%60+' мин':''].filter(Boolean).join(' ')||'0 мин';
 const range=(a,b)=>hrTime15(a)+'–'+hrTime15(b);
 const item=v=>{
  const {r,j,leg,from,to}=v;
  const status=r.approved16?'Подтверждено':opStates15[j.state];
  return btn('hr10OpenRun',r.id,'<span class="hrWhen18"><b>'+range(from,to)+'</b><small class="hrShift18 s'+v.shift+'">'+shiftLabel18(r)+'</small></span>'+
   '<span><b>'+esc(orders.get(r.orderId)||'Заказ')+'</b><small>'+esc(leg.from)+' → '+esc(j.name)+(j.state!=='issue'&&leg.handoff18?.min?' → '+esc(leg.handoff18.to):'')+'</small></span>'+
   '<span class="hrStage18'+(v.overlap||j.state==='issue'?' late7':'')+'">'+(v.overlap?'Пересечение':esc(status))+'</span>'+ico('chevron-right',14),
   'hrSlot18','Открыть план · '+shiftLabel18(r)+' · '+(orders.get(r.orderId)||'Заказ'))
 };
 const line=row=>{
  const {person:p,off,legs,busy,orders:projects}=row;
  const availability=off||(p.dispatch?range(p.dispatch.start,p.dispatch.end):'По графику смены');
  return '<div class="hrPerson18">'+btn('hr10Edit',p.id,'<b translate="no">'+esc(p.name)+'</b><small>'+availability+'</small>'+
   (legs.length?'<small>'+count(projects.size,'заказ','заказа','заказов')+' · '+mins(busy)+'</small>':''),
   'hrWho18','Открыть карточку')+
   '<div>'+(legs.length?legs.map(item).join(''):'<span class="hrRest18">'+(off?'—':'Нет назначений')+'</span>')+'</div></div>'
 };
 return '<section class="bodyScroll hrRoster10 hrSchedule18"><div class="hrCounts15">'+
  metric('Операторов на выездах',dayPlan.operators+' из '+dayPlan.rows.length)+metric('Заказы',dayPlan.orders)+
  metric('Выезды',dayPlan.visits)+metric('Назначения',dayPlan.assignments)+'</div>'+
  '<p>Здесь собраны подтверждённые и запущенные смены всех заказов. Время оператора включает дорогу, настройку и сопровождение. Один выезд бригады даёт по назначению каждому участнику.</p>'+
  (dayPlan.rows.length?dayPlan.rows.map(line).join(''):empty('Нет операторов','Добавьте сотрудника и включите участие в выездах.','','users-round'))+'</section>'
}
