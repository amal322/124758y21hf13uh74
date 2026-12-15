/* Reviews derives alerts from the shift journal. None of these checks changes
   a shift, a location, a timesheet or a payment. The original milestone key
   doubles as the key for its elapsed time to avoid two notices for one delay. */
const rvCategories22={time:'Сроки',reserve:'Резерв',volume:'Сбор',route:'Маршруты',telegram:'Telegram'};
function rvNote22(x,text){
 if(text&&!(x.text||'').split('\n').includes(text))x.text=[x.text,text].filter(Boolean).join('\n')
}
function rvIssue22(x){
 const {visit:v,event:e}=x,j=v.j;
 const incidents=v.log.filter(t=>t.type==='issue');
 const latest=incidents.at(-1)===e,missing=e.free-e.moved;
 const next=v.r.jobs.filter(n=>Array.isArray(e.replacements)&&e.replacements.includes(n.id));
 const used=new Set(v.r.jobs.map(n=>n.siteId));
 const ready=n=>n.reserves?.some(b=>!used.has(b.siteId)&&!b.blockers?.length&&b.devices>0&&b.hours>0);
 x.category22='reserve';
 if(missing>0){
  x.priority='bad';
  if(latest&&!ready(j))rvNote22(x,j.fromJob?'Резерв исчерпан. Для этой замены нет следующей проверенной площадки.':'В плане нет свободной проверенной площадки для оставшихся устройств.');
  x.advice22='Уточните, где находятся устройства. Проверьте остаток по этому процессу и согласуйте другой выезд с диспетчером.'
 }else if(next.some(n=>n.state==='issue')){
  x.advice22='Проверьте следующий сбой в цепочке замен и последний маршрут оператора.'
 }else{
  x.advice22='Сверьте новый маршрут и проверьте, подтвердили ли операторы начало записи.'
 }
 if(next.some(n=>!opDone15(n)&&n.state!=='recording'&&!ready(n)))
  rvNote22(x,'Для замены нет следующей свободной площадки в плане. Подготовьте дополнительный резерв.');
 // Frozen per-event moves retain the original booking even when that
 // replacement has itself been replaced. Never count the same lost hours twice.
 let units=lifeUnits8(j.originalHours??v.base.hours),devices=j.originalDevices??v.base.devices;
 let released;
 for(const event of incidents){
  if(!devices||event.free>devices)return;
  const left=Math.round(units*(devices-event.free)/devices);
  if(event===e)released=units-left;
  units=left;devices-=event.free
 }
 if(!Number.isInteger(released)||devices!==j.devices||units!==lifeUnits8(j.hours))return;
 const moves=Array.isArray(e.moves17)?e.moves17:[];
 if(!moves.every(m=>lifeNumber8(m?.hours)&&Number.isInteger(m.devices)&&m.devices>0)||moves.reduce((n,m)=>n+m.devices,0)!==e.moved)return;
 const lost=released-moves.reduce((n,m)=>n+lifeUnits8(m.hours),0);
 if(lost>0){
  rvNote22(x,'При этом переносе осталось без покрытия '+hr7(lost/100)+' из '+hr7(released/100)+'.');
  x.priority='bad';
  if(!missing)x.advice22='Устройства распределены, но длительность записи меньше плана. Сверьте остаток по процессу и запланируйте недостающие часы.'
 }
}
function rvGuide22(x){
 const e=x.event;
 let kind;
 try{kind=JSON.parse(x.id)[2]}catch{}
 if(kind==='issue')return rvIssue22(x);
 if(['reject','sync','night'].includes(kind)){
  x.category22='telegram';
  x.advice22=kind==='reject'?'Сверьте время и порядок отметок с оператором. При необходимости внесите подтверждённый факт вручную.':
   kind==='night'?'Проверьте привязку оператора к боту и повторите отправку брифа.':'Проверьте подключение бота и очередь заданий перед повторной отправкой.'
 }else if(kind==='blocked'||x.title==='Изменился график'){
  x.category22='route';
  x.advice22=kind==='blocked'?'Устраните причину блокировки и повторно проверьте выезд до отправки оператора.':
   'Сверьте новое время следующих выездов и убедитесь, что операторы получили обновлённый маршрут.'
 }else if(e?.type==='done'&&e.hours<x.visit.j.hours){
  x.category22='volume';
  x.advice22='Проверьте причину недобора. Недостающие часы уже входят в остаток заказа, учтите их в следующей смене.'
 }else{
  x.category22='time';
  x.advice22=!e?'Уточните статус у оператора и проверьте последнюю отметку в журнале.':
    e.type==='done'?'Проверьте возврат устройств и переход оператора к следующей задаче.':
    'Сверьте время следующего выезда и оставшееся окно записи на площадке.'
 }
}
function rvAugment22(feed,at=Date.now()){
 const {items,visits,prefs}=feed,today=opDay15(at),now=opMinute15(at),keys=new Map(),blocked=new Map(),intervals=new Map();
 for(const x of items){
  if(!x.category22)rvGuide22(x);
  keys.set(x.id,x);
  if(x.title==='Выезд заблокирован')blocked.set(x.visit.ref,x)
 }
 function add(v,key,minute,title,category22,advice22,priority='bad',pid='',event=null){
  const id=rvKey17(v.r.id,v.j.id,...key);
  if(keys.has(id))return keys.get(id);
  const meta=prefs.entries[id],status=Object.hasOwn(rvLabels17,meta?.status)?meta.status:'new';
  const x={visit:v,id,minute,status,title,text:'',priority,pid,event,at:meta?.at,category22,advice22};
  keys.set(id,x);items.push(x);
  return x
 }
 for(const v of visits){
  const {r,j,timings:t,log}=v;
  // The isolated Reviews example shows its own measured durations. It has
  // no wall clock, and normal training shifts keep their timing checks off.
  const sample=prefs.fixture===true&&r.sample22===true;
  if(!sample&&(v.rehearsal||r.date>today)||r.approved16||j.state==='cancelled'||j.neverDeparted)continue;
  const active=sample||(r.launchedAt16?at>=r.launchedAt16:r.live||r.events.length);
  if(!active)continue;
  const past=!sample&&r.date<today,cutoff=sample||past?1440:now,late=r.cfg.late16??15;
  if(past&&!opDone15(j)){
   const x=blocked.get(v.ref)||add(v,['unclosed22'],r.cfg.end,'Выезд остался открытым','route',
    'Сверьте с бригадой статус записи, фактические часы и возврат устройств. Проверьте отметки до закрытия дня.');
   rvNote22(x,'Плановая смена закончилась в '+rvClock17(r.cfg.end)+'. Последний статус — «'+opStates15[j.state]+'».')
  }
  const milestone=(type,pid)=>log.find(e=>e.type===type&&e.personId===pid);
  const lead=j.crew[0].personId;
  const duration=(type,pid,plan,fact,label,advice)=>{
   if(late<=0||!Number.isInteger(plan)||!Number.isInteger(fact)||fact-plan<late)return;
   const event=milestone(type,pid);
   if(!event||event.minute>cutoff)return;
   const x=add(v,[type,pid],event.minute,label+' дольше плана на '+(fact-plan)+' мин','time',advice,'warn',pid,event);
   rvNote22(x,label+' · план '+plan+' мин, факт '+fact+' мин (+'+(fact-plan)+' мин).')
  };
  duration('start',lead,t.setupPlan,t.setup,'Настройка','Уточните причину задержки настройки и проверьте доступное время записи.');
  for(const leg of t.legs){
   const pid=leg.p.personId;
   duration('arrive',pid,leg.plan,leg.road,'Дорога','Проверьте следующий маршрут и заложенное время на переезд.');
   if(sample)continue;
   // Actual time only. An unattended recording never blocks a legitimate
   // second order, even when the device stays out until the end of the day.
   const end=j.state==='issue'?j.releasedAt:mobileMode17(j.mode)||j.mode==='self'?t.start:t.done;
   if(!Number.isInteger(leg.depart)||!Number.isInteger(end)||leg.depart>=end||end>cutoff)continue;
   const k=rvKey17(r.date,pid);
   if(!intervals.has(k))intervals.set(k,[]);
   intervals.get(k).push({v,pid,from:leg.depart,end,event:milestone('depart',pid)})
  }
  if(!sample&&j.state==='recording'&&late>0&&Number.isInteger(t.start)&&t.start<=cutoff&&!past){
   const close=Math.min(r.cfg.end,j.close??1440),needed=t.start+j.end-j.start;
   if(needed-close>=late){
    const x=add(v,['start',lead],t.start,'Запись может выйти за доступное время','time',
     'Уточните доступное время на площадке и пересчитайте объём, который реально собрать до закрытия.','bad',lead,milestone('start',lead));
    x.priority='bad';
    rvNote22(x,'Окно записи до '+rvClock17(close)+'. При плановой длительности не хватит '+(needed-close)+' мин.')
   }
  }
 }
 for(const legs of intervals.values()){
  let previous;
  for(const leg of legs.sort((a,b)=>a.from-b.from||a.v.ref.localeCompare(b.v.ref))){
   if(previous&&previous.end>leg.from&&previous.v.ref!==leg.v.ref){
    const x=add(leg.v,['overlap22',leg.pid,previous.v.ref],leg.from,'Время работы пересекается','route',
     'Сверьте отметки обоих выездов с оператором. Проверьте интервал в Payroll до утверждения расчёта.','bad',leg.pid,leg.event);
    rvNote22(x,'Пересечение с выездом «'+previous.v.j.name+'» · '+rvClock17(leg.from)+'–'+rvClock17(Math.min(previous.end,leg.end))+'.')
   }
   if(!previous||previous.end<leg.end)previous=leg
  }
 }
 return feed
}

