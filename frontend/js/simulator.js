/* Costs belong to the assignment, not its alternatives. A worker can appear
   on several jobs. Overlaps count once per worker, never once per device.
   The forecast is isolated from operational assignments and client acceptance. */
const simRound15=n=>Math.round((n+1e-10)*100)/100+0;
function cost15(run,actual=false,progress=false){
 const cfg=run?.cfg||{},legs=new Set(),people=new Map(),events=new Map(),unknown=new Set();
 for(const e of run?.events||[]){
  if(!Number.isFinite(e.minute))continue;
  if(!events.has(e.jobId))events.set(e.jobId,[]);
  events.get(e.jobId).push(e)
 }
 let site=0,hours=0,km=0,labor=0,minutes=0,devices=0,approx=false;
 for(const j of run?.jobs||[]){
  const stops=['issue','cancelled'].includes(j.state),ev=events.get(j.id)||[];
  const stamp=(type,pid)=>ev.find(e=>e.type===type&&(!pid||pid===e.personId))?.minute;
  const incident=ev.filter(e=>e.type==='issue').at(-1)?.minute??j.releasedAt;
  if(stops&&(j.neverDeparted||incident==null&&!ev.length))continue;
  if(actual&&j.state!=='done'&&!stops)continue;
  const closed=actual||progress&&j.state==='done';
  const h=stops?0:closed?j.actual:j.hours;
  if(h>0){
   hours+=h;devices+=j.devices||0;
   if(Number.isFinite(j.rate))site+=simRound15(h*j.rate);else unknown.add('ставка площадки')
  }
  for(const leg of j.crew||[]){
   const pid=leg.personId;
   const departed=stamp('depart',pid);
   if(stops&&departed==null&&stamp('arrive',pid)==null&&ev.some(e=>e.type==='depart'))continue;
   const out=closed||stops||progress?departed??leg.depart:leg.depart;
   const release=stops?incident:closed?stamp(['assisted','unknown'].includes(j.mode)?'done':'start'):undefined;
   const transfer=!stops&&!closed?leg.handoff18:null;
   const until=release??Math.max(leg.free,leg.projectedFree??0,transfer?.end??0);
   if(stops&&incident!=null&&incident<out)continue;
   if((closed||stops)&&(departed==null||release==null))approx=true;
   const key=JSON.stringify([pid,leg.depart,leg.arrive,leg.from,j.siteId]);
   if(!legs.has(key)){
    if(!leg.unknown&&Number.isFinite(leg.km))km+=leg.km;else unknown.add('расстояние');
    if(transfer){
     if(!transfer.unknown&&Number.isFinite(transfer.km))km+=transfer.km;else unknown.add('расстояние')
    }
    legs.add(key)
   }
   const wage=leg.rate??db.people.find(p=>p.id===pid)?.dispatch?.rate??cfg.wage;
   if(!people.has(pid))people.set(pid,[]);
   if(Number.isFinite(out)&&Number.isFinite(until)&&until>=out)people.get(pid).push([out,until,wage]);
   else unknown.add('время оператора')
  }
 }
 for(const periods of people.values()){
  let through=-Infinity;
  for(const [from,to,wage] of periods.sort((a,b)=>a[0]-b[0])){
   const paid=Math.max(0,to-Math.max(through,from));through=Math.max(to,through);
   minutes+=paid;
   if(Number.isFinite(wage))labor+=paid*wage/60;
   else if(paid)unknown.add('ставка оператора')
  }
 }
 if(!Number.isFinite(cfg.kmRate)&&km)unknown.add('тариф за км');
 const travel=simRound15(km*(cfg.kmRate??0));
 site=simRound15(site);labor=simRound15(labor);
 return {total:simRound15(site+labor+travel),site,labor,travel,km:simRound15(km),hours:simRound15(hours),devices,
  operatorHours:minutes/60,operators:people.size,unknown:[...unknown],approx}
}
// Civil dates, including leap days. Skip whole weeks so a distant deadline or
// a very small throughput cannot lock up the renderer.
const simDate15=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&lifeDate8(d);
const simDay15=(d,offset)=>{
 if(!simDate15(d)||!Number.isSafeInteger(offset))return '';
 const ms=Date.parse(d)+offset*86400000;
 return ms>Date.parse('9999-12-31')||ms<Date.parse('0001-01-01')?'':new Date(ms).toISOString().slice(0,10)
};
function simFinish15(date,week,n){
 if(!simDate15(date)||!week.length||n<1||!Number.isSafeInteger(n))return '';
 const first=(new Date(date).getUTCDay()+6)%7,base=Math.floor((n-1)/week.length)*7;
 let left=(n-1)%week.length;
 for(let i=0;i<7;i++)if(week.includes((first+i)%7)&&left--===0)return simDay15(date,base+i);
 return ''
}
function simDays15(date,due,week){
 if(!simDate15(date)||!simDate15(due)||date>due)return 0;
 const first=(new Date(date).getUTCDay()+6)%7,n=(Date.parse(due)-Date.parse(date))/86400000+1;
 let result=Math.floor(n/7)*week.length;
 for(let i=0;i<n%7;i++)if(week.includes((first+i)%7))result++;
 return result
}
function simDemand15(o){
 const rows=o.plan?.lines||o.requirements.map(r=>({target:r.hours,collected:0,accepted:0}));
 const sum=func=>rows.reduce((n,l)=>n+lifeUnits8(func(l)),0)/100;
 return {target:sum(l=>l.target),collected:sum(l=>l.collected),accepted:sum(l=>l.accepted),
  raw:sum(l=>Math.max(0,l.target-l.collected)),net:sum(l=>Math.max(0,l.target-l.accepted))}
}
const simKeys15={
 devices:['Устройств',1,99999,1],per:['Часов на устройство',.01,24],shifts:['Смен в день',1,3,1],goal:['Лимит сбора, ч/день',0,10000000],
 yield:['Приёмка, %',.01,100],crew:['Операторов',1,99999,1],paid:['Часов на оператора',0,24],
 wage:['Оператор, $/ч',0,99999],site:['Площадка, $/ч',0,99999],km:['Путь команды, км',0,1e6],kmRate:['Тариф, $/км',0,99999],
 fixed:['Прочее, $/смену',0,1e8],spent:['Уже потрачено, $',0,1e12]
};
// These fields are optional in v9/10 snapshots. Load them without mutating
// the originals or changing the order deadline.
const simExtras17={
 addCrew17:['Ещё операторов',0,99999,1],addFleet17:['Ещё устройств',0,99999,1],
 lost17:['Потеря времени, %',0,99.9],shiftHours17:['Смена, ч',.01,24],
 mix17:['Автономно, %',-1,100,1],duty17:['Раздельные роли',0,1,1],fromStart17:['С нуля',0,1,1],volume17:['Объём, ч',.01,1e9],
 start18:['Начало смены',0,1439,1],next18:['Начало второй смены',0,1439,1],length18:['Вторая смена, ч',.01,24]
};
// v11 saved the shift count and duration, but not the clock times.
// Keep historical 3-shift comparisons usable without creating a third
// operational shift. The planner and new scenarios offer one or two.
function simWindows18(v,cfg={}){
 const minutes=Math.round((v.shiftHours17??6)*60),second=Math.round((v.length18??v.shiftHours17??6)*60);
 const span=v.shifts===2?minutes+second:v.shifts*minutes;
 const start=v.start18??Math.max(0,Math.min(v.shifts===1?cfg.start??480:480,1440-span));
 return Array.from({length:v.shifts},(_,i)=>{
  const from=i===1&&v.shifts===2?v.next18??start+minutes:start+i*minutes;
  const end=from+(i===1&&v.shifts===2?second:minutes);
  return {start:from,end,hours:(end-from)/60,number:v.shifts===1?(cfg.shift18||1):i+1}
 })
}
const simClock18=x=>opClock15(x.start)+'–'+opClock15(x.end);
function simDefaults18(ctx){
 const a=ctx.shifts18[0],b=ctx.shifts18[1];
 if(a&&b&&a.end<=b.start)return {start18:a.start,shiftHours17:(a.end-a.start)/60,next18:b.start,length18:(b.end-b.start)/60};
 return {start18:480,shiftHours17:6,next18:840,length18:6}
}
function simIssue15(v){
 if(!v||!simDate15(v.date)||!['raw','net'].includes(v.basis))return 'Укажите дату начала и способ зачёта часов.';
 if(!Array.isArray(v.week)||!v.week.length||!v.week.every(n=>Number.isInteger(n)&&n>=0&&n<7)||new Set(v.week).size!==v.week.length)return 'Выберите рабочие дни.';
 if(v.deadline!==undefined&&v.deadline!==''&&!simDate15(v.deadline))return 'Проверьте дедлайн.';
 for(const [k,[label,min,max,int]] of Object.entries({...simKeys15,...simExtras17})){
  // An omitted site rate leaves the money estimate unavailable. It must
  // not suppress the non-financial capacity and deadline forecast.
  if(k==='site'&&v.site===null)continue;
  if(k in simExtras17&&v[k]===undefined)continue;
  if(!Number.isFinite(v[k])||v[k]<min||v[k]>max||int&&!Number.isInteger(v[k]))return label+' — '+(int?'целое число ':'')+'от '+number(min)+' до '+number(max)+'.'
 }
 if(v.crew+(v.addCrew17||0)>99999||v.devices+(v.addFleet17||0)>99999)return 'Максимум 99 999 операторов и устройств.';
 if(v.shiftHours17!==undefined){
  const periods=simWindows18(v);
  if(periods.some((x,i)=>i&&x.start<periods[i-1].end))return 'Смены пересекаются. Начните вторую после окончания первой.';
  if(periods.some(x=>x.end>1440))return 'Смены не помещаются в сутки. Уменьшите длительность одной смены.';
 }
 if(v.per*v.shifts>24)return 'Смена слишком длинная. Одно устройство не может писать больше 24 часов в сутки.';
 return ''
}
function simSavedOK15(s){
 return s&&[s.id,s.orderId].every(k=>typeof k==='string'&&/^[\w-]+$/.test(k))&&typeof s.name==='string'&&s.name.length<=70&&s.name.trim()!==''&&!simIssue15(s.values)
}
function validScenarios15(data){
 return data.scenarios15===undefined||Array.isArray(data.scenarios15)&&data.scenarios15.every(simSavedOK15)&&new Set(data.scenarios15.map(s=>s.id)).size===data.scenarios15.length
}
function simCalc15(due,demand,v,pending=null,periods=null){
 const error=simIssue15(v);
 if(error)return {error};
 const net=v.basis==='net',y=v.yield/100;
 // 'net' is conservative. Unreviewed hours are not accepted automatically.
 // Keep a shift that already started separate from the full-day pace.
 // Its actual part is already in spent and in the order's collected hours.
 const need=net?demand.net/y:demand.raw;
 const covered=pending?.lines?.reduce((sum,l)=>sum+Math.min(l.hours,net?l.net/y:l.raw),0)??pending?.hours??0;
 const held=Math.min(need,covered);
 const remaining=need-held<1e-8?0:need-held,first=pending?simDay15(pending.date,1):'';
 const date=first>v.date?first:v.date;
 const cap=periods?periods.reduce((n,x)=>n+x.cap,0):v.devices*v.per*v.shifts,dayRate=Math.min(cap,v.goal||cap);
 // Do not count or charge for a shift that cannot deploy a single device.
 if(periods)periods=periods.filter(x=>x.rate>0);
 if(remaining&&!dayRate)return {error:'Для запуска нужны дополнительные операторы. Прогноз условный.'};
 const perDay=periods?.length||v.shifts;
 const complete=remaining?Math.floor(remaining/dayRate+1e-9):0;
 let tail=remaining-complete*dayRate,countLast=0;
 while(tail>1e-8&&countLast<perDay){tail-=periods?.[countLast]?.rate??dayRate/v.shifts;countLast++}
 const repeat=complete*perDay+countLast;
 const shifts=repeat+(pending?.count||Number(!!pending)),days=Math.ceil(repeat/perDay)+Number(!!pending);
 const finish=repeat?simFinish15(date,v.week,Math.ceil(repeat/perDay)):pending?.date||'';
 const slots=due?simDays15(date,due,v.week):0;
 const onTime=pending&&pending.date<=due;
 const available=due?slots+Number(!!onTime):null;
 const must=slots?remaining/slots:null;
 const totalHours=demand.collected+remaining+(pending?.hours||0),netHours=demand.accepted+need*y;
 const payroll=periods?periods.reduce((n,x,i)=>n+x.pay*(complete+Number(i<countLast)),0):v.paid*v.crew*v.wage*repeat;
 const site=v.site==null&&remaining?null:simRound15(remaining*v.site+(pending?.site||0)),pay=simRound15(payroll+(pending?.labor||0)),
  travel=simRound15(v.km*v.kmRate*repeat+(pending?.travel||0)),fixed=simRound15(v.fixed*repeat);
 const total=site==null?null:simRound15(site+pay+travel+fixed+v.spent);
 return {shifts,days,finish,available,must,need,remaining,date,cap,dayRate,totalHours,netHours,total,site,pay,travel,fixed,spent:v.spent,
  costPer:netHours&&total!=null?total/netHours:null,slack:available===null?null:available-days,
  deficit:available===null?null:Math.max(0,need-(onTime?held:0)-slots*dayRate)}
}
function simBuild15(o,run){
 const cfg=run.cfg||{},demand=simDemand15(o),due=o.plan?.end||o.due||'';
 const stored=db.orders?.find(x=>x.id===o.id),ledger=(db.runs15||[]).filter(x=>x.orderId===o.id);
 const demo=!!f.opDemo,canSave=!demo&&!!stored&&/^[\w-]+$/.test(o.id);
 const persisted=ledger.some(x=>x.date===run.date&&x.id===run.id);
 const planned=cost15(run),actual=cost15(run,true);
 const previous=ledger.filter(x=>x.id!==run.id).map(x=>({date:x.date,c:cost15(x,true)}));
 previous.push({date:run.date,c:actual});
 const past=previous.reduce((s,r)=>s+r.c.total,0),logged=previous.reduce((s,r)=>s+r.c.hours,0);
 const known=previous.filter(r=>r.c.hours>0).sort((a,b)=>b.date.localeCompare(a.date));
 const open=run.jobs.filter(j=>!['done','cancelled','issue'].includes(j.state));
 const finished=run.jobs.length>0&&!open.length;
 const underway=run.date>=day()&&open.length&&(run.events?.length||run.jobs.some(j=>!['cancelled','planned'].includes(j.state)));
 const route=underway?cost15(run,false,true):planned;
 const companion=capacityRuns16().find(t=>t.orderId===o.id&&t.date===run.date&&t.id!==run.id&&
  (t.cfg?.shift18||1)!==(cfg.shift18||1));
 const frozen=companion&&run.date>=day()&&companion.jobs.some(j=>!opDone15(j))?[companion]:[];
 // The same bookings must be deducted from either side of a two-shift day,
 // including when one shift is already closed and the other is still planned.
 const pairedBooking=companion&&run.date>=day()&&(persisted||run.approved16)&&open.length;
 const started=[...(underway||pairedBooking?[run]:[]),...frozen];
 const pending=started.length?{date:run.date,count:started.length,runs:started}:null;
 if(pending){
  for(const item of started){
   const booked=cost15(item,false,true),done=cost15(item,true);
   for(const k of ['hours','labor','site','travel','total'])pending[k]=simRound15((pending[k]||0)+Math.max(0,booked[k]-done[k]))
  }
  // Hours on one requirement cannot cover a shortfall on another.
  if(o.plan?.lines){
   const scheduled=new Map();
   for(const item of started)for(const j of item.jobs)if(!opDone15(j))scheduled.set(j.line,(scheduled.get(j.line)||0)+lifeUnits8(j.hours));
   pending.lines=o.plan.lines.map((l,i)=>({hours:(scheduled.get(i)||0)/100,
    raw:Math.max(0,l.target-l.collected),net:Math.max(0,l.target-l.accepted)}))
  }
 }
 const c=finished&&actual.hours?actual:!finished&&route.hours?route:known[0]?.c||route;
 const shifts18=[1,2].map(n=>(cfg.shift18||1)===n?cfg:companion?.cfg||
  (db.proposals16||[]).find(t=>t.orderId===o.id&&t.date===run.date&&(t.cfg.shift18||1)===n)?.cfg);
 const staff=operators20().filter(p=>!p.paused&&(p.capacity==null||p.capacity>(p.external||0)));
 const team18=n=>staff.filter(p=>!shifts18[n-1]?.team?.length||shifts18[n-1].team.includes(p.id));
 const people=team18(cfg.shift18||1);
 const date=[run.date||'',o.plan?.start||'',day(),finished||pending?simDay15(run.date,1):''].sort().at(-1);
 const target=cfg.target||0;
 const devices=c.devices||cfg.devices||1;
 const head=c.operators||people.length||1;
 const possible=uniq(people.flatMap(p=>p.week||[])).sort();
 const staffed=possible.filter(i=>people.filter(p=>p.week?.includes(i)).length>=head);
 const week=staffed.length?staffed:possible;
 let site=c.hours?c.site/c.hours:null;
 if(site==null&&o.requirements?.length){
  const p=orderPlan7(o),n=p.readyHours+p.reserveHours;
  if(n)site=(p.readyCost+p.reserveCost)/n
 }
 const rate=c.operatorHours?c.labor/c.operatorHours:cfg.wage;
 const defaults={addCrew17:0,addFleet17:0,lost17:0,fromStart17:0,volume17:demand.target,
  shiftHours17:Math.max(.01,((cfg.end??1080)-(cfg.start??480))/60),deadline:due};
 const base={...defaults,date,basis:'raw',week:week.length?week:[0,1,2,3,4],devices,
  per:c.hours?c.hours/devices:5,shifts:1,goal:target,yield:cfg.yieldPct??100,crew:head,
  paid:c.operators?c.operatorHours/head:((cfg.end??1080)-(cfg.start??480))/60,
  wage:rate??null,site,km:c.km,kmRate:cfg.kmRate??null,fixed:0,spent:simRound15(past)};
 const scope=[{spent:base.spent,date:base.date},{spent:0,date:[o.plan?.start||'',day()].sort().at(-1)}];
 const covered=pending?.lines?.reduce((n,l)=>n+Math.min(l.raw,l.hours),0)??pending?.hours??0;
 if(demand.raw<=covered+.005)Object.assign(base,scope[1],{fromStart17:1});
 // Historical presets are readable, but never become scheduling inputs.
 const currentValues=({mix17,duty17,...values})=>values;
 const saved=(Array.isArray(db.scenarios15)?db.scenarios15:[]).filter(x=>simSavedOK15(x)&&x.orderId===o.id).map(s=>({
  ...s,values:{...defaults,shiftHours17:Math.min(defaults.shiftHours17,24/s.values.shifts),...currentValues(s.values),
   spent:s.autoSpent===true?scope[s.values.fromStart17||0].spent:s.values.spent,date:s.autoDate===true?scope[s.values.fromStart17||0].date:s.values.date}
 }));
 const warn=[];
 if(!c.hours)warn.push('Нет рассчитанной смены. Выработка 5 ч на устройство и нулевой пробег — допущения. Задайте свои значения.');
 if(!people.length)warn.push('В HR нет доступной команды. Ресурсы варианта условные.');
 else if(!staffed.length)warn.push('По графику HR нет дня с полным составом. Проверьте график команды.');
 if(Math.abs(demand.collected-logged)>.005)warn.push('У части факта нет привязки к выездам. Уточните уже понесённые затраты.');
 if((run.jobs||[]).some(j=>j.blockers?.length))warn.push('В плане есть непроверенные площадки. Проверьте достижимость перед выездом.');
 if(c.unknown.length)warn.push('Не учтены расходы. Уточните данные — '+c.unknown.join(', ')+'.');
 if(previous.some(r=>r.c.approx||r.c.unknown.length))warn.push('Часть затрат прошлых выездов оценена по плану или не указана.');
 return {o,run,c,saved,base,people,shifts18,companion,team18,demo,canSave,draft:!stored?.plan,persisted,store:db,demand,due,warn,planned,actual,pending,
  model:simProfile17(o,run,base),catalog19:simCatalog19(o,run,companion,shifts18),page:'dash',offset:0,scope,
  history:c!==route,source:c===route||c===actual?run.date:known[0]?.date}
}
const simN15=n=>Number.isFinite(n)?number(simRound15(n)):'—';
const simUSD15=n=>Number.isFinite(n)?ordUSD(simRound15(n)):'—';
const simH15=n=>Number.isFinite(n)?simN15(n)+' ч':'—';
const simEnd15=r=>!r.days?'Объём закрыт':r.finish?dt(r.finish):'После 9999 г.';
const simButton15=(key,label,cls='btn',tipText='',ref='')=>'<button type="button" class="'+cls+'" data-sim15="'+key+'" data-ref="'+esc(ref)+'"'+tip(tipText)+'>'+label+'</button>';

