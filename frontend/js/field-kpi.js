/* KPI read model. The launch plan stays frozen, actual events stay attached
   to their scope, visit and actor. Nothing here updates pay or availability. */
const kClock31=t=>Number.isInteger(t)&&t>=0&&t<=1440;
const kDiff31=(from,to)=>kClock31(from)&&kClock31(to)&&from<=to?to-from:null;
function kMedian31(list){
 if(!list.length)return null;
 const v=[...list].sort((a,b)=>a-b),n=v.length;
 return (v[Math.floor(n/2)]+v[Math.floor((n-1)/2)])/2
}
const kSource31=e=>({telegram:'Telegram',manual:'Вручную',demo:'Пример'})[e.source]||'Журнал';
const kSplit31=(u,n,i)=>Math.floor(u/n)+(i<u%n?1:0);
function kVisit31(r,j,c,index,base,events,today,now){
 const pid=c.personId,lead=j.crew[0].personId,personal=events.filter(e=>e.personId===pid);
 const common=events.filter(e=>e.personId===lead);
 const leg=base.crew?.find(p=>p.personId===pid)||c;
 const closed=j.state==='done',halted=j.state==='issue',started=closed||j.state==='recording';
 const mobile=mobileMode17(j.mode)||j.mode==='self';
 const issued=common.filter(e=>e.type==='issue'),tech=r.setup25===true;
 const flags=[],read=(list,type)=>{
  const hits=list.filter(e=>e.type===type);
  if(hits.length>1)flags.push('Дубль · '+opLabels15[type]);
  return hits.length===1&&kClock31(hits[0].minute)?hits[0].minute:null
 };
 const depart=read(personal,'depart'),arrive=read(personal,'arrive'),
  begin=tech?read(personal,'setupStart'):null,end=tech?read(personal,'setupEnd'):null,
  photo=read(common,'photo'),start=read(common,'start'),done=read(common,'done');
 const stop=issued.at(-1)?.minute??j.releasedAt;
 const release=halted?(kClock31(stop)?stop:null):mobile?start:done;
 const endPlan=mobile?base.start:base.end,prepPlan=base.setup??j.setup;
 const plan=closed&&lifeNumber8(j.hours)?lifeUnits8(j.hours):null;
 const units=closed&&lifeNumber8(j.actual)?lifeUnits8(j.actual):null;
 const until=halted||started||r.date<today;
 // A failed outing before departure has no attendance requirement. Missing
 // marks after the lead launches are visible even if the helper never tapped.
 if(depart===null&&(arrive!==null||started||(!halted&&r.date<today)))flags.push('Нет выезда');
 if(arrive===null&&(started||begin!==null||(!halted&&r.date<today)))flags.push('Нет прибытия');
 if(tech){
  if(begin===null&&(end!==null||started||(!halted&&r.date<today)))flags.push('Нет начала настройки');
  if(end===null&&(started||begin!==null&&until||(!halted&&r.date<today)))flags.push('Нет конца настройки')
 }
 if(started&&start===null)flags.push('Нет старта записи');
 if(closed&&done===null)flags.push('Нет завершения записи');
 if(!closed&&!halted&&r.date<today)flags.push('Выезд не закрыт');
 if(closed&&units===null)flags.push('Нет объёма записи');
 if(closed&&plan!==null&&units!==null&&units<plan)flags.push('Недобор бригады '+hr7((plan-units)/100));
 const personalOrder=[depart,arrive,begin,end,start,done].filter(kClock31);
 const invalid=personalOrder.some((v,i)=>i&&v<personalOrder[i-1]);
 if(invalid)flags.push('Проверьте порядок отметок');
 const road=kDiff31(depart,arrive),roadPlan=kDiff31(leg.depart,leg.arrive);
 const active=kDiff31(depart,release);
 const setup=!tech||invalid||halted?null:rvPersonalSetup25(events,pid,arrive,start).minutes;
 const wait=kDiff31(arrive,begin),after=kDiff31(end,start),record=kDiff31(start,done);
 const personalEnd=mobile&&started||closed||halted;
 const limit=Number(r.cfg?.late16??15);
 const step=halted?'Сбой':closed?'Завершён':started?(mobile?'Передано':'Сопровождение'):
  end!==null||photo!==null&&!index?'К запуску':begin!==null?'Настройка':arrive!==null?'На месте':depart!==null?'В пути':'К выезду';
 const current=(!personalEnd&&r.date===today&&depart!==null)?(started?start:end??begin??arrive??depart):null;
 const elapsed=kDiff31(current,now);
 if(limit>0&&setup!==null&&setup>=prepPlan+limit)flags.push('Настройка дольше плана на '+(setup-prepPlan)+' мин');
 if(limit>0&&road!==null&&roadPlan!==null&&road>=roadPlan+limit)flags.push('Дорога дольше плана на '+(road-roadPlan)+' мин');
 if(limit>0&&depart!==null&&depart-leg.depart>=limit)flags.push('Выезд позже плана на '+(depart-leg.depart)+' мин');
 if(limit>0&&step==='Настройка'&&elapsed!==null&&elapsed>=prepPlan+limit)flags.push('Затянулась настройка');
 if(limit>0&&step==='В пути'&&elapsed!==null&&roadPlan!==null&&elapsed>=roadPlan+limit)flags.push('Задержка в пути');
 if(limit>0&&step==='К выезду'&&r.date===today&&now>=c.depart+limit)flags.push('Нет выезда по графику');
 if(limit>0&&r.date===today&&step==='На месте'&&tech&&now>=Math.max(arrive,j.start-j.setup)+limit)flags.push('Не отмечено начало настройки');
 if(limit>0&&r.date===today&&started&&!closed&&now>=j.end+limit)flags.push('Нет отчёта о завершении записи');
 const shared=events.filter(e=>e.personId===pid||e.personId===lead&&['start','photo','done','issue'].includes(e.type));
 return {r,j,c,leg,base,pid,lead,index,tech,date:r.date,shift:shiftNo18(r),orderId:r.orderId,step,current,elapsed,
  closed,halted,mobile,started,issued,personalEnd,flags,shared,depart,arrive,begin,end,photo,start,done,release,
  planTime:kDiff31(leg.depart,endPlan),active,road,roadPlan,wait,after,record,setup,prepPlan,
  arrival:road!==null&&kClock31(leg.arrive)?arrive-leg.arrive:null,
  incident:halted||!!issued.length,units,plan,share:units===null?null:kSplit31(units,j.crew.length,index),
  quota:plan===null?null:kSplit31(plan,j.crew.length,index),sources:uniq(personal.map(kSource31))}
}
function kPerson31(person,visits){
 // Union employee time by day across concurrent projects and both shifts.
 let active=0,n=0,last=null,finished=0,visited=0;
 const times=visits.filter(v=>v.active!==null).sort((a,b)=>a.date.localeCompare(b.date)||a.depart-b.depart);
 for(const v of times){
  if(last?.date!==v.date)last=null;
  const boundary=Math.max(last?.release??0,v.depart);
  if(boundary>v.depart&&v.active>0){
   const msg='Пересечение выездов';
   if(!last.flags.includes(msg))last.flags.push(msg);
   v.flags.push(msg)
  }
  v.net=Math.max(0,v.release-boundary);
  active+=v.net;n++;
  if(!last||last.release<v.release)last=v
 }
 const measured=[],road=[],arrivals=[],output=[];
 for(const v of visits){
  if(v.closed)finished++;
  if(v.depart!==null)visited++;
  if(v.road!==null&&v.roadPlan!==null)road.push(v);
  if(v.arrival!==null)arrivals.push(v);
  if(v.share!==null)output.push(v);
  if(v.setup!==null&&kClock31(v.prepPlan))measured.push(v)
 }
 const sum=(list,key)=>list.reduce((total,v)=>total+v[key],0);
 const setup=kMedian31(measured.map(v=>v.setup)),delta=kMedian31(measured.map(v=>v.setup-v.prepPlan));
 const timely=arrivals.filter(v=>v.arrival<=0).length;
 const missing=visits.filter(v=>v.flags.length||v.incident);
 const ongoing=visits.filter(v=>!v.personalEnd&&v.current!==null);
 const expected=visits.filter(v=>v.tech&&v.started);
 const complete=expected.filter(v=>v.road!==null&&v.setup!==null);
 visits.sort((a,b)=>b.date.localeCompare(a.date)||a.c.depart-b.c.depart);
 return {person,visits,visited,finished,active:n?active:null,spans:n,ongoing,missing,measured,setup,delta,
  road:road.length?sum(road,'road')/road.length:null,travel:road.length?(sum(road,'road')-sum(road,'roadPlan'))/road.length:null,
  roadN:road.length,timely,arrivals:arrivals.length,complete:complete.length,expected:expected.length,
  output:output.length?sum(output,'share')/100:null,quota:output.length&&output.every(v=>v.quota!==null)?sum(output,'quota')/100:null}
}
function fieldKpi31(people,runs,month,date='',filter={},today=day(),now=opMinute15()){
 const staff=new Map(people.map(p=>[p.id,{person:p,visits:[]}]));
 const jobs=[],orders=new Set(),processes=new Set();
 for(const r of runs||[]){
  if(r.approved16||!r.date.startsWith(month+'-')||date&&r.date!==date)continue;
  const initial=new Map((r.baseline||[]).map(b=>[b.id,b])),events=new Map();
  for(const e of r.events||[]){
   if(e.scope&&e.scope!==r.id)continue;
   if(!events.has(e.jobId))events.set(e.jobId,[]);
   events.get(e.jobId).push(e)
  }
  for(const j of r.jobs){
   if(j.state==='cancelled'||!j.crew.length)continue;
   orders.add(r.orderId);if(j.process)processes.add(j.process);
   if(filter.order&&filter.order!==r.orderId||filter.shift&&+filter.shift!==shiftNo18(r)||
      filter.process&&filter.process!==j.process)continue;
   const base=initial.get(j.id)||j.baseline||j,log=events.get(j.id)||[];
   const crew=j.crew.map((c,i)=>{
    if(!staff.has(c.personId))staff.set(c.personId,{person:{id:c.personId,name:c.name||'Оператор'},visits:[]});
    const item=kVisit31(r,j,c,i,base,log,today,now);
    staff.get(c.personId).visits.push(item);
    return item
   });
   jobs.push(crew)
  }
 }
 const rows=[...staff.values()].filter(x=>x.visits.length||operator20(x.person)).map(x=>kPerson31(x.person,x.visits));
 const team=rows.filter(r=>r.visits.length),legs=team.flatMap(r=>r.visits);
 const closed=jobs.filter(crew=>crew[0].closed),finals=closed.filter(crew=>crew[0].units!==null);
 const total=(list,key)=>list.reduce((s,x)=>s+x[key],0);
 return {rows,orders,processes,team:team.length,count:jobs.length,closed:closed.length,actual:finals.reduce((s,c)=>s+c[0].units,0)/100,
  quota:finals.reduce((s,c)=>s+(c[0].plan||0),0)/100,recorded:finals.length,
  flags:jobs.filter(group=>group.some(v=>v.flags.length||v.incident)).length,incidents:jobs.filter(group=>group[0].incident).length,
  complete:total(team,'complete'),expected:total(team,'expected'),timely:total(team,'timely'),arrivals:total(team,'arrivals'),
  measured:legs.filter(v=>v.setup!==null).length,ongoing:team.filter(row=>row.ongoing.length).length}
}
// A group assignment has no device count per person. Compare only solo,
// uninterrupted work for the same process and attendance requirement.
function kPace31(visits){
 const byProcess=new Map();
 for(const v of visits){
  if(!v.closed||!v.tech||v.incident||v.j.crew.length!==1||!(v.j.devices>0)||
    v.setup===null||v.road===null||v.record===null||v.flags.includes('Пересечение выездов'))continue;
  const key=JSON.stringify([v.j.process,v.mobile]);
  if(!byProcess.has(key))byProcess.set(key,[]);
  byProcess.get(key).push(v)
 }
 return [...byProcess.values()].map(group=>{
  const samples=group.map(v=>v.setup/v.j.devices),plans=group.map(v=>v.prepPlan/v.j.devices);
  const over=group.filter(v=>v.setup>v.prepPlan).length;
  return {name:group[0].j.process,mobile:group[0].mobile,n:group.length,onTime:group.length-over,
   pace:kMedian31(samples),target:kMedian31(plans),devices:group.reduce((a,v)=>a+v.j.devices,0)}
 })
}
