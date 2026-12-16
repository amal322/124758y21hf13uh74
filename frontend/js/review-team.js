/* Use the original itinerary and never mix personal setup with the crew
   preparation window. Assign recorded hours in hundredths as in Payroll. */
function rvTeamRows22(visits,items=[]){
 const rows=new Map(),signals=new Map(),seen=new Set();
 const clock=n=>Number.isInteger(n)&&n>=0&&n<=1440;
 const pair=(a,b)=>clock(a)&&clock(b)&&b>=a?[a,b]:null;
 const split=(units,n,i)=>Math.floor(units/n)+(i<units%n?1:0);
 for(const x of items){
  if(x.status==='resolved')continue;
  const ref=x.visit?.ref;
  if(!signals.has(ref))signals.set(ref,[]);
  signals.get(ref).push(x)
 }
 for(const v of visits){
  const {r,j}=v,base=v.base||j;
  if(!j?.crew?.length||r.approved16||seen.has(v.ref))continue;
  seen.add(v.ref);
  const log=(v.log||[]).filter(e=>!e.scope||e.scope===r.id);
  const timings=log.length===v.log?.length&&v.timings||rvTimings17(j,base,log);
  const {legs,start,done}=timings;
  const lead=j.crew[0].personId,closed=j.state==='done',halted=['issue','cancelled'].includes(j.state);
  const mobile=mobileMode17(j.mode)||j.mode==='self';
  const meet=legs.every(l=>clock(l.arrive))?Math.max(...legs.map(l=>l.arrive)):null;
  const release=halted?log.filter(e=>e.type==='issue'&&e.personId===lead).at(-1)?.minute??j.releasedAt:mobile?start:done;
  const planEnd=mobile?base.start:base.end;
  const units=closed&&lifeNumber8(j.actual)?lifeUnits8(j.actual):null;
  for(const [index,l] of legs.entries()){
   const {p,original,depart,arrive}=l,id=p.personId;
   if(f.rvPerson17&&f.rvPerson17!==id)continue;
   if(j.state==='cancelled'&&!clock(depart)&&!clock(arrive))continue;
   if(!rows.has(id))rows.set(id,{id,name:p.name||'Оператор',visits:[],alerts:new Map()});
   const person=rows.get(id);
   for(const x of signals.get(v.ref)||[]){
    if(!x.pid||x.pid===id||['issue','photo','start','done'].includes(x.event?.type))person.alerts.set(x.id,x)
   }
   const warnings=[];
   const road=pair(depart,arrive),prep=pair(meet,start),time=pair(depart,release);
   const own=r.setup25===true?l.setup25:null;
   const setup=own?own.minutes===null?null:pair(own.start,own.end):prep;
   if(own?.warning&&!halted)warnings.push(own.warning);
   const attended=clock(depart)||clock(arrive);
   if(!clock(depart)&&(clock(arrive)||closed||j.state==='recording'))warnings.push('Нет отметки выезда');
   if(!clock(arrive)&&(closed||j.state==='recording'))warnings.push('Нет отметки прибытия');
   if(closed&&!clock(start))warnings.push('Нет отметки старта');
   if(closed&&!clock(done))warnings.push('Нет отметки завершения');
   if(halted&&attended&&!clock(release))warnings.push('Неизвестно время отмены');
   if(closed&&units===null)warnings.push('Не указан объём сбора');
   if(clock(arrive)&&clock(depart)&&!road||clock(start)&&clock(meet)&&!prep||
      clock(depart)&&clock(release)&&!time||clock(start)&&clock(done)&&done<start)warnings.push('Нарушен порядок отметок');
   const personal=log.filter(e=>e.personId===id||e.personId===lead&&['start','done','issue','photo'].includes(e.type));
   if(['depart','arrive','start','done'].some(type=>personal.filter(e=>e.type===type).length>1))warnings.push('Повторные отметки');
   const sources=uniq(personal.map(e=>({telegram:'Telegram',manual:'Вручную',demo:'Учебные данные'})[e.source]||'Журнал смены'));
   person.visits.push({v,date:r.date,leg:l,mobile,meet,start,release,attended,halted,closed,warnings,sources,road,setup,time,own,
    planRoad:pair(original.depart,original.arrive),planSetup:pair(base.start-(base.setup??j.setup),base.start),planTime:pair(original.depart,planEnd),
    wait:own?own.warning?null:rvMin17(arrive,own.start):rvMin17(arrive,meet),watch:!mobile?rvMin17(start,done):null,
    units:units===null?null:split(units,legs.length,index),quota:lifeNumber8(j.hours)?split(lifeUnits8(j.hours),legs.length,index):null})
  }
 }
 // Union intervals by local calendar day, including overlapping projects.
 // Compare only measured visits to their original plan. Never turn an
 // absent timestamp into zero minutes, even when other visits have data.
 const duration=(list,key)=>{
  let end=0,date='',minutes=0;
  const spans=list.filter(x=>x[key]).sort((a,b)=>a.date.localeCompare(b.date)||a[key][0]-b[key][0]);
  for(const x of spans){
   const [a,b]=x[key];
   if(date!==x.date){date=x.date;end=0}
   if(key==='time'&&a<end&&a<b)x.warnings.push('Пересечение выездов. Совпавшие минуты учтены один раз.');
   minutes+=Math.max(0,b-Math.max(end,a));end=Math.max(b,end)
  }
  return spans.length?minutes:null
 };
 const compare=(list,key,plan)=>{
  const measured=list.filter(v=>v[key]);
  const sample=measured.length?measured:list;
  const actual=duration(measured,key),expected=sample.every(x=>x[plan])?duration(sample,plan):null;
  return {actual,plan:expected,count:measured.length,delta:actual===null||expected===null?null:actual-expected}
 };
 for(const row of rows.values()){
  const list=row.visits;
  for(const x of list)for(const alert of signals.get(rvKey17(x.v.r.id))||[])if(alert.pid===row.id)row.alerts.set(alert.id,alert);
  row.open=row.alerts.size;
  row.critical=[...row.alerts.values()].filter(x=>x.priority==='bad').length;
  row.road=compare(list,'road','planRoad');
  const individual=list.filter(v=>v.own);
  row.personal25=individual.length;
  row.setup=compare(individual.length?individual:list,'setup','planSetup');
  row.time=compare(list,'time','planTime');
  row.done=list.filter(v=>v.closed).length;
  row.share=list.some(v=>v.units!==null)?list.reduce((sum,v)=>sum+(v.units??0),0)/100:null;
  row.warn=list.filter(v=>v.warnings.length).length;
  row.orders=uniq(list.map(x=>x.v.r.orderId)).length;
  row.shifts=uniq(list.map(x=>x.date+'-'+shiftNo18(x.v.r))).length;
  const arrivals=list.filter(x=>x.road&&clock(x.leg.original.arrive));
  row.arrivals=arrivals.length;
  row.timely=arrivals.filter(x=>x.leg.arrive<=x.leg.original.arrive).length;
  list.sort((a,b)=>b.date.localeCompare(a.date)||(a.leg.depart??a.leg.original.depart)-(b.leg.depart??b.leg.original.depart))
 }
 return [...rows.values()].sort((a,b)=>b.critical-a.critical||b.open-a.open||b.warn-a.warn||a.name.localeCompare(b.name,'ru'))
}
const rvTeamTime22=n=>Number.isInteger(n)?pyTime21(n):'—';
function rvTeamDetail22(row){
 const title=(label,value,sub='')=>'<div><small>'+label+'</small><b>'+value+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
 const actual=(v,key)=>v[key]?rvTeamTime22(v[key][1]-v[key][0]):'—';
 const clock=(a,b)=>Number.isInteger(a)||Number.isInteger(b)?rvClock17(a)+'–'+rvClock17(b):'—';
 const times=(x,key,a,b)=>{
  const stamp=clock(a,b);
  const plan=x[key]?'План '+actual(x,key):'';
  return stamp==='—'?plan:stamp+(plan?'<br>'+plan:'')
 };
 return '<div class="rvtDetail22"><div class="rvtInfo22">'+
  '<span>Прибытия в срок <b>'+(row.arrivals?row.timely+' из '+row.arrivals:'—')+'</b></span>'+
  '<span>Измерено время <b>'+row.time.count+' из '+row.visits.length+'</b></span>'+
  (row.personal25?'<span>Личных замеров настройки <b>'+row.setup.count+' из '+row.personal25+'</b></span>':'')+
  '<span>Открыто сигналов <b>'+row.open+'</b></span></div>'+
  row.visits.map(x=>{
   const {v,leg}=x,{j,r}=v;
   const kind=x.halted?'Выезд прерван':x.mobile?'Автономно':'С сопровождением';
   const trip=esc(leg.p.from||'Место выезда')+' → '+esc(j.name);
   const phase=!x.attended&&x.halted?'Без выезда':esc(opStates15[j.state]||j.state);
   return '<article class="rvtTrip22"><div class="rvtHead22"><div><b>'+trip+'</b>'+
    '<small>'+dt(r.date)+' · '+shiftLabel18(r)+' · '+esc(v.order?.name||'Заказ')+' · '+kind+(x.sources.length?' · '+esc(x.sources.join(' · ')):'')+'</small></div>'+
    '<span class="rvTag17">'+phase+'</span>'+rvOpen17(v,'Выезд')+'</div>'+
    '<div class="rvtSplit22">'+
    title('Дорога',actual(x,'road'),times(x,'planRoad',leg.depart,leg.arrive))+
    title(x.own?'Личная настройка':'Подготовка бригады',actual(x,'setup'),times(x,'planSetup',x.own?x.own.start:x.meet,x.own?x.own.end:x.start))+
    title('Всего на выезде',actual(x,'time'),times(x,'planTime',leg.depart,x.attended?x.release:null))+
    title(x.mobile?'Ожидание':'Сопровождение',rvTeamTime22(x.mobile?x.wait:x.watch),x.mobile?'До настройки':'Во время записи')+
    title('Доля сбора',x.units===null?'—':hr7(x.units/100),x.quota===null?'':'План '+hr7(x.quota/100))+
    '</div>'+(x.warnings.length?'<div class="rvtWarn22">'+ico('circle-alert',13)+esc(x.warnings.join(' · '))+'</div>':'')+'</article>'
  }).join('')+'</div>'
}
function rvTeam22(visits,items=[]){
 const rows=rvTeamRows22(visits,items),people=new Map((f.demoReview17?[]:db.people||[]).map(p=>[p.id,p]));
 if(!rows.length)return '<div class="rvBlank17">'+ico('users-round',22)+'<b>Нет назначенных операторов</b><small>Выберите другую смену или измените фильтры.</small></div>';
 const cell=(label,value,sub='',cls='')=>'<span class="rvtVal22 '+cls+'"><small>'+label+'</small><b>'+value+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>';
 const metric=(label,m,tag='')=>{
  const diff=m.delta===null?'':m.delta===0?'По плану':(m.delta>0?'+':'−')+rvTeamTime22(Math.abs(m.delta));
  const hint=m.plan===null?'':m.actual===null?'План '+rvTeamTime22(m.plan):diff;
  return cell(label,rvTeamTime22(m.actual),[tag,hint].filter(Boolean).join(' · '),m.delta>0?'over':m.delta<0?'under':'')
 };
 return '<section class="rvt22"><div class="rvtLegend22">Суммарное время и отклонение от исходного плана по выездам с отметками. Прочерк означает, что замера нет.</div>'+
  '<div class="rvtGrid22 rvtLabels22"><span>Оператор</span><span>Завершено</span><span>Дорога</span><span>Настройка</span><span>Всё время</span><span>Доля сбора</span><span>Сигналы</span><span></span></div>'+
  rows.map(row=>{
   const expanded=f.rvMember22===row.id;
   const label=esc(row.name),person=people.get(row.id)||row;
   return btn('rv22Member',row.id,
    '<span class="rvtName22">'+avatar20(person,30)+'<span><b>'+label+'</b><small>'+count(row.orders,'заказ','заказа','заказов')+' · '+count(row.shifts,'смена','смены','смен')+'</small></span></span>'+
    cell('Завершено',row.done+' из '+row.visits.length,row.warn?'Сверить · '+row.warn:'',row.warn?'over':'')+
    metric('Дорога',row.road)+metric('Настройка',row.setup,row.personal25?'Личная':'Бригада')+metric('Всё время',row.time)+
    cell('Доля сбора',row.share===null?'—':hr7(row.share))+
    '<span class="rvtAlerts22 '+(row.critical?'critical':row.open?'active':'')+'">'+(row.open?ico('bell',12):'')+row.open+'</span>'+
    ico(expanded?'chevron-down':'chevron-right',14),'rvtGrid22 rvtButton22','Выезды · '+row.name,'aria-expanded="'+expanded+'"')+
    (expanded?rvTeamDetail22(row):'')
  }).join('')+
  '<div class="rvtLegend22">Личная настройка учитывается по двум отметкам оператора. Если в периоде есть такие смены, общая подготовка из прежних смен видна только в деталях. Время на автономном выезде заканчивается при запуске записи, с сопровождением — при её завершении. Часы сбора делятся поровну между участниками.</div></section>'
}

